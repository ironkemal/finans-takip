import { candidateToExpense, defaultSelected, detectRecurring } from '../../src/domain/csv/recurring';
import { parseSparkasseRows } from '../../src/domain/csv/sparkasse';
import type { RecurringExpense } from '../../src/domain/types';

const H = '"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"';
const row = (d: string, text: string, purpose: string, who: string, amt: string, cred = '', mandate = '') =>
  `"DE00";"${d}";"${d}";"${text}";"${purpose}";"${cred}";"${mandate}";"";"";"";"";"${who}";"DE11";"BIC";"${amt}";"EUR";"Umsatz gebucht"`;

const lines = [H];
for (const m of ['09', '10', '11', '12']) {
  lines.push(row(`01.${m}.26`, 'DAUERAUFTRAG', `Miete ${m}`, 'Hausverwaltung Schmidt GmbH', '-850,00'));
  lines.push(row(`05.${m}.26`, 'FOLGELASTSCHRIFT', 'Kundennr 123 Rechnung', 'Vodafone GmbH', m === '11' ? '-41,30' : '-39,99', 'DE12ZZZ0001', 'MANDAT-A'));
  lines.push(row(`07.${m}.26`, 'FOLGELASTSCHRIFT', 'Mobilfunk', 'Vodafone GmbH', '-15,00', 'DE12ZZZ0001', 'MANDAT-B'));
  lines.push(row(`10.${m}.26`, 'KARTENZAHLUNG', 'REWE SAGT DANKE', 'REWE Markt GmbH', `-${30 + Number(m)},17`));
  lines.push(row(`12.${m}.26`, 'LASTSCHRIFT', 'Klarna Rechnung', 'Klarna Bank AB', `-${50 + Number(m) * 7},00`));
  lines.push(row(`15.${m}.26`, 'FOLGELASTSCHRIFT', '1033455 PP.1234 . Netflix International B.V., Ihr Einkauf bei Netflix International B.V.', 'PayPal Europe S.a.r.l. et Cie S.C.A', '-13,99', 'LU96ZZZ', 'PP-MANDAT'));
  lines.push(row(`20.${m}.26`, 'FOLGELASTSCHRIFT', '1033455 PP.1234 . Ihr Einkauf bei Zalando SE', 'PayPal Europe S.a.r.l. et Cie S.C.A', `-${20 + Number(m) * 13},95`, 'LU96ZZZ', 'PP-MANDAT'));
  lines.push(row(`28.${m}.26`, 'GUTSCHRIFT', 'Lohn/Gehalt', 'Arbeitgeber GmbH', '1.500,00'));
}
for (const m of ['09', '10']) lines.push(row(`03.${m}.26`, 'FOLGELASTSCHRIFT', 'Mitgliedsbeitrag', 'FitX Deutschland GmbH', '-24,99', 'DE77ZZZ', 'FITX-1'));
lines.push(row('15.10.26', 'LASTSCHRIFT', 'Rundfunk 10.2026 - 12.2026 Beitragsnr. 123', 'Rundfunk ARD, ZDF, DRadio', '-55,08', 'DE48ZZZ00000000001', 'BEITRAG-1'));
lines.push(row('02.11.26', 'LASTSCHRIFT', 'Privathaftpflicht Jahresbeitrag', 'HUK-Coburg', '-62,40', 'DE11ZZZ', 'HUK-1'));

const { rows } = parseSparkasseRows(lines.join('\n'));
const found = detectRecurring(rows);
const by = (s: string) => found.find((c) => c.label.toLowerCase().includes(s.toLowerCase()));

test('kira (Dauerauftrag) aylık bulunur', () => {
  expect(by('Hausverwaltung')).toMatchObject({ amountCents: 85000, interval: 'monthly', count: 4, presetKey: 'rent', variable: false });
});

test('aynı firmadan iki sözleşme (Mandatsreferenz) ayrı; fatura tutarı oynuyor', () => {
  const v = found.filter((c) => c.label.startsWith('Vodafone'));
  expect(v).toHaveLength(2);
  expect(v.find((c) => c.amountCents === 3999)!.variable).toBe(true);
  expect(v.find((c) => c.amountCents === 1500)).toBeDefined();
});

test('PayPal içinden Netflix ayrışır; değişken alışveriş, market ve Klarna öneri olmaz', () => {
  expect(by('Netflix')).toMatchObject({ amountCents: 1399, presetKey: 'streaming' });
  expect(by('Zalando')).toBeUndefined();
  expect(by('REWE')).toBeUndefined();
  expect(by('Klarna')).toBeUndefined();
  expect(found.some((c) => c.label.includes('Arbeitgeber'))).toBe(false); // gelir değil
});

test('bitmiş üyelik işaretlenir, seçili gelmez', () => {
  const f = by('FitX')!;
  expect(f.ended).toBe(true);
  expect(defaultSelected(f)).toBe(false);
  expect(candidateToExpense(f, 'x').endDate).toBe('2026-10-03');
});

test('tek seferlik Rundfunk / sigorta: düşük güvenle çeyreklik / yıllık önerilir', () => {
  expect(by('Rundfunk')).toMatchObject({ interval: 'quarterly', lowConfidence: true });
  expect(by('HUK')).toMatchObject({ interval: 'yearly', presetKey: 'liability', lowConfidence: true });
});

test('zaten kayıtlı sabit gider eşlenir', () => {
  const existing: RecurringExpense[] = [{ id: 'k', label: 'Kira', amountCents: 85000, interval: 'monthly', startDate: '2026-01-01',
    presetKey: 'rent', category: 'rent', assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse' }];
  const c = detectRecurring(rows, existing).find((x) => x.presetKey === 'rent')!;
  expect(c.existingId).toBe('k');
  expect(defaultSelected(c)).toBe(false);
});
