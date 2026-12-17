import Papa from 'papaparse';
import type { ExpenseCategory, Transaction } from '../types';

export interface ParsedCsv { rows: Transaction[]; unknownHeaders: boolean }

/** Sıra önemli: ilk eşleşen kazanır (ör. "Miete … Gasleck" kira sayılır). Kısa adlarda kelime sınırı şart. */
const KEYWORDS: [RegExp, ExpenseCategory][] = [
  [/\bmiete\b|vermieter|hausverwaltung|\bkaltmiete|\bwarmmiete/i, 'rent'],
  [/kfz-?steuer|kfz-?versicherung|kraftfahrt|tankstelle|\btank\b|\bshell\b|\baral\b|\besso\b|\bjet\b|totalenergies|\bacv\b|\badac\b|auto(haus|teile|werkstatt)|falschparker/i, 'car'],
  [/krankenkasse|\bbarmer\b|\baok\b|\bkkh\b|\bikk\b|\bbkk\b|techniker krank|apotheke|\boptik|zahnarzt|\barzt|health finance/i, 'health'],
  [/rundfunk|beitragsservice/i, 'utilities'],
  [/haftpflicht|versicherung|krankenv\.|\ballianz\b|\bhuk\b|\blvm\b|\bdevk\b|\bergo\b|\baxa\b/i, 'insurance_liability'],
  [/hochschule|universit[aä]t|studiengeb|semesterbeitrag|studierendenwerk|studentenwerk|\buni\b/i, 'study_fees'],
  [/telekom|vodafone|\botelo\b|\bo2\b|telefonica|1&1|congstar|mobilfunk|\bfraenk\b|aldi talk/i, 'phone_internet'],
  [/\brewe\b|\bedeka\b|\baldi\b|\blidl\b|\bpenny\b|\bnetto\b|kaufland|\bdm drogerie|rossmann|lebensmittel|\bmarket\b|\bnorma\b|mangal ?x/i, 'groceries'],
  [/stadtwerke|\bstrom\b|vattenfall|\benbw\b|\brhenag\b|\beon\b|e\.on|\bgas\b|\bwasser\b/i, 'utilities'],
  [/openai|anthropic|github|jetbrains|\bnotion\b|\badobe\b|godaddy|ionos|hetzner|strato|\bgoogle\b|microsoft|apple\.com/i, 'software_ai'],
  [/spende|unicef|rotes kreuz|islamic relief/i, 'donation'],
  [/ryanair|lufthansa|eurowings|pegasus|trip\.com|booking\.com|airbnb|\bhotel\b|bytetravel/i, 'travel'],
  [/db vertrieb|deutsche bahn|\bbvg\b|\bmvg\b|\brmv\b|\bvrs\b|\bvoi\b|\bdott\b|\blime\b|\buber\b|flixbus|deutschlandticket/i, 'transport'],
  [/takeaway|lieferando|wolt\b|uber eats|mcdonald|burger king|\bkfc\b|pizza|grillhaus|restaurant|d[oö]ner|\bcaf[eé]|b[aä]ckerei/i, 'eating_out'],
  [/netflix|spotify|disney|\bsteam\b|\bkino|fitness|cityfit|\bfitx\b|mcfit|sport- und freizeit|tabak|tobacco|philip morris|shisha|kiosk|eventcenter|museum/i, 'leisure'],
  [/\botto\b|amazon|zalando|aliexpress|\btemu\b|\bshein\b|douglas|tkmaxx|h\+m|\btakko\b|\bexpert\b|mediamarkt|saturn|\bikea\b|\bobi\b|\baction\b|kleinanzeigen/i, 'shopping'],
  [/justizkasse|landeshauptkasse|landesoberkasse|bundeskasse|stadtkasse|kreisstadt|\bstadt\b|gemeinde|-kreis\b|finanzamt|kultusminister|handelskammer|parken/i, 'public_fees'],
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
  const seen = new Map<string, number>(); // aynı gün birebir aynı iki ödeme tek sayılmasın
  for (const r of parsed.data) {
    const amountCents = parseGermanAmount(r[COLS.amount] ?? '');
    const date = parseGermanDate(r[COLS.date] ?? '');
    if (!Number.isFinite(amountCents) || amountCents === 0 || !date) continue;
    const counterparty = (r[COLS.counterparty] ?? '').trim();
    const purpose = (r[COLS.purpose] ?? '').trim();
    const base = [date, -amountCents, counterparty, purpose].join('|');
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    rows.push({
      date, amountCents, counterparty, purpose,
      bookingText: (r.Buchungstext ?? '').trim(),
      creditorId: (r['Glaeubiger ID'] ?? r['Gläubiger ID'] ?? '').trim(),
      mandateRef: (r.Mandatsreferenz ?? '').trim(),
      hash: n === 1 ? base : `${base}|#${n}`,
    });
  }
  return { rows, unknownHeaders: false };
}

