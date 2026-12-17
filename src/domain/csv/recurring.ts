import { expenseAmountAt } from '../changes';
import type { Cents } from '../money';
import { addMonths } from '../months';
import type { ExpenseCategory, RecurringExpense } from '../types';
import { isHealthContribution } from './income';
import { categoryOfRow, isKlarnaRow, isPersonRow, klarnaMerchant, merchantOf, reversedHashes, type BankRow } from './sparkasse';

/**
 * Banka dökümünden düzenli giderleri (Lastschrift/Dauerauftrag) bulur.
 * Gruplama: SEPA Gläubiger-ID + Mandatsreferenz (aynı sözleşme), yoksa karşı taraf adı.
 * Sözleşme numarası açıklamada yazıyorsa (VS, Abo, Vertrag…) o esas: aynı Mandat altındaki poliçeler ayrılır.
 * Ödemeler arası gün farkı aralığı, kalıcı tutar değişiklikleri zam listesini verir. Araştırma notları §11.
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
  /** İlk tutar ve sonraki kalıcı fiyat değişiklikleri (zam/indirim). */
  baseAmountCents: Cents;
  changes: { from: string; amountCents: Cents }[];
  /** 14 günde bir çekiliyor: tutarlar aylığa çevrildi (×26/12). */
  biweekly: boolean;
  /** Karşı taraf bir kişi (kira değil): borç/destek olabilir, seçili gelmez. */
  person: boolean;
  presetKey?: string;
  /** Zaten kayıtlı bir sabit gider (id). */
  existingId?: string;
  /** Bu öneriye ait satırlar (harcamalarda çift sayılmasın diye eşlenir). */
  rowHashes: string[];
}

const PRESET_RULES: [RegExp, string][] = [
  [/rundfunk|beitragsservice|ard zdf/i, 'rundfunk'],
  [/\bmiete\b|vermiet|hausverwalt|wohnungsbau|wohnbau|genossenschaft|immobilien/i, 'rent'],
  [/deutschlandticket|d-ticket|dticket/i, 'ticket'],
  [/semesterbeitrag|studierendenwerk|studentenwerk|r[üu]ckmeldung|hochschule|universit[aä]t/i, 'semester'],
  [/haftpflicht/i, 'liability'],
  [/hausrat/i, 'household'],
  [/rechtsschutz/i, 'legal'],
  [/kfz-?steuer/i, 'cartax'],
  [/kfz|autoversicherung|kraftfahrt/i, 'car'],
  [/fitness|cityfit|mcfit|clever fit|fitx|john reed|urban sports|gym/i, 'gym'],
  [/netflix|disney|prime video|amazon prime|dazn|wow tv|joyn|rtl\+/i, 'streaming'],
  [/spotify|apple music|deezer|tidal|youtube premium/i, 'music'],
  [/icloud|google one|google storage|dropbox|onedrive|microsoft 365/i, 'cloud'],
  [/kontof[üu]hrung|entgelt|kartenpreis|kontopreis/i, 'bank'],
  [/gasag|erdgas|\bgas\b/i, 'gas'],
  [/strom|stadtwerke|vattenfall|e\.on|\beon\b|enbw|yello|tibber|octopus|lichtblick|naturstrom|eprimo/i, 'power'],
  [/mobilfunk|otelo|telefonica|congstar|fraenk|aldi talk|blau\.de|winsim|drillisch|lebara|lidl connect/i, 'phone'],
  [/vodafone|telekom|1&1|1und1|\bo2\b|pyur|netcologne|m-net|glasfaser|dsl|kabel/i, 'internet'],
];

const YEARLY_HINT: Record<string, RecurringExpense['interval']> = {
  rundfunk: 'quarterly', liability: 'yearly', household: 'yearly', legal: 'yearly', car: 'yearly', cartax: 'yearly', semester: 'halfyearly',
};

export function guessPreset(text: string): string | undefined {
  for (const [re, key] of PRESET_RULES) if (re.test(text)) return key;
  return undefined;
}

