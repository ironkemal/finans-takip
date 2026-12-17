import type { Cents } from '../money';
import { addMonths } from '../months';
import type { IncomeKind, IncomeSource, InsuranceType } from '../types';
import { isPersonRow, sameName, type BankRow } from './sparkasse';

/**
 * Banka dökümünden gelirler: maaş (LOHN/GEHALT), BAföG ve diğer yardımlar, bir kişiden düzenli gelen para.
 * Ay ay gerçekten yatan net tutar çıkarılır (saatlik işte her ay farklıdır). Kurallar: araştırma notları §12.
 */
export interface IncomeCandidate {
  key: string;
  label: string;
  kind: IncomeKind;
  /** salary: bordro; benefit: BAföG vb.; person: bir kişiden düzenli (seçili gelmez). */
  source: 'salary' | 'benefit' | 'person';
  /** Çalışılan ay → o ay için yatan toplam net. Maaş dışı gelirde yattığı ay. */
  months: { month: string; netCents: Cents }[];
  /** Son 3 tam ayın ortancası: gelecek aylar için tahmin. */
  typicalCents: Cents;
  payLag: 0 | 1;
  startDate: string;
  /** Artık gelmiyorsa son ay. */
  endMonth?: string;
  lastPaid: string;
  existingId?: string;
}

const ymOf = (d: string) => d.slice(0, 7);
const day = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86400000;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const firstWords = (s: string) => s.toLowerCase().split(/[^a-zäöüß0-9]+/).filter(Boolean);

const SALARY = /lohn|gehalt|bezuege|bezüge/i;
const BENEFITS: [RegExp, string, IncomeKind][] = [
  [/baf(?:oe|ö)g/i, 'BAföG', 'other'],
  [/wohngeld/i, 'Wohngeld', 'other'],
  [/stipendi/i, 'Stipendium', 'other'],
  [/elterngeld/i, 'Elterngeld', 'benefit'],
  [/arbeitslosengeld|\balg ?1?\b/i, 'Arbeitslosengeld', 'benefit'],
];

/** Açıklamadaki bordro ayı: "LOHN / GEHALT 11/26", "…/2512", "…/202505". Yoksa undefined. */
export function salaryMonth(purpose: string): string | undefined {
  const p = purpose.trim();
  const full = p.match(/\/(20\d{2})(0[1-9]|1[0-2])$/);
  if (full) return `${full[1]}-${full[2]}`;
  const my = p.match(/\b(0[1-9]|1[0-2])[/.](?:20)?(\d{2})$/);
  if (my) return `20${my[2]}-${my[1]}`;
  const ym = p.match(/\/(\d{2})(0[1-9]|1[0-2])$/);
  return ym ? `20${ym[1]}-${ym[2]}` : undefined;
}

