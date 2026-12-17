import { actualMonths, detectHealthContribution, detectIncomes, salaryMonth } from '../../src/domain/csv/income';
import { planImport } from '../../src/domain/csv/plan';
import { candidateToExpense, detectRecurring } from '../../src/domain/csv/recurring';
import { isKlarnaRow, rowToTransaction, suggestAccountHolder } from '../../src/domain/csv/sparkasse';
import { bank, sampleRows } from '../helpers/bankCsv';

const rows = sampleRows();
const rec = detectRecurring(rows);
const find = (s: string) => rec.find((c) => c.label.includes(s))!;

test('kira havalesi: zam geçmişiyle, kişi sayılmaz', () => {
  const r = find('Erika');
  expect(r).toMatchObject({ amountCents: 78000, baseAmountCents: 61000, changes: [{ from: '2026-05', amountCents: 78000 }], presetKey: 'rent', person: false });
  expect(candidateToExpense(r, 'x')).toMatchObject({ amountCents: 61000, changes: [{ from: '2026-05', amountCents: 78000 }] });
});
test('tek Mandat altındaki iki poliçe ayrılır', () => {
  expect(find('Haftpflicht')).toMatchObject({ amountCents: 640, count: 12 });
  expect(find('Unfall')).toMatchObject({ amountCents: 420, count: 12 });
});
test('aynı aya iki çekim düşse de aylık bulunur', () => expect(find('Testgas')).toMatchObject({ interval: 'monthly', amountCents: 12000, ended: false }));
test('sağlık aidatı sabit gider değil, profil bilgisi: toplu çekim aylara bölünür', () => {
  expect(rec.some((c) => c.label.includes('BARMER'))).toBe(false);
  expect(detectHealthContribution(rows)).toMatchObject({ monthlyCents: 16000, since: '2026-08' });
});
test('14 günlük abonelik aylığa çevrilir', () => {
  const d = ['05.01.26', '19.01.26', '02.02.26', '16.02.26', '02.03.26'];
  const [c] = detectRecurring(bank(d.map((x) => [x, 'FOLGELASTSCHRIFT', 'FitTest GmbH', 'Dein Abo', '-12,00', 'DE4', 'M4'])));
  expect(c).toMatchObject({ biweekly: true, interval: 'monthly', amountCents: 2600 });
});

test('maaş çalışılan aya yazılır, aynı aya iki ödeme toplanır', () => {
  expect(['LOHN / GEHALT 11/26', 'Lohn/Gehalt 1/2512', 'Bezuege 5/202505', 'x'].map(salaryMonth)).toEqual(['2026-11', '2025-12', '2025-05', undefined]);
  const inc = detectIncomes(rows, { holder: 'Max Mustermann', enrolled: true, minijobLimitCents: 60300 });
  expect(inc.map((i) => i.label)).toEqual(['MUSTERLADEN GMBH', 'BAföG']);
  expect(inc[0]).toMatchObject({ kind: 'werkstudent', payLag: 1, startDate: '2026-07-01', endMonth: undefined });
  expect(inc[0].months.find((m) => m.month === '2026-09')!.netCents).toBe(125000);
  expect(inc[1]).toMatchObject({ kind: 'other', typicalCents: 64000, endMonth: '2026-07' });
});
test('aradaki ödemesiz ay 0 sayılır', () => {
  const [i] = detectIncomes(bank([['15.01.26', 'LOHN  GEHALT', 'Post', 'L/2601', '200,00'], ['15.03.26', 'LOHN  GEHALT', 'Post', 'L/2603', '300,00']]), { minijobLimitCents: 60300 });
  expect(i.kind).toBe('minijob');
  expect(actualMonths(i).map((m) => m.netCents)).toEqual([20000, 0, 30000]);
});
test('kişiden düzenli gelen para ayrı işaretlenir', () => {
  const r = bank(['09', '10', '11', '12'].map((m) => [`01.${m}.26`, 'ECHTZEIT-GUTSCHRIFT', 'Anna Beispiel', '', '2.000,00']));
  expect(detectIncomes(r, { minijobLimitCents: 60300 })).toMatchObject([{ source: 'person', typicalCents: 200000 }]);
});

test('hesap sahibi bulunur; kendi transferi ve iade harcama olmaz, firma iadesi eksi girer', () => {
  expect(suggestAccountHolder(rows)).toMatch(/max mustermann/i);
  const p = planImport(rows, { holder: 'Mustermann Max', incomes: [], recurring: [], links: new Map() });
  expect(p).toMatchObject({ ownOutCents: 23000, ownInCents: 81000, reversedCents: 1900, peopleInCents: 8000 });
  expect(p.drop).toHaveLength(4);
  expect(p.byCategory).toEqual(expect.arrayContaining([{ category: 'people', cents: 8000 }, { category: 'cash', cents: 5000 }]));
  expect(p.transactions.find((x) => x.label.startsWith('Teststrom'))).toMatchObject({ amountCents: -7500, category: 'utilities' });
  expect(p.transactions.some((x) => /LHK|MUSTERLADEN/.test(x.label))).toBe(false);
});
test('sabit gider başlamadan önceki ödeme harcama olarak kalır', () => {
  const e = { ...candidateToExpense(find('Testgas'), 'g'), startDate: '2026-06-01' };
  const links = new Map(find('Testgas').rowHashes.map((h) => [h, 'g']));
  const gas = planImport(rows, { incomes: [], recurring: [e], links }).transactions.filter((x) => x.label.startsWith('Testgas'));
  expect(gas.filter((x) => x.matchedRecurringId).every((x) => x.date >= '2026-06')).toBe(true);
  expect(gas.filter((x) => !x.matchedRecurringId)).toHaveLength(5);
});
test('Klarna: tek mağaza ödemesi kategorili, toplu ödeme mutabakat', () => {
  const [a, b] = bank([['01.06.26', 'FOLGELASTSCHRIFT', 'Klarna Bank AB', 'Purchase at Google', '-8,99'], ['02.06.26', 'FOLGELASTSCHRIFT', 'Klarna Bank AB', '22KLARNA5', '-99,00']]);
  expect(rowToTransaction(a)).toMatchObject({ label: 'Google', category: 'software_ai', isKlarnaSettlement: false });
  expect(isKlarnaRow(b)).toBe(true);
});
test('aynı gün birebir aynı iki ödeme ayrı kalır', () => {
  const r = bank([['01.06.26', 'KARTENZAHLUNG', 'Kiosk', 'x', '-5,00'], ['01.06.26', 'KARTENZAHLUNG', 'Kiosk', 'x', '-5,00']]);
  expect(new Set(r.map((x) => x.hash)).size).toBe(2);
});
