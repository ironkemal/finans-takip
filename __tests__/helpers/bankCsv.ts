import { parseSparkasseRows } from '../../src/domain/csv/sparkasse';

const H = '"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"';
export type R = [date: string, text: string, who: string, purpose: string, amount: string, creditor?: string, mandate?: string];
/** Uydurma banka satırları (gerçek kişi/hesap yok). */
export const bank = (list: R[]) => parseSparkasseRows([H, ...list.map(([d, tx, who, p, a, c = '', m = '']) =>
  `"DE00";"${d}";"${d}";"${tx}";"${p}";"${c}";"${m}";"${who}";"DE11";"BIC";"${a}";"EUR";"Umsatz gebucht"`)].join('\n')).rows;

const mm = (n: number) => String(n).padStart(2, '0');
export const sampleRows = () => {
  const l: R[] = [];
  for (let m = 1; m <= 12; m++) {
    l.push([`01.${mm(m)}.26`, 'ECHTZEIT-UEBERWEISUNG', 'Erika Beispiel', m === 2 ? 'Miete Februar, Mustermann Max' : 'Miete Mustermann Max', m < 5 ? '-610,00' : '-780,00']);
    l.push([`02.${mm(m)}.26`, 'FOLGELASTSCHRIFT', 'TEST VERSICHERUNG AG', 'Haftpflichtversicherung VS 111111111 Zeitraum', '-6,40', 'DE1', 'M1']);
    l.push([`02.${mm(m)}.26`, 'FOLGELASTSCHRIFT', 'TEST VERSICHERUNG AG', 'Unfallversicherung VS 222222222 Zeitraum', '-4,20', 'DE1', 'M1']);
    l.push([m === 7 ? '01.07.26' : `${m === 2 ? 27 : 29}.${mm(m)}.26`, 'FOLGELASTSCHRIFT', 'Testgas AG', 'Gas Abschlag', '-120,00', 'DE2', 'M2']);
    l.push([`1${m % 9}.${mm(m)}.26`, 'FOLGELASTSCHRIFT', 'Klarna Bank AB', 'Purchase at Klarna', `-${100 + m * 17},00`, 'DE3', 'K']);
    if (m >= 8) l.push([`11.${mm(m)}.26`, 'LOHN  GEHALT', 'MUSTERLADEN GMBH', `LOHN / GEHALT ${mm(m - 1)}/26`, `1.${100 + m * 10},00`]);
    if (m <= 7) l.push([`28.${mm(m)}.26`, 'GUTSCHR. UEBERWEISUNG', 'LHK NRW', `BAfoeG ${mm(m)}.2026`, '640,00']);
  }
  l.push(['29.07.26', 'FOLGELASTSCHRIFT', 'Testgas AG', 'Gas Abschlag', '-120,00', 'DE2', 'M2']);
  l.push(['20.10.26', 'LOHN  GEHALT', 'MUSTERLADEN GMBH', 'LOHN / GEHALT 09/26', '50,00']);
  l.push(['03.02.26', 'ONLINE-UEBERWEISUNG', 'Max Mustermann', 'DATUM', '-230,00'], ['04.03.26', 'ECHTZEIT-GUTSCHRIFT', 'MAX MUSTERMANN', '', '810,00']);
  l.push(['31.08.26', 'FOLGELASTSCHRIFT', 'FitTest GmbH', 'Dein Abo', '-19,00', 'DE4', 'M4'], ['01.09.26', 'LS WIEDERGUTSCHRIFT', 'FitTest GmbH', 'Dein Abo', '19,00', 'DE4', 'M4']);
  l.push(['01.12.26', 'ERSTLASTSCHRIFT', 'BARMER Hauptverwaltung', 'U1 480,00 BEITRAG 0826-1026 MAX MUSTERMANN', '-480,00', 'DE5', 'M5']);
  l.push(['15.12.26', 'FOLGELASTSCHRIFT', 'BARMER Hauptverwaltung', 'U1 160,00 BEITRAG 1126-1126 MAX MUSTERMANN', '-160,00', 'DE5', 'M5']);
  l.push(['05.06.26', 'ECHTZEIT-UEBERWEISUNG', 'Fritz Freund', 'Schuld', '-80,00'], ['05.07.26', 'ECHTZEIT-GUTSCHRIFT', 'Fritz Freund', 'Schuld', '80,00']);
  l.push(['27.03.26', 'GUTSCHR. UEBERWEISUNG', 'Teststrom Sales GmbH', 'Strom Gutschrift', '75,00']);
  l.push(['06.06.26', 'BARGELDAUSZAHLUNG', 'GA NR1', '', '-50,00']);
  return bank(l);
};