export function detectIncomes(rows: BankRow[], opts: {
  holder?: string; enrolled?: boolean; minijobLimitCents: Cents; existing?: IncomeSource[];
}): IncomeCandidate[] {
  if (rows.length === 0) return [];
  const end = rows.map((r) => r.date).sort().at(-1) as string;
  const groups = new Map<string, { source: IncomeCandidate['source']; label: string; kind?: IncomeKind; rows: BankRow[] }>();
  const add = (key: string, g: { source: IncomeCandidate['source']; label: string; kind?: IncomeKind }, r: BankRow) => {
    const e = groups.get(key) ?? { ...g, rows: [] };
    e.rows.push(r);
    groups.set(key, e);
  };
  for (const r of rows) {
    if (r.amountCents <= 0 || (opts.holder && sameName(r.counterparty, opts.holder))) continue;
    const b = BENEFITS.find(([re]) => re.test(r.purpose));
    if (SALARY.test(r.bookingText)) add(`s:${firstWords(r.counterparty).slice(0, 2).join(' ')}`, { source: 'salary', label: r.counterparty }, r);
    else if (b) add(`b:${b[1]}`, { source: 'benefit', label: b[1], kind: b[2] }, r);
    else if (isPersonRow(r)) add(`p:${firstWords(r.counterparty).sort().join(' ')}`, { source: 'person', label: r.counterparty }, r);
  }

  const out: IncomeCandidate[] = [];
  for (const [key, g] of groups) {
    const sorted = [...g.rows].sort((a, b) => a.date.localeCompare(b.date));
    const last = sorted[sorted.length - 1];
    // Bordro ayı yazmıyorsa: ayın ilk yarısında yatan önceki ayın, ikinci yarısında yatan o ayın maaşı.
    const workOf = (r: BankRow) => (g.source !== 'salary' ? ymOf(r.date)
      : salaryMonth(r.purpose) ?? (Number(r.date.slice(8, 10)) <= 15 ? addMonths(ymOf(r.date), -1) : ymOf(r.date)));
    const byMonth = new Map<string, Cents>();
    for (const r of sorted) byMonth.set(workOf(r), (byMonth.get(workOf(r)) ?? 0) + r.amountCents);
    const months = [...byMonth].map(([month, netCents]) => ({ month, netCents })).sort((a, b) => a.month.localeCompare(b.month));
    const gone = day(end) - day(last.date) > 50;
    if (g.source === 'person') {
      // Tek tük borç/hediye gelir değildir: son 4 ayın en az 3'ünde gelmiş olmalı.
      const recent = [0, 1, 2, 3].filter((i) => byMonth.has(addMonths(ymOf(end), -i))).length;
      if (recent < 3 || gone) continue;
    }
    const typicalCents = median(months.slice(-3).map((m) => m.netCents));
    const lagged = sorted.filter((r) => workOf(r) < ymOf(r.date)).length;
    const kind: IncomeKind = g.kind ?? (g.source === 'person' ? 'other'
      : typicalCents <= opts.minijobLimitCents ? 'minijob' : opts.enrolled ? 'werkstudent' : 'employment');
    const words = new Set(firstWords(g.label).filter((w) => w.length >= 4));
    out.push({
      key, label: g.label, kind, source: g.source, months, typicalCents,
      payLag: lagged * 2 > sorted.length ? 1 : 0, startDate: `${months[0].month}-01`,
      endMonth: gone ? months[months.length - 1].month : undefined, lastPaid: last.date,
      existingId: opts.existing?.find((i) => (i.owner ?? 'self') === 'self' && firstWords(i.label).some((w) => words.has(w)))?.id,
    });
  }
  const rank = { salary: 0, benefit: 1, person: 2 };
  return out.sort((a, b) => rank[a.source] - rank[b.source] || b.lastPaid.localeCompare(a.lastPaid));
}

/** Aradaki ödemesiz aylar dahil ay listesi (0 = o ay para gelmedi; tahmin yerine 0 sayılsın diye). */
export function actualMonths(c: IncomeCandidate): { month: string; netCents: Cents }[] {
  const have = new Map(c.months.map((m) => [m.month, m.netCents]));
  const lastM = c.months[c.months.length - 1].month;
  const out: { month: string; netCents: Cents }[] = [];
  for (let m = c.months[0].month; m <= lastM; m = addMonths(m, 1)) out.push({ month: m, netCents: have.get(m) ?? 0 });
  return out;
}

const KASSE = /\bbarmer\b|techniker krankenkasse|\baok\b|\bdak\b|\bkkh\b|\bikk\b|\bbkk\b|krankenkasse/i;
const PERIOD = /beitrag\s+(\d{2})(\d{2})-(\d{2})(\d{2})/i;

/** Yasal kasanın hesaptan çektiği dönemli üyelik aidatı mı ("BEITRAG 0126-0326")? */
export const isHealthContribution = (r: BankRow) => r.amountCents < 0 && KASSE.test(r.counterparty) && PERIOD.test(r.purpose);

export interface HealthContribution { payer: string; monthlyCents: Cents; since: string; rowHashes: string[] }

/** Kendi ödenen sağlık sigortası: toplu çekim (3 ay) dönem uzunluğuna bölünür, ilk dönemin başı başlangıçtır. */
export function detectHealthContribution(rows: BankRow[]): HealthContribution | undefined {
  const list = rows.filter(isHealthContribution).sort((a, b) => a.date.localeCompare(b.date));
  if (list.length === 0) return undefined;
  const spans = list.map((r) => {
    const [, m1, y1, m2, y2] = r.purpose.match(PERIOD) as RegExpMatchArray;
    const n = Math.max(1, (Number(y2) - Number(y1)) * 12 + Number(m2) - Number(m1) + 1);
    return { from: `20${y1}-${m1}`, monthly: Math.round(-r.amountCents / n) };
  });
  return {
    payer: list[list.length - 1].counterparty, monthlyCents: spans[spans.length - 1].monthly,
    since: spans.map((s) => s.from).sort()[0], rowHashes: list.map((r) => r.hash),
  };
}

/** Bu sigorta türünde uygulama aylık aidatı kendisi gider olarak ekler. */
export const paysOwnInsurance = (i: InsuranceType) => i === 'student' || i === 'voluntary' || i === 'pkv';