const purposeHead = (r: Pick<BankRow, 'purpose'>) => r.purpose.replace(/^purchase at\s+/i, '').trim();

/**
 * Klarna üzerinden ama tek bir mağaza için çekilen ödeme ("Purchase at Google"): mağaza adı. Toplu Klarna
 * ödemelerinde ("Purchase at Klarna", "Klarna Rechnung", "22KLARNA5") undefined.
 */
export function klarnaMerchant(r: Pick<BankRow, 'counterparty' | 'purpose'>): string | undefined {
  if (!/klarna/i.test(r.counterparty)) return undefined;
  const p = purposeHead(r);
  return !p || /klarna|rechnung/i.test(p) || !/[a-zäöü]{3}/i.test(p) ? undefined : p;
}

/** Toplu Klarna ödemesi mi (içindeki alışverişler dökümde görünmez)? */
export const isKlarnaRow = (r: Pick<BankRow, 'counterparty' | 'purpose'>) =>
  (/klarna/i.test(r.counterparty) || /klarna/i.test(r.purpose)) && !klarnaMerchant(r);

/** Asıl satıcı: PayPal ("Ihr Einkauf bei Netflix") ve Klarna ("Purchase at Google") aracılarının arkasındaki ad. */
export function merchantOf(r: Pick<BankRow, 'counterparty' | 'purpose'>): string {
  if (/paypal/i.test(r.counterparty)) {
    const m = r.purpose.match(/(?:einkauf bei|bei)\s+([^,]+)/i)?.[1] ?? r.purpose.match(/\/\.\s*([^,]+),\s*Ihr Einkauf/i)?.[1];
    if (m && /[a-zäöü]{2}/i.test(m)) return m.trim();
  }
  return klarnaMerchant(r) ?? (r.counterparty || r.purpose.split(/\s{2,}|,/)[0]);
}

const NOT_PERSON = /\b(gmbh|ag|se|kg|ohg|ug|mbh|e\.?v|co|bv|ltd|inc)\b|kasse|stadt|kreis|bank|schule|universit|kirche|verein|verwaltung|versicherung|verband|club|store|markt|energie|foundation|rechts|dienst|payment|minister|sekretariat|kammer|finan|landes|bundes|gemeinde|europe|barmer|\baok\b|devk|paypal|klarna|naspa|vattenfall|sales|rundfunk|lhk/i;

/** Havale ile bir kişiye/kişiden mi? (yalnız ad biçimine ve havale türüne bakan tahmin) */
export function isPersonRow(r: Pick<BankRow, 'counterparty' | 'bookingText'>): boolean {
  if (!/ueberweisung|überweisung|gutschr|dauerauftrag/i.test(r.bookingText) || NOT_PERSON.test(r.counterparty)) return false;
  const w = r.counterparty.trim().split(/\s+/);
  return w.length >= 2 && w.length <= 5 && !/[\d/&+,:]/.test(r.counterparty);
}