const LEGAL = /\b(gmbh|ag|se|kg|ohg|ug|e\.?\s?v|co|mbh|haftungsbeschr[aä]nkt|deutschland|germany|europe|international|sarl|s\.?a\.?r\.?l|bv|ltd|inc)\b/gi;
const normName = (s: string) => s.toLowerCase().replace(LEGAL, ' ').replace(/[^a-zäöüß&+]+/g, ' ').trim();

function pretty(s: string): string {
  const t = s.replace(LEGAL, ' ').replace(/\s[+.]+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();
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

type Interval = RecurringExpense['interval'];
/** Ödemeler arası gün aralıkları (hafta sonu kayması ve elle ödeme payıyla). */
const BANDS: { iv: Interval; biweekly?: boolean; min: number; max: number }[] = [
  { iv: 'monthly', biweekly: true, min: 11, max: 17 },
  { iv: 'monthly', min: 22, max: 40 },
  { iv: 'quarterly', min: 68, max: 112 },
  { iv: 'halfyearly', min: 120, max: 215 },
  { iv: 'yearly', min: 300, max: 430 },
];
type Band = (typeof BANDS)[number];
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86400000;

/** Aralıkların en az %60'ı aynı banda düşüyorsa o bant. Atlanan/çift ödeme tolere edilir. */
function detectBand(rows: BankRow[]): Band | null {
  // (14 günlük aralık ancak en az 4 ödemeyle güvenilir)
  const gaps = rows.slice(1).map((r, i) => day(r.date) - day(rows[i].date));
  if (gaps.length === 0) return null;
  let best: Band | null = null, bestN = 0;
  for (const b of BANDS) {
    if (b.biweekly && rows.length < 4) continue;
    const n = gaps.filter((g) => g >= b.min && g <= b.max).length;
    if (n > bestN) { best = b; bestN = n; }
  }
  return best && bestN / gaps.length >= 0.6 ? best : null;
}

/** Uzun aralıkta araya giren ödeme (ör. eşin dönem harcı) seriye katılmaz, harcama olarak kalır. */
function spaced(rows: BankRow[], minGap: number): BankRow[] {
  const out: BankRow[] = [];
  for (const r of rows) if (out.length === 0 || day(r.date) - day(out[out.length - 1].date) >= minGap) out.push(r);
  return out;
}

const near = (a: number, b: number, pct: number, abs: number) => Math.abs(a - b) <= Math.max(b * pct, abs);

interface Series { rows: BankRow[]; base: Cents; changes: { from: string; amountCents: Cents }[]; current: Cents; variable: boolean; regular: number }

/**
 * Tutar seviyeleri: yeni tutar bir sonraki ödemede de sürüyorsa (ya da son ödeme öncekiler hep sabitken
 * değiştiyse) fiyat değişikliğidir; tek seferlik sapma fatura oynamasıdır. 3/6/12 aylıkta her değişiklik kalıcı sayılır.
 */
function toSeries(sorted: BankRow[], long: boolean): Series {
  const amt = (i: number) => -sorted[i].amountCents;
  const eq = (a: number, b: number) => near(a, b, 0.01, 5);
  // İlk ödeme kayıt ücreti/birikmiş dönem olabilir: seviye ilk kez tekrar eden tutardan başlar.
  let start = 0;
  if (!long) for (let i = 0; i + 1 < sorted.length; i++) if (eq(amt(i), amt(i + 1))) { start = i; break; }
  if (start > 2) start = 0;
  let level = amt(start);
  const base = level;
  const changes: Series['changes'] = [];
  const matched: BankRow[] = [];
  let variable = false, regular = 0;
  for (let i = start; i < sorted.length; i++) {
    const a = amt(i);
    if (!eq(a, level)) {
      const last = i === sorted.length - 1;
      if (long || (!last && eq(a, amt(i + 1))) || (last && !variable && i - start >= 3)) {
        level = a;
        const from = ymOf(sorted[i].date);
        if (changes.at(-1)?.from === from) changes.pop();
        changes.push({ from, amountCents: a });
      } else if (near(a, level, 0.2, 50)) variable = true;
    }
    if (eq(a, level)) regular++;
    if (near(a, level, 0.2, 50)) matched.push(sorted[i]);
  }
  return { rows: matched, base, changes, current: level, variable, regular: regular / (sorted.length - start) };
}

/** Sözleşme no'su: aynı Mandat altında birden çok poliçe/abonelik olabilir (sigortacı tek Mandat ile 4 poliçe çeker). */
function contractId(r: BankRow): string | undefined {
  const steuer = r.purpose.match(/kfz-?steuer f(?:ue|ü)r\s+([A-ZÄÖÜ]{1,3}[ -][A-Z]{1,2} ?\d{1,4})/i);
  if (steuer) return `kfzsteuer ${steuer[1]}`;
  if (/rundfunk/i.test(r.counterparty)) return 'rundfunk';
  const ids = [...r.purpose.matchAll(/\b(?:VS|Vertragskonto|Vertrag|Versicherung Nr\.?)\s*([A-Z]{0,3}-?\d{5,})/gi)].map((m) => m[1]);
  return ids.length === 1 ? `${normName(r.counterparty).split(' ')[0]} ${ids[0]}` : undefined;
}

/** Sigortacının adı tüm poliçelerde aynı → poliçe türü etikete eklenir. */
function labelOf(r: BankRow): string {
  const who = pretty(merchantOf(r));
  const kind = r.purpose.match(/\b(kfz-?steuer|kraftfahrt|haftpflicht|rechtsschutz|unfall|hausrat|kfz)(?=-?versicherung|\b)/i)?.[0];
  return kind && !who.toLowerCase().includes(kind.toLowerCase()) ? `${who} · ${kind}` : who;
}

const stepOf = (iv: RecurringExpense['interval']) => (iv === 'monthly' ? 1 : iv === 'quarterly' ? 3 : iv === 'halfyearly' ? 6 : 12);

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9äöüß]+/).filter((w) => w.length >= 4);

