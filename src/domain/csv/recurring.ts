import type { Cents } from '../money';
import { addMonths } from '../months';
import type { ExpenseCategory, RecurringExpense } from '../types';
import { guessCategory, isKlarnaRow, type BankRow } from './sparkasse';

/**
 * Banka dökümünden düzenli giderleri (Lastschrift/Dauerauftrag) bulur.
 * Gruplama: SEPA Gläubiger-ID + Mandatsreferenz (aynı sözleşme), yoksa karşı taraf adı.
 * Bir grupta tutarı sabit (±%3) ya da az oynayan (fatura, ±%15) ödemeler aylık/3/6/12 aylık
 * aralıkla tekrar ediyorsa öneri olur. Kaynak: araştırma notları §11.
 */
export interface RecurringCandidate {
  key: string;
  label: string;
  amountCents: Cents; // son ödeme
  interval: RecurringExpense['interval'];
  startDate: string; // ilk görülen ödeme
  lastDate: string;
  count: number;
  /** Tutar oynuyor mu (telefon faturası gibi). */
  variable: boolean;
  /** Son ödemeden beri bir dönem geçti, yeni ödeme yok → muhtemelen bitti. */
  ended: boolean;
  /** Tek ödeme ama bilinen yıllık/çeyreklik gider (Rundfunk, sigorta…): düşük güven. */
  lowConfidence: boolean;
  category: ExpenseCategory;
  presetKey?: string;
  /** Zaten kayıtlı bir sabit gider (id). */
  existingId?: string;
  /** Bu öneriye ait satırlar (harcamalarda çift sayılmasın diye eşlenir). */
  rowHashes: string[];
}

const PRESET_RULES: [RegExp, string][] = [
  [/rundfunk|beitragsservice|ard zdf/i, 'rundfunk'],
  [/miete|vermiet|hausverwalt|wohnungsbau|wohnbau|genossenschaft|immobilien/i, 'rent'],
  [/deutschlandticket|d-ticket|dticket/i, 'ticket'],
  [/semesterbeitrag|studierendenwerk|studentenwerk|r[üu]ckmeldung/i, 'semester'],
  [/haftpflicht/i, 'liability'],
  [/hausrat/i, 'household'],
  [/rechtsschutz/i, 'legal'],
  [/kfz|autoversicherung/i, 'car'],
  [/fitness|mcfit|clever fit|fitx|john reed|urban sports|gym/i, 'gym'],
  [/netflix|disney|prime video|amazon prime|dazn|wow tv|joyn|rtl\+/i, 'streaming'],
  [/spotify|apple music|deezer|tidal|youtube premium/i, 'music'],
  [/icloud|google one|google storage|dropbox|onedrive|microsoft 365/i, 'cloud'],
  [/kontof[üu]hrung|entgelt|kartenpreis|kontopreis/i, 'bank'],
  [/gasag|erdgas|\bgas\b/i, 'gas'],
  [/strom|stadtwerke|vattenfall|e\.on|\beon\b|enbw|yello|tibber|octopus|lichtblick|naturstrom|eprimo/i, 'power'],
  [/mobilfunk|congstar|fraenk|aldi talk|blau\.de|winsim|drillisch|lebara|lidl connect/i, 'phone'],
  [/vodafone|telekom|1&1|1und1|\bo2\b|telefonica|pyur|netcologne|m-net|glasfaser|dsl|kabel/i, 'internet'],
];

const YEARLY_HINT: Record<string, RecurringExpense['interval']> = {
  rundfunk: 'quarterly', liability: 'yearly', household: 'yearly', legal: 'yearly', car: 'yearly', semester: 'halfyearly',
};

export function guessPreset(text: string): string | undefined {
  for (const [re, key] of PRESET_RULES) if (re.test(text)) return key;
  return undefined;
}

const LEGAL = /\b(gmbh|ag|se|kg|ohg|ug|e\.?\s?v|co|mbh|haftungsbeschr[aä]nkt|deutschland|germany|europe|international|sarl|s\.?a\.?r\.?l|bv|ltd|inc)\b/gi;
const normName = (s: string) => s.toLowerCase().replace(LEGAL, ' ').replace(/[^a-zäöüß&+]+/g, ' ').trim();

/** "PayPal (Europe)…" gibi aracılarda asıl satıcı Verwendungszweck'te ("Ihr Einkauf bei Netflix"). */
function merchantOf(r: BankRow): string {
  if (/paypal/i.test(r.counterparty)) {
    const m = r.purpose.match(/(?:einkauf bei|bei)\s+([^,.]+)/i);
    if (m) return m[1].trim();
  }
  return r.counterparty || r.purpose.split(/\s{2,}|,/)[0];
}

function pretty(s: string): string {
  const t = s.replace(LEGAL, ' ').replace(/\s+/g, ' ').trim();
  const base = t.length > 0 ? t : s;
  return base.length > 32 ? `${base.slice(0, 31)}…` : base;
}

const ymOf = (d: string) => d.slice(0, 7);
const mIdx = (ym: string) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Tutar kümeleri: aynı SEPA sözleşmesinde (Mandat) grup bütünü ±%15 içindeyse tek küme (fatura),
 * değilse ±%3 kümeler. Mandatsız (ad ile gruplanan) ödemelerde yalnız ±%3: alışveriş sayılmasın.
 */