/** Satırın gider kategorisi: nakit → anahtar kelime → kişi → diğer. */
export function categoryOfRow(r: BankRow): ExpenseCategory {
  if (/bargeldausz|auszahl\. mit/i.test(r.bookingText)) return 'cash';
  if (/kfz-?steuer/i.test(r.purpose)) return 'car';
  const m = merchantOf(r);
  const byName = guessCategory(m);
  if (byName !== 'other') return byName;
  if (/paypal|klarna/i.test(r.counterparty)) return m === r.counterparty ? 'other' : 'shopping';
  const byPurpose = guessCategory(r.purpose);
  if (isPersonRow(r)) return byPurpose === 'rent' ? 'rent' : 'people';
  return byPurpose;
}

const nameTokens = (s: string) => s.toLowerCase().split(/[^a-zäöüßçğış]+/).filter(Boolean);
export const sameName = (a: string, b: string) => {
  const x = nameTokens(a).sort().join(' ');
  return x.length > 0 && x === nameTokens(b).sort().join(' ');
};

/**
 * Hesap sahibinin adını tahmin eder: hem gelen hem giden havalede karşı taraf olan ve başka alıcıların
 * açıklamalarında da tam adı geçen kişi ("Miete März, Mustermann Max"). Kullanıcı ekranda düzeltir.
 */
export function suggestAccountHolder(rows: BankRow[]): string | undefined {
  const seen = new Map<string, { name: string; in: boolean; out: boolean }>();
  for (const r of rows) {
    if (!isPersonRow(r)) continue;
    const k = nameTokens(r.counterparty).sort().join(' ');
    const e = seen.get(k) ?? { name: r.counterparty, in: false, out: false };
    if (r.amountCents > 0) e.in = true; else e.out = true;
    seen.set(k, e);
  }
  let best: { name: string; n: number } | undefined;
  for (const e of seen.values()) {
    if (!e.in || !e.out) continue;
    const want = nameTokens(e.name);
    const n = rows.filter((r) => !sameName(r.counterparty, e.name)
      && ((t) => want.every((w) => t.has(w)))(new Set(nameTokens(r.purpose)))).length;
    if (n >= 2 && (!best || n > best.n)) best = { name: e.name, n };
  }
  return best?.name;
}

/** İade edilen ödemeler (Lastschrift iadesi, ulaşmayan havale): ödeme ve iadesi birbirini götürür → ikisinin hash'i. */
export function reversedHashes(rows: BankRow[]): Set<string> {
  const out = new Set<string>();
  const key = (s: string) => nameTokens(s).slice(0, 2).join(' ');
  for (const r of rows) {
    if (r.amountCents <= 0 || !/wiedergutschrift|rueckueberw|rücküberw/i.test(r.bookingText)) continue;
    const orig = rows.filter((x) => x.amountCents === -r.amountCents && x.date <= r.date && !out.has(x.hash)
      && key(x.counterparty) === key(r.counterparty)).sort((a, b) => b.date.localeCompare(a.date))[0];
    if (orig) { out.add(orig.hash); out.add(r.hash); }
  }
  return out;
}

/** Gider satırını (ya da firma iadesini: eksi tutar) uygulamanın harcama kaydına çevirir. */
export function rowToTransaction(r: BankRow): Transaction {
  const isKlarna = isKlarnaRow(r);
  return {
    id: `csv:${r.hash}`, date: r.date, amountCents: -r.amountCents, label: merchantOf(r) || r.purpose,
    category: isKlarna ? 'other' : categoryOfRow(r),
    source: 'sparkasse_csv', assignment: 'private', businessSharePct: 0,
    isKlarnaSettlement: isKlarna, importHash: r.hash,
  };
}

export function parseSparkasseCsv(text: string): ParsedCsv {
  const { rows, unknownHeaders } = parseSparkasseRows(text);
  return { rows: rows.filter((r) => r.amountCents < 0).map(rowToTransaction), unknownHeaders };
}