function findExisting(label: string, amount: Cents, presetKey: string | undefined, existing: RecurringExpense[]): string | undefined {
  const exact = existing.find((e) => e.label === label);
  if (exact) return exact.id;
  const w = new Set(words(label));
  for (const e of existing) {
    if (label.includes(' · ') && e.label.includes(' · ')) continue; // aynı sigortacının başka poliçesi
    const now = expenseAmountAt(e, '9999-12'); // zamlı son tutar
    const close = Math.abs(now - amount) <= Math.max(now * 0.1, 100);
    if (presetKey && e.presetKey === presetKey && close) return e.id;
    if (close && words(e.label).some((x) => w.has(x))) return e.id;
  }
  return undefined;
}

export function detectRecurring(all: BankRow[], existing: RecurringExpense[] = []): RecurringCandidate[] {
  if (all.length === 0) return [];
  const reversed = reversedHashes(all);
  // Kartla kasada ödenen (KARTENZAHLUNG/girocard) sabit gider değildir; toplu Klarna ayrı izlenir.
  const expenses = all.filter((r) => r.amountCents < 0 && !reversed.has(r.hash) && !isKlarnaRow(r) && !isHealthContribution(r)
    && !/karte|girocard|debitk|bargeld|auszahl|pos\b/i.test(r.bookingText));
  const lastDay = Math.max(...all.map((r) => day(r.date)));

  const groups = new Map<string, BankRow[]>();
  for (const r of expenses) {
    const merchant = merchantOf(r);
    const paypal = /paypal/i.test(r.counterparty);
    if (paypal && merchant === r.counterparty) continue; // satıcısı belli olmayan PayPal: düzen aranamaz
    const contract = contractId(r);
    const key = contract ? `c:${contract.toLowerCase()}`
      : r.creditorId && r.mandateRef && !paypal && !klarnaMerchant(r) ? `m:${r.creditorId}|${r.mandateRef}` : `n:${normName(merchant)}`;
    if (key === 'n:') continue;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const out: RecurringCandidate[] = [];
  const push = (key: string, sorted: BankRow[], s: Series, band: Band | null, interval: Interval) => {
    const first = s.rows[0] ?? sorted[0], last = sorted[sorted.length - 1];
    const text = `${last.counterparty} ${last.purpose}`;
    const label = labelOf(last), presetKey = guessPreset(text);
    const biweekly = !!band?.biweekly;
    const m = (c: Cents) => (biweekly ? Math.round((c * 26) / 12) : c);
    const maxGap = band ? band.max : stepOf(interval) * 31 + 10;
    out.push({
      key, label, amountCents: m(s.current), baseAmountCents: m(s.base),
      changes: s.changes.map((c) => ({ ...c, amountCents: m(c.amountCents) })),
      interval, startDate: first.date, lastDate: last.date, count: sorted.length, variable: s.variable, biweekly,
      ended: lastDay - day(last.date) > maxGap + 7, lowConfidence: !band, category: categoryOfRow(last), presetKey,
      person: isPersonRow(last) && presetKey !== 'rent',
      existingId: findExisting(label, m(s.current), presetKey, existing), rowHashes: s.rows.map((r) => r.hash),
    });
  };

  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const named = key.startsWith('n:');
    const preset = guessPreset(`${sorted[sorted.length - 1].counterparty} ${sorted[sorted.length - 1].purpose}`);
    const band = detectBand(sorted);
    if (band) {
      const s = toSeries(band.iv === 'monthly' ? sorted : spaced(sorted, band.min * 0.7), band.iv !== 'monthly');
      // Adla gruplananda alışverişi elemek için: bilinen bir gider ya da en az 3 ödeme, çoğu aynı tutarda.
      const steady = band.iv === 'monthly' ? s.regular >= (named ? 0.6 : 0.5)
        : s.changes.every((c, i) => near(c.amountCents, i ? s.changes[i - 1].amountCents : s.base, 0.25, 100));
      if (steady && (!named || sorted.length >= 3 || preset)) { push(key, sorted, s, band, band.iv); continue; }
    }
    if (named) {
      // Aynı satıcıda abonelik + tek tek alışveriş (Voi aylık paket + sürüşler): birebir aynı tutarlar arasında aranır.
      const byAmount = new Map<number, BankRow[]>();
      for (const r of sorted) byAmount.set(r.amountCents, [...(byAmount.get(r.amountCents) ?? []), r]);
      for (const [a, rows] of byAmount) {
        const b = rows.length >= 3 ? detectBand(rows) : null;
        if (b) push(`${key}#${-a}`, rows, toSeries(rows, b.iv !== 'monthly'), b, b.iv);
      }
    }
    // Tek ödeme ama bilinen yıllık/çeyreklik gider (Rundfunk, sigorta…): düşük güvenle.
    const hint = preset ? YEARLY_HINT[preset] : undefined;
    if (sorted.length === 1 && hint) push(key, sorted, toSeries(sorted, true), null, hint);
  }
  return out.sort((a, b) => Number(a.lowConfidence) - Number(b.lowConfidence) || b.amountCents - a.amountCents);
}

/** Varsayılan seçim: güvenilir, bitmemiş, kayıtlı olmayan. */
export const defaultSelected = (c: RecurringCandidate) => !c.lowConfidence && !c.ended && !c.existingId && !c.person;

/** Öneriyi sabit gidere çevirir. */
export function candidateToExpense(c: RecurringCandidate, id: string): RecurringExpense {
  return {
    id, label: c.label, amountCents: c.baseAmountCents, changes: c.changes.length ? c.changes : undefined, interval: c.interval, startDate: c.startDate,
    endDate: c.ended ? c.lastDate : undefined, presetKey: c.presetKey, category: c.category,
    assignment: 'private', businessSharePct: 0, paidVia: 'sparkasse', spread: c.interval === 'monthly' ? undefined : true,
  };
}
