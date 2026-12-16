import Papa from 'papaparse';
import type { ExpenseCategory, Transaction } from '../types';

export interface ParsedCsv { rows: Transaction[]; unknownHeaders: boolean }

const KEYWORDS: [RegExp, ExpenseCategory][] = [
  [/miete|vermieter|hausverwaltung/i, 'rent'],
  [/telekom|vodafone|o2|telefonica|1&1|congstar|mobilfunk/i, 'phone_internet'],
  [/rewe|edeka|aldi|lidl|penny|netto|kaufland|dm drogerie|rossmann/i, 'groceries'],
  [/stadtwerke|strom|vattenfall|eon|e\.on|gas|wasser/i, 'utilities'],
  [/haftpflicht|versicherung|allianz|huk/i, 'insurance_liability'],
  [/openai|anthropic|github|jetbrains|notion|adobe/i, 'software_ai'],
  [/spende|spenden|unicef|rotes kreuz/i, 'donation'],
  [/db vertrieb|deutsche bahn|bvg|mvg|rmv|tankstelle|shell|aral/i, 'transport'],
  [/netflix|spotify|disney|steam|kino/i, 'leisure'],
  [/studiengeb|semesterbeitrag|studierendenwerk|uni /i, 'study_fees'],
];

export function guessCategory(text: string): ExpenseCategory {
  for (const [re, cat] of KEYWORDS) if (re.test(text)) return cat;
  return 'other';
}

/** "1.234,56" / "-12,50" → cent (işaretli). Geçersizse NaN. */
export function parseGermanAmount(s: string): number {
  const n = Number(s.trim().replace(/\./g, '').replace(',', '.'));
  return Math.round(n * 100);
}

/** "03.12.26" veya "03.12.2026" → "2026-12-03" */
export function parseGermanDate(s: string): string | null {
  const m = s.trim().match(/^(\d{2})\.(\d{2})\.(\d{2}|\d{4})$/);
  if (!m) return null;
  const y = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${y}-${m[2]}-${m[1]}`;
}

/** Latin-1 olarak okunmuş metinde UTF-8 mojibake varsa (Ã¼ gibi) UTF-8'e çevirir. */
export function fixEncoding(s: string): string {
  if (/Ã[\u0080-¿]/.test(s)) {
    try { return decodeURIComponent(escape(s)); } catch { return s; }
  }
  return s;
}

/** Bayt dizisini (dosya içeriği) metne çevirir: UTF-8 BOM varsa UTF-8, yoksa Latin-1 (+ mojibake düzeltmesi). */
export function decodeCsvBytes(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  if (s.charCodeAt(0) === 0xef && s.charCodeAt(1) === 0xbb && s.charCodeAt(2) === 0xbf) {
    try { return decodeURIComponent(escape(s.slice(3))); } catch { return s.slice(3); }
  }
  return fixEncoding(s);
}

/** Sparkasse CSV'nin ham satırı (gelir ve gider; tutar işaretli). */
export interface BankRow {
  date: string; // ISO
  amountCents: number; // işaretli: gider < 0
  counterparty: string;
  purpose: string;
  bookingText: string; // LASTSCHRIFT, DAUERAUFTRAG, KARTENZAHLUNG…
  creditorId: string; // Gläubiger-ID (SEPA Lastschrift)
  mandateRef: string; // Mandatsreferenz (aynı sözleşme = aynı referans)
  hash: string;
}

const COLS = {
  date: 'Buchungstag', purpose: 'Verwendungszweck', counterparty: 'Beguenstigter/Zahlungspflichtiger', amount: 'Betrag',
} as const;

/** CSV-CAMT V2 / CSV-MT940 başlıklarıyla okur (sütun sırası değil adı esas). */
export function parseSparkasseRows(text: string): { rows: BankRow[]; unknownHeaders: boolean } {
  const parsed = Papa.parse<Record<string, string>>(text.replace(/^\uFEFF/, ''), {
    header: true, delimiter: ';', skipEmptyLines: true,
  });
  const fields = parsed.meta.fields ?? [];
  if (!Object.values(COLS).every((c) => fields.includes(c))) return { rows: [], unknownHeaders: true };
  const rows: BankRow[] = [];
  for (const r of parsed.data) {
    const amountCents = parseGermanAmount(r[COLS.amount] ?? '');
    const date = parseGermanDate(r[COLS.date] ?? '');
    if (!Number.isFinite(amountCents) || amountCents === 0 || !date) continue;
    const counterparty = (r[COLS.counterparty] ?? '').trim();
    const purpose = (r[COLS.purpose] ?? '').trim();
    rows.push({
      date, amountCents, counterparty, purpose,
      bookingText: (r.Buchungstext ?? '').trim(),
      creditorId: (r['Glaeubiger ID'] ?? r['Gläubiger ID'] ?? '').trim(),
      mandateRef: (r.Mandatsreferenz ?? '').trim(),
      hash: [date, -amountCents, counterparty, purpose].join('|'),
    });
  }
  return { rows, unknownHeaders: false };
}

export const isKlarnaRow = (r: Pick<BankRow, 'counterparty' | 'purpose'>) => /klarna/i.test(r.counterparty) || /klarna/i.test(r.purpose);

/** Gider satırını uygulamanın harcama kaydına çevirir. */
export function rowToTransaction(r: BankRow): Transaction {
  const isKlarna = isKlarnaRow(r);
  const amountCents = -r.amountCents;
  return {
    id: `csv:${r.hash}`, date: r.date, amountCents, label: r.counterparty || r.purpose,
    category: isKlarna ? 'other' : guessCategory(`${r.counterparty} ${r.purpose}`),
    source: 'sparkasse_csv', assignment: 'private', businessSharePct: 0,
    isKlarnaSettlement: isKlarna, importHash: r.hash,
  };
}

export function parseSparkasseCsv(text: string): ParsedCsv {
  const { rows, unknownHeaders } = parseSparkasseRows(text);
  return { rows: rows.filter((r) => r.amountCents < 0).map(rowToTransaction), unknownHeaders };
}