function clusters(rows: BankRow[], allowVariable: boolean): { rows: BankRow[]; variable: boolean }[] {
  const amts = rows.map((r) => -r.amountCents);
  const med = median(amts);
  if (allowVariable && amts.every((a) => Math.abs(a - med) <= med * 0.15)) {
    return [{ rows, variable: amts.some((a) => Math.abs(a - med) > Math.max(med * 0.03, 50)) }];
  }
  const out: { rows: BankRow[]; ref: number }[] = [];
  for (const r of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
    const a = -r.amountCents;
    const c = out.find((x) => Math.abs(a - x.ref) <= (allowVariable ? Math.max(x.ref * 0.03, 50) : Math.max(x.ref * 0.01, 10)));
    if (c) c.rows.push(r); else out.push({ rows: [r], ref: a });
  }
  return out.map((c) => ({ rows: c.rows, variable: false }));
}

const INTERVALS: [number, RecurringExpense['interval']][] = [[1, 'monthly'], [3, 'quarterly'], [6, 'halfyearly'], [12, 'yearly']];

/** Ardışık ödemeler arası ay farkından aralık; düzensizse null. */
function detectInterval(dates: string[]): RecurringExpense['interval'] | null {
  const months = [...new Set(dates.map(ymOf))].sort();
  if (months.length !== dates.length) return null; // aynı ayda birden çok → düzenli sabit gider değil
  if (months.length < 2) return null;
  const gaps = months.slice(1).map((m, i) => mIdx(m) - mIdx(months[i]));
  for (const [n, iv] of INTERVALS) {
    const ok = gaps.filter((g) => g === n).length;
    // bir ayın atlanması (ör. banka günü kayması) tolere edilir
    if (ok >= Math.max(1, gaps.length - 1) && gaps.every((g) => g % n === 0)) return iv;
  }
  return null;
}

const stepOf = (iv: RecurringExpense['interval']) => (iv === 'monthly' ? 1 : iv === 'quarterly' ? 3 : iv === 'halfyearly' ? 6 : 12);

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9äöüß]+/).filter((w) => w.length >= 4);

function findExisting(label: string, amount: Cents, presetKey: string | undefined, existing: RecurringExpense[]): string | undefined {
  const w = new Set(words(label));
  for (const e of existing) {
    const close = Math.abs(e.amountCents - amount) <= Math.max(e.amountCents * 0.1, 100);
    if (presetKey && e.presetKey === presetKey && close) return e.id;
    if (close && words(e.label).some((x) => w.has(x))) return e.id;
  }
  return undefined;
}

export function detectRecurring(rows: BankRow[], existing: RecurringExpense[] = []): RecurringCandidate[] {
  // Kartla kasada ödenen (KARTENZAHLUNG/girocard) sabit gider değildir; Klarna ayrı izlenir.
  const expenses = rows.filter((r) => r.amountCents < 0 && !isKlarnaRow(r) && !/karte|girocard|debitk|pos\b/i.test(r.bookingText));
  if (expenses.length === 0) return [];
  const lastYm = expenses.map((r) => ymOf(r.date)).sort().at(-1) as string;

  const groups = new Map<string, BankRow[]>();
  for (const r of expenses) {
    const merchant = merchantOf(r);
    const key = r.creditorId && r.mandateRef && !/paypal/i.test(r.counterparty)
      ? `m:${r.creditorId}|${r.mandateRef}` : `n:${normName(merchant)}`;
    if (key === 'n:') continue;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const out: RecurringCandidate[] = [];
  for (const [key, list] of groups) {
    const cs = clusters(list, key.startsWith('m:'));
    cs.forEach((c, ci) => {
      const sorted = [...c.rows].sort((a, b) => a.date.localeCompare(b.date));
      const first = sorted[0], last = sorted[sorted.length - 1];
      const label = pretty(merchantOf(last));
      const text = `${last.counterparty} ${last.purpose}`;
      const presetKey = guessPreset(text);
      let interval = detectInterval(sorted.map((r) => r.date));
      let lowConfidence = false;
      if (!interval) {
        // Tek ödeme ama bilinen yıllık/çeyreklik gider ya da Lastschrift ile sözleşmeli yıllık ödeme.
        const hint = presetKey ? YEARLY_HINT[presetKey] : undefined;
        if (sorted.length === 1 && hint) { interval = hint; lowConfidence = true; } else return;
      }
      const amountCents = -last.amountCents;
      const ended = addMonths(ymOf(last.date), stepOf(interval)) < lastYm;
      out.push({
        key: `${key}#${ci}`, label, amountCents, interval, startDate: first.date, lastDate: last.date, count: sorted.length,
        variable: c.variable, ended, lowConfidence, category: guessCategory(text), presetKey,
        existingId: findExisting(label, amountCents, presetKey, existing), rowHashes: sorted.map((r) => r.hash),
      });
    });
  }
  return out.sort((a, b) => Number(a.lowConfidence) - Number(b.lowConfidence) || b.amountCents - a.amountCents);
}

/** Varsayılan seçim: güvenilir, bitmemiş, kayıtlı olmayan. */
export const defaultSelected = (c: RecurringCandidate) => !c.lowConfidence && !c.ended && !c.existingId;

/** Öneriyi sabit gidere çevirir. */
export function candidateToExpense(c: RecurringCandidate, id: string): RecurringExpense {
  return {
    id, label: c.label, amountCents: c.amountCents, interval: c.interval, startDate: c.startDate,
    endDate: c.ended ? c.lastDate : undefined, presetKey: c.presetKey, category: c.category,
    assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse', spread: c.interval === 'monthly' ? undefined : true,
  };
}
