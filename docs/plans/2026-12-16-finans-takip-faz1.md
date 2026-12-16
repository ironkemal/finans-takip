# Finans Takip Faz 1 — Uygulama Planı

> **Uygulayan ajan için:** Görevleri sırayla, kutucukları (`- [ ]`) işaretleyerek yap.
> Her görevde önce test, sonra kod (TDD). Her görevin sonunda commit at.
> Kullanıcıya Türkçe yaz, cevaba "Patron" ile başla. Skill kütüphanesi: `../skillerim/INDEX.md`
> (UI için `frontend-design`, bitirmeden önce `verification-before-completion`).

**Hedef:** Telefonda çalışan, veriyi cihazda tutan, Almanya vergi motorlu kişisel finans uygulaması (Android APK).

**Mimari:** Expo + TypeScript. `src/domain/` saf TS vergi/finans motoru (Jest testli), `src/db/` expo-sqlite
depoları, `app/` expo-router ekranları. UI hesap yapmaz, yalnız motoru çağırır.

**Teknoloji:** Expo SDK (en güncel kararlı), expo-router, expo-sqlite, expo-document-picker,
expo-file-system, papaparse (CSV), zustand (UI durumu), jest-expo, @testing-library/react-native.

**Spec:** `docs/specs/2026-12-16-finans-takip-design.md` — önce onu oku.

**Durum:** Görev 1–16 tamamlandı (v1). v2 (2026-12-16): aylık bütçe odaklı yeniden tasarım uygulandı — bkz. `docs/specs/2026-12-16-finans-takip-design-v2.md` ve araştırma notları. Açık işler: UI cihazda elle denenmedi; parametrelerin resmi metinle son kontrolü; kalıcı keystore secret; Faz 2 (Claude API, FinTS, yedek).

## Genel kısıtlar

- Tutarlar veritabanında ve motor arayüzünde **integer cent**. Tarife fonksiyonları içeride euro kullanır.
- Vergi parametreleri yalnız `src/domain/params/` içinde; kodda sabit vergi rakamı yazılmaz.
- UI metinleri Türkçe, vergi terimleri Almanca.
- Sunucu yok, ağ çağrısı yok (Faz 1).
- Expo/EAS hesabı kullanılmaz; APK GitHub Actions ile üretilir, kendi keystore ile imzalanır.
- Başkaları da kullanabilecek: koda kişisel veri gömme; tüm UI metinleri `src/i18n/tr.ts` üzerinden `t()` ile.
- İlk açılışta "Tahmindir, vergi danışmanlığı değildir" onayı.
- Branch: `claude/laughing-fermat-ijctxb`.

## Dosya yapısı

```
app/                      expo-router ekranları
  _layout.tsx             kök; profil yoksa /onboarding'e yönlendirir
  onboarding/index.tsx    sihirbaz
  (tabs)/_layout.tsx      sekmeler: Panel, Gelirler, Giderler, Vergi, Ayarlar
  (tabs)/index.tsx        Panel
  (tabs)/income.tsx
  (tabs)/expenses.tsx
  (tabs)/tax.tsx
  (tabs)/settings.tsx
src/domain/
  money.ts                cent yardımcıları
  types.ts                Profile, IncomeSource, RecurringExpense, Transaction, TaxResult
  params/2025.ts, 2026.ts, index.ts
  tariff.ts               §32a ESt tarifesi + Splitting
  surcharges.ts           Soli, Kirchensteuer
  social.ts               Sozialabgaben
  tradeTax.ts             Gewerbesteuer + §35
  deductions.ts           kategori → vergi işlemi tablosu
  annualize.ts            gider/gelirleri yıla ve aya çevirme
  taxEngine.ts            computeTax(input): TaxResult
  advice.ts               öneriler
  cashflow.ts             aylık nakit akışı + Klarna mutabakatı
  csv/sparkasse.ts        Sparkasse CSV ayrıştırıcı
src/db/
  schema.ts, client.ts, repos.ts
src/ui/                   ortak bileşenler (MoneyInput, Card, Row…)
__tests__/domain/*.test.ts
.github/workflows/test.yml, android-apk.yml
```

---

### Görev 1: Proje iskeleti + test altyapısı

**Dosyalar:** repo kökü, `package.json`, `jest.config.js`, `.github/workflows/test.yml`, `src/domain/money.ts`, `__tests__/domain/money.test.ts`

- [x] `npx create-expo-app@latest . --template tabs` (boş repoda; `docs/` korunur). TypeScript strict açık olsun.
- [ ] `npx expo install expo-sqlite expo-document-picker expo-file-system` ve `npm i papaparse zustand`, `npm i -D @types/papaparse jest-expo jest @testing-library/react-native`.
- [ ] `package.json`'a `"test": "jest"`, jest preset `jest-expo`.
- [ ] Önce test:

```ts
// __tests__/domain/money.test.ts
import { euro, cents, floorEuro } from '../../src/domain/money';
test('cent dönüşümleri', () => {
  expect(cents(12.34)).toBe(1234);
  expect(euro(1234)).toBe(12.34);
  expect(floorEuro(123456)).toBe(1234); // 1234,56 € → 1234 €
});
```

- [ ] Uygulama:

```ts
// src/domain/money.ts
export type Cents = number;
export const cents = (eur: number): Cents => Math.round(eur * 100);
export const euro = (c: Cents): number => c / 100;
export const floorEuro = (c: Cents): number => Math.floor(c / 100);
export const fmt = (c: Cents) =>
  (c / 100).toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
```

- [ ] `src/i18n/tr.ts` (düz anahtar→metin nesnesi) ve `src/i18n/index.ts` (`t(key, vars?)`, `{x}` yer tutucu). Test: `t('hello', {name:'A'})`.
- [ ] `.github/workflows/test.yml`: push'ta `npm ci && npx tsc --noEmit && npm test`.
- [ ] `npm test` geçer → commit `chore: expo iskeleti ve test altyapısı`.

### Görev 2: Tipler ve yıl parametreleri

**Dosyalar:** `src/domain/types.ts`, `src/domain/params/{2025,2026,index}.ts`, `__tests__/domain/params.test.ts`

**Üretir:** `TaxParams`, `getParams(year): { params: TaxParams; exact: boolean }`, tüm domain tipleri.

- [ ] Tipler (spec §4 ile birebir):

```ts
// src/domain/types.ts
import type { Cents } from './money';
export type Bundesland = 'BW'|'BY'|'BE'|'BB'|'HB'|'HH'|'HE'|'MV'|'NI'|'NW'|'RP'|'SL'|'SN'|'ST'|'SH'|'TH';
export type Assignment = 'private'|'employment'|'business';
export interface Profile {
  taxYear: number; state: Bundesland; maritalStatus: 'single'|'married';
  birthYear: number; churchMember: boolean;
  spouse?: { churchMember: boolean; employed: boolean; grossYearlyCents: Cents; withheldLohnsteuerCents: Cents };
  children: { birthYear: number }[];
  healthInsurance: 'gkv'|'pkv'; zusatzbeitragPct: number; // ör. 2.9
  student: { enrolled: boolean; kind: 'erststudium'|'zweitstudium'|'none' };
  employmentStart?: string; // ISO tarih
  homeofficeDays: number; commuteKm: number; commuteDays: number;
}
export type IncomeKind = 'employment'|'minijob'|'werkstudent'|'business'|'ug_salary'|'ug_dividend';
export interface IncomeSource {
  id: string; kind: IncomeKind; label: string;
  grossMonthlyCents?: Cents; grossYearlyCents?: Cents;
  startDate?: string; endDate?: string;
  withheldLohnsteuerYTDCents?: Cents;
  ugSalarySocialInsured?: boolean;
  business?: { type: 'gewerbe'|'freiberuf'; expectedRevenueYearlyCents: Cents; hebesatzPct: number; kleinunternehmer: boolean; previousYearRevenueCents: Cents };
}
export type ExpenseCategory =
  'software_ai'|'phone_internet'|'hardware'|'education_literature'|'study_fees'|
  'rent'|'utilities'|'groceries'|'insurance_liability'|'household_services'|'donation'|
  'transport'|'leisure'|'other';
export interface RecurringExpense {
  id: string; label: string; amountCents: Cents; interval: 'monthly'|'quarterly'|'yearly';
  startDate: string; endDate?: string; category: ExpenseCategory;
  assignment: Assignment; businessSharePct: number; paidVia: 'sparkasse'|'klarna'|'other';
}
export interface Transaction {
  id: string; date: string; amountCents: Cents; label: string; category: ExpenseCategory;
  source: 'manual'|'sparkasse_csv'|'klarna'; assignment: Assignment; businessSharePct: number;
  isKlarnaSettlement: boolean; importHash?: string;
}
export interface TaxInput { profile: Profile; incomes: IncomeSource[]; recurring: RecurringExpense[]; transactions: Transaction[] }
```

- [ ] `TaxParams` ve 2026 değerleri. **Her değeri BMF / gesetze-im-internet.de üzerinden doğrula**; dosyanın başına kaynak linklerini yorum olarak yaz:

```ts
// src/domain/params/2026.ts
import type { TaxParams } from './index';
export const P2026: TaxParams = {
  year: 2026,
  tariff: { gfb: 12348, z2: 17799, z3: 69878, z4: 277825,
    a2: 914.51, b2: 1400, a3: 173.10, b3: 2397, c3: 1034.87, m4: 0.42, c4: 11135.63, m5: 0.45, c5: 19470.38 },
  soli: { rate: 0.055, freigrenzeSingle: 20350, milderung: 0.119 },
  churchRate: { BY: 0.08, BW: 0.08, default: 0.09 },
  social: { kvGeneral: 0.146, pv: 0.036, pvChildlessExtra: 0.006, rv: 0.186, av: 0.026,
    bbgKvMonthly: 5812.5, bbgRvMonthly: 8450, minijobLimitMonthly: 603 },
  werbungskostenPauschale: 1230, sonderausgabenPauschale: 36,
  homeofficePerDay: 6, homeofficeMax: 1260, commutePerKm: 0.38,
  erststudiumMax: 6000, sparerPauschbetrag: 1000, abgeltungRate: 0.25,
  kinderfreibetragTotal: 9756, kindergeldMonthly: 259,
  gewSt: { freibetrag: 24500, messzahl: 0.035, anrechnungFaktor: 4.0 },
  kleinunternehmer: { prevYear: 25000, currentYear: 100000 },
};
```

2025 dosyası aynı şema: gfb 12096, z2 17443, z3 68480, a2 932.30, a3 176.64, c3 1015.13, c4 10911.92, c5 19246.67,
soli Freigrenze 19950, bbgKvMonthly 5512.5, bbgRvMonthly 8050, minijob 556, kinderfreibetragTotal 9600, kindergeld 255,
zusatzbeitrag profilde. Diğerleri 2026 ile aynı (doğrula).

- [ ] `getParams(year)`: varsa `{params, exact:true}`, yoksa en yakın yıl `{exact:false}`. Test: `getParams(2026).exact === true`, `getParams(2030).params.year === 2026 && exact === false`.
- [ ] commit `feat(domain): tipler ve 2025/2026 vergi parametreleri`.

### Görev 3: ESt tarifesi + Splitting

**Dosyalar:** `src/domain/tariff.ts`, `__tests__/domain/tariff.test.ts` · **Üretir:** `incomeTax(zvEEuro, params, splitting): number` (tam euro)

- [ ] Test (değerler 2026 formülünden elle hesaplandı):

```ts
import { incomeTax } from '../../src/domain/tariff';
import { P2026 } from '../../src/domain/params/2026';
test.each([[12348,0],[15000,435],[17799,1034],[20000,1570],[50000,10548],[69878,18213],[100000,30864],[300000,115529]])
  ('2026 tarife zvE %i → %i', (zvE, est) => expect(incomeTax(zvE, P2026, false)).toBe(est));
test('Splitting 80.000 → 14.418', () => expect(incomeTax(80000, P2026, true)).toBe(14418));
```

- [ ] Uygulama:

```ts
import type { TaxParams } from './params';
function tarif(x: number, p: TaxParams): number {
  const t = p.tariff; x = Math.floor(x);
  let s: number;
  if (x <= t.gfb) s = 0;
  else if (x <= t.z2) { const y = (x - t.gfb) / 10000; s = (t.a2 * y + t.b2) * y; }
  else if (x <= t.z3) { const z = (x - t.z2) / 10000; s = (t.a3 * z + t.b3) * z + t.c3; }
  else if (x <= t.z4) s = t.m4 * x - t.c4;
  else s = t.m5 * x - t.c5;
  return Math.floor(s);
}
export function incomeTax(zvE: number, p: TaxParams, splitting: boolean): number {
  if (zvE <= 0) return 0;
  return splitting ? 2 * tarif(zvE / 2, p) : tarif(zvE, p);
}
/** Marjinal oran: (ESt(x+100) − ESt(x)) / 100 */
export const marginalRate = (zvE: number, p: TaxParams, s: boolean) =>
  (incomeTax(zvE + 100, p, s) - incomeTax(zvE, p, s)) / 100;
```

- [ ] commit `feat(domain): §32a tarifesi ve Splitting`.

### Görev 4: Soli ve Kirchensteuer

**Dosyalar:** `src/domain/surcharges.ts`, test · **Üretir:** `soli(est, p, splitting)`, `churchTax(est, state, p)`

- [ ] Testler: `soli(20000, P2026, false) === 0`; `soli(30000,P2026,false) === Math.floor(min(0.055*30000, 0.119*(30000-20350)))` = 1148; `soli(30000,P2026,true) === 0` (Freigrenze ×2); `churchTax(1000,'BY',P2026)===80`, `'NW'`→90.
- [ ] Uygulama: `if (est <= fg) 0 else floor(min(rate*est, milderung*(est-fg)))`, fg = splitting ? 2×single : single. Kirchensteuer basit oran × ESt (Kinderfreibetrag etkisi Faz 2).
- [ ] commit.

### Görev 5: Sozialabgaben

**Dosyalar:** `src/domain/social.ts`, test · **Üretir:** `employeeSocial(grossYearlyEuro, kind, profile, p): { kv, pv, rv, av, total }` (euro, yıllık)

Kurallar: `employment`/`ug_salary`(sigortalıysa): KV = min(brüt, BBG_KV×12) × (kvGeneral + zusatz)/2; PV = aynı taban × (pv/2 + (çocuksuz ve yaş>23 ? pvChildlessExtra : 0)); RV, AV = min(brüt, BBG_RV×12) × oran/2. `werkstudent`: yalnız RV. `minijob`: hepsi 0. `pkv`: kv=pv=0 (Faz 1 basitleştirme, ekranda not).

- [ ] Test: 2026, brüt 50.000, zusatz 2.9, çocuksuz, 30 yaş → kv = 50000×0.0875 = 4375; pv = 50000×(0.018+0.006)=1200; rv = 4650; av = 650; total 10875. Werkstudent 15.000 → total 1395. Brüt 100.000 → kv tabanı 69.750.
- [ ] commit.

### Görev 6: Gewerbesteuer + §35

**Dosyalar:** `src/domain/tradeTax.ts`, test · **Üretir:** `tradeTax(profitEuro, hebesatzPct, p): { gewSt, messbetrag, anrechnung }`

- [ ] Uygulama: `base = floor((profit − freibetrag)/100)*100` (≤0 → hepsi 0); `messbetrag = base × messzahl`; `gewSt = floor(messbetrag × hebesatz/100)`; `anrechnung = min(anrechnungFaktor × messbetrag, gewSt)`.
- [ ] Test: kâr 60.000, Hebesatz 400 → base 35.500, messbetrag 1242 (tam euroya aşağı, §14 GewStG), gewSt 4968, anrechnung 4968. Kâr 20.000 → 0.
- [ ] Not: §35 mahsubu ayrıca o gelire düşen ESt payıyla sınırlıdır — `taxEngine`'de `min(anrechnung, est)` uygula.
- [ ] commit.

### Görev 7: Yıllıklaştırma ve kesinti tablosu

**Dosyalar:** `src/domain/annualize.ts`, `src/domain/deductions.ts`, testler

**Üretir:**
- `yearlyAmount(e: RecurringExpense, year): Cents` — yıl içindeki ay sayısına göre (startDate/endDate kırpılır). monthly×aylar, quarterly×ceil(aylar/3), yearly yıl içinde başlıyorsa/aktifse 1 kez.
- `incomeYearly(i: IncomeSource, year): Cents` — grossYearly varsa o (ay oranıyla kırp), yoksa monthly×aktif ay.
- `DEDUCTION_RULES: Record<ExpenseCategory, { defaultAssignment: Assignment; treatment: 'werbungskosten'|'betriebsausgabe'|'sonderausgabe_studium'|'haushaltsnah35a'|'sonderausgabe'|'none'; capMonthlyEuro?: number; sharePctDefault: number; hintTr: string }>` — spec §7 tablosu birebir. `phone_internet`: share 20, capMonthly 20. `study_fees`: treatment profil Studium türüne göre motor içinde seçilir.
- `deductibleCents(amount, assignment, sharePct): Cents` = private ise 0, değilse amount × share/100.

- [ ] Testler: 1 Mart'ta başlayan 10 €/ay abonelik 2026 → 10000 cent; yearly 120 € 2026 → 12000; endDate 2026-06-30 → 6 ay. Telefon 50 €/ay employment %20 cap 20 → yıllık 120 €.
- [ ] commit.

### Görev 8: Vergi motoru (`computeTax`)

**Dosyalar:** `src/domain/taxEngine.ts`, `__tests__/domain/taxEngine.test.ts`

**Tüketir:** Görev 2–7. **Üretir:**

```ts
export interface TaxResult {
  year: number; paramsExact: boolean;
  social: { total: number; bySource: Record<string, number> };
  einkuenfte: { employment: number; business: number; capitalSeparate: number };
  werbungskosten: { actual: number; pauschale: number; used: number; items: { label: string; amount: number }[] };
  businessExpenses: number;
  verlustausgleich: number;           // diğer gelirden düşülen işletme zararı
  sonderausgaben: { vorsorge: number; studium: number; church: number; pauschale: number; total: number };
  verlustvortrag: number;             // Zweitstudium / kalan zarar → beyan uyarısı
  zvE: number; splitting: boolean;
  est: number; soli: number; kirchensteuer: number;
  gewerbe: { gewSt: number; anrechnung: number };
  abgeltung: { tax: number; soli: number; church: number };
  totalTax: number;                   // est − anrechnung + soli + KiSt + abgeltung (GewSt ayrı gösterilir)
  withheld: { lohnsteuer: number; estimated: boolean };
  refund: number;                     // >0 iade, <0 ödeme
  marginalRate: number;
  notes: string[];                    // "tahmindir", PKV basitleştirmesi, Vorauszahlung uyarısı vb.
}
export function computeTax(input: TaxInput): TaxResult
```

Akış (spec §6): sosyal → employment Einkünfte (brüt − max(Pauschale, gerçek WK)) → business kâr (gelir − giderler; Kleinunternehmer bilgisi notta) → negatifse Verlustausgleich → Sonderausgaben (vorsorge = rv + kv×0.96 + pv basit; Erststudium min(masraf, 6000) ama zvE'yi 0 altına itemez, artanı kaybolur → notta "devredilmez") → married ise eşin brütü de Einkünfte'ye, Splitting → Kinderfreibetrag Günstigerprüfung (ESt farkı > yıllık Kindergeld ise uygula) → ESt, Soli, KiSt → GewSt & `min(anrechnung, est)` → UG dividend ayrı Abgeltung (Sparer-Pauschbetrag, married ×2) → withheld: girilmişse topla; yoksa her employment kaynağı için `incomeTax(brüt − sosyal − 1230 − 36 − vorsorge)` Steuerklasse I tahmini ve `estimated: true`.

- [ ] Senaryo testleri (önce yaz, beklenenleri adım adım elle hesaplayıp yorumla):
  1. Bekar, NW, kilise yok, 50.000 € brüt, gider yok, withheld = motorun kendi tahmini → `refund` ≈ 0 (±50 €).
  2. Aynı + `business` gelir 0, AI aboneliği 40 €/ay (business %100) → `verlustausgleich === 480`, `refund > 0` ve ≈ 480 × marjinal oran (±5 €).
  3. Öğrenci (erststudium), Werkstudent 15.000 €, studium masrafı 1.500 € → zvE < GFB, est 0, not "Erststudium masrafı bu yıl etkisiz, devredilmez".
  4. Zweitstudium: (a) gelir yokken 1.500 € masraf → `verlustvortrag === 1500`; (b) maaşla birlikte Werbungskosten olarak düşer.
  5. Evli, eş 0 gelir, 60.000 € → splitting true, est < bekar durum.
  6. Gewerbe kâr 60.000 + maaş 50.000, Hebesatz 400 → gewSt 4968, anrechnung ≤ est.
- [ ] commit `feat(domain): yıllık vergi motoru`.

### Görev 9: Öneriler + nakit akışı + Klarna mutabakatı

**Dosyalar:** `src/domain/advice.ts`, `src/domain/cashflow.ts`, testler

**Üretir:**
- `advise(input, result): Advice[]` — `{ id, severity: 'info'|'tip'|'warn', titleTr, bodyTr, impactCents? }`. Kurallar:
  - Her `private` atanmış ama kategorisi `software_ai|hardware|phone_internet|education_literature` olan gider için: atamayı değiştirip `computeTax` tekrar çalıştır, fark > 0 ise "Bunu iş gideri yaparsan ~X € geri" (impact = refund farkı).
  - Gerçek WK < Pauschale ise: "Werbungskosten Pauschbetrag'ın altında, ek X € gider etkisiz".
  - Kleinunternehmer: önceki yıl > 25.000 veya beklenen > 100.000 → warn.
  - Business kâr > 0 → "Vorauszahlung gelebilir, aylık ~X € kenara ayır" (ek ESt+GewSt / 12).
  - Erststudium masrafı etkisizse info.
- `monthlyCashflow(input, result, year, month): { netIncome, fixed, variable, klarna: { settlements, itemized, unexplained }, remaining }` — netIncome = Σ(brüt yıllık − sosyal − vergi payı)/12; fixed = recurring aylık eşdeğeri; variable = ay içindeki transaction'lar (`isKlarnaSettlement` hariç) + `unexplained` (settlements − itemized, >0 ise).
- [ ] Testler: Klarna: 3 kalem (5+15+25 €) + Sparkasse settlement 100 € → itemized 45, unexplained 55, variable 100 (çift sayım yok). Settlement 40, kalem 45 → unexplained 0.
- [ ] commit.

### Görev 10: Sparkasse CSV içe aktarma

**Dosyalar:** `src/domain/csv/sparkasse.ts`, `__tests__/domain/sparkasse.test.ts`, `__tests__/fixtures/sparkasse-camt.csv`

Sparkasse "CSV-CAMT V2" formatı: `;` ayraçlı, başlıklar arasında `Buchungstag`, `Verwendungszweck`, `Beguenstigter/Zahlungspflichtiger`, `Betrag` (virgüllü ondalık, `-12,50`), tarih `DD.MM.YY`. Kodlama çoğunlukla ISO-8859-1 → `expo-file-system` ile base64 oku, latin1 çöz.

**Üretir:** `parseSparkasseCsv(text): { rows: Transaction[]; unknownHeaders: boolean }`
- Yalnız negatif tutarlar (giderler) alınır; `amountCents` pozitif saklanır.
- Karşı taraf/açıklama `/klarna/i` → `isKlarnaSettlement = true`, kategori `other`.
- `importHash = date|amount|counterparty|purpose` (aynı satır tekrar eklenmez; repo katmanında UNIQUE).
- Basit kategori tahmini: anahtar kelime tablosu (`miete`→rent, `telekom|vodafone|o2`→phone_internet, `rewe|edeka|aldi|lidl`→groceries …).
- Başlık bulunamazsa `unknownHeaders: true` (UI sütun eşleme açar).
- [ ] Fixture'a 5 satır yaz (1 Klarna, 1 gelir, 3 gider), testler: 4 satır döner, Klarna işaretli, hash'ler benzersiz, `-1.234,56` → 123456.
- [ ] commit.

### Görev 11: Veritabanı katmanı

**Dosyalar:** `src/db/schema.ts`, `src/db/client.ts`, `src/db/repos.ts`

- [ ] `expo-sqlite` (`openDatabaseSync('finans.db')`), `PRAGMA user_version` ile migration. Tablolar: `profile(id=1, json)`, `income_source`, `recurring_expense`, `tx` (`import_hash UNIQUE`). Karmaşık alanlar (business, spouse) JSON kolon.
- [ ] Repos: `getProfile/saveProfile`, `listIncomes/upsertIncome/deleteIncome`, `listRecurring/upsertRecurring/deleteRecurring`, `listTransactions(year, month?)/insertTransactions(rows) → {inserted, skipped}`/`updateTransaction`/`deleteTransaction`. ID: `crypto.randomUUID()` (expo-crypto gerekiyorsa ekle).
- [ ] `src/state/useTaxInput.ts`: zustand store; DB'den yükler, `computeTax` sonucunu memoize eder; her değişiklikte yeniden hesaplar.
- [ ] Domain'e dokunmayan bu katman için manuel doğrulama: uygulamayı Expo Go'da aç, kayıt ekle, uygulamayı kapatıp aç, kayıt duruyor mu.
- [ ] commit.

### Görev 12: Sihirbaz (onboarding)

**Dosyalar:** `app/_layout.tsx`, `app/onboarding/index.tsx`, `src/ui/*`

`frontend-design` skillini oku. Sade, koyu/açık tema uyumlu, büyük dokunma alanları.
- [ ] Profil yoksa `/onboarding`'e yönlendir.
- [ ] 6 adım (spec §8): (1) vergi yılı + Bundesland seçici; (2) medeni durum, eş çalışıyor mu, eş brüt yıllık, eş kilise, çocuk doğum yılları; (3) öğrenci mi, Erststudium/Zweitstudium açıklamalı seçim; (4) gelir kaynakları ekle (tür seçimine göre alanlar: maaş → aylık brüt + bordrodan kesilen Lohnsteuer (opsiyonel); Einzelunternehmen → Gewerbe/Freiberuf, beklenen yıllık gelir, Hebesatz (varsayılan 400), önceki yıl ciro; UG → maaş/kâr payı); (5) GKV/PKV + Zusatzbeitrag (varsayılan 2,9), kilise, doğum yılı, homeoffice günü, işe km ve gün; (6) özet + "Kaydet".
- [ ] Her alanın yanında (i) butonu: kısa Türkçe açıklama (ör. Zweitstudium neden önemli).
- [ ] commit.

### Görev 13: Gelirler ve Giderler ekranları

**Dosyalar:** `app/(tabs)/_layout.tsx`, `income.tsx`, `expenses.tsx`, `src/ui/ExpenseForm.tsx`, `src/ui/QuickAdd.tsx`

- [ ] Gelirler: liste (etiket, tür, aylık brüt, tahmini net) + ekle/düzenle/sil (sihirbaz 4. adım formu yeniden kullanılır).
- [ ] Giderler sekmesi iki alt sekme:
  - **Sabit**: liste + form (etiket, tutar, aralık, başlangıç/bitiş, kategori, atama, iş payı %, ödeme yolu). Kategori seçilince `DEDUCTION_RULES` varsayılan atama/payı doldurur ve altta `hintTr` + `advise` etkisi ("~X €/yıl geri") anlık gösterilir.
  - **Harcamalar**: ay seçici, liste; **Hızlı ekle** alt sayfası: tutar (sayısal klavye otomatik açık), kategori çipleri, kaynak varsayılan "Klarna", tarih bugün → tek dokunuşla kaydet. Amaç: 3 saniyede bir Klarna harcaması.
  - **CSV içe aktar** butonu: `expo-document-picker` → `parseSparkasseCsv` → önizleme (Klarna ödemeleri işaretli) → "x eklendi, y atlandı".
  - Sparkasse satırı mevcut sabit giderle eşleşirse (etiket benzerliği + tutar ±%5) otomatik `category` ata ve listede "sabit gider" rozeti göster; nakit akışında çift sayma (cashflow'da recurring ile eşleşen tx variable'a eklenmez — Görev 9'a `matchedRecurringId` alanı ekle, testini yaz).
- [ ] commit.

### Görev 14: Panel ve Vergi ekranları

**Dosyalar:** `app/(tabs)/index.tsx`, `tax.tsx`, `settings.tsx`

`dataviz` yaklaşımı: az renk, okunur kartlar.
- [ ] Panel: "Bu ay kalan" büyük rakam; gelir/sabit/değişken yatay çubuk; "Yıl sonu tahmini: +X € iade" kartı (tıklayınca Vergi'ye); Klarna mutabakatı kartı (detaylandırılmamış tutar > 0 ise "Klarna kalemlerini ekle" butonu); ilk 3 öneri.
- [ ] Vergi: `TaxResult` adım adım kırılım (Einkünfte → WK → Verlustausgleich → Sonderausgaben → zvE → ESt → Soli → KiSt → §35 → Abgeltung → kesilen → iade/ödeme), her satırda (i) açıklama; tüm öneriler; altta "Tahmindir, Steuerberater yerine geçmez." `paramsExact=false` ise uyarı bandı.
- [ ] Ayarlar: profili düzenle (sihirbazı düzenleme modunda aç), vergi yılı değiştir, "Tüm verileri sil" (onaylı).
- [ ] commit.

### Görev 15: Android APK (GitHub Actions)

**Dosya:** `.github/workflows/android-apk.yml`

- [ ] `app.json`: `android.package = "com.ironkemal.finanstakip"`, ad "Finans Takip". `versionCode` CI'da `github.run_number` ile yazılır (prebuild sonrası `build.gradle`'a veya `app.config.ts` ile env'den).
- [ ] İş akışı (push'ta `claude/**` ve `main`, ayrıca `workflow_dispatch`): Node LTS → `npm ci` → `npm test` → JDK 17 → `npx expo prebuild --platform android --no-install` → keystore: `secrets.ANDROID_KEYSTORE_BASE64` varsa onu, yoksa `actions/cache` ile saklanan, ilk çalışmada `keytool` ile üretilen anahtar → `./gradlew assembleRelease` → `apksigner sign --min-sdk-version 21` (v1+v2+v3; ortak Android Debug anahtarı KULLANMA — kullanıcının Xiaomi/HyperOS telefonu reddediyor) → `apksigner verify` → `softprops/action-gh-release` ile prerelease (`tag: apk-<run_number>`), APK ekli.
- [ ] Kalıcı anahtar: ilk derlemede önbellek anahtarı üretildiyse, kullanıcıya bunu `ANDROID_KEYSTORE_BASE64` (+ `ANDROID_KEYSTORE_PASSWORD`) secret'ı olarak eklemesini ve yedeğini saklamasını söyle — Play'e çıkışta aynı anahtar gerekir, değişirse eski kurulumlar güncellenemez.
- [ ] Push et, `gh api repos/ironkemal/finans-takip/actions/runs` ile derlemeyi takip et, bitince kullanıcıya Releases'teki doğrudan APK linkini ver.
- [ ] commit.

### Görev 16: Son doğrulama

- [ ] `npx tsc --noEmit`, `npm test` temiz.
- [ ] Senaryo: sihirbazı Kemal'in gerçek durumuna yakın doldur (öğrenci + tam zamanlı iş + zarar eden Einzelunternehmen + AI abonelikleri) → Vergi ekranında Verlustausgleich ve iade görünüyor mu.
- [ ] Koda gömülü kişisel veri yok mu kontrol et (`grep` ile maaş/eyalet sabitleri), UI metinleri `t()` üzerinden mi.
- [ ] `docs/privacy.md`: veriler yalnız cihazda, ağ çağrısı yok, silme = Ayarlar → Tüm verileri sil.
- [ ] `verification-before-completion` skilline göre kanıtla raporla; README'ye kısa kurulum/kullanım yaz.

---

### Görev 17 (v2 ek): Maaş ayı, zam/değişiklik, Planla v2, CSV'den düzenli ödemeler

- [x] `payLag` (maaş sonraki ay; bütçe yattığı ay, vergi çalışılan ay) + kısmi ay (takvim günü) — `src/domain/changes.ts`
- [x] Gelire/gidere tarihli değişiklik (`changes`), birikimli; net zam brüte çözülür — testler `__tests__/domain/changes.test.ts`
- [x] Planla: kimde → ekle/değiştir/kaldır, önizleme, "Gerçek yap" (`src/domain/scenario.ts`)
- [x] Sparkasse CSV: düzenli ödeme tespiti → sabit gider önerisi, eşlenen satırlar harcamada sayılmaz (`src/domain/csv/recurring.ts`)
- [x] Araştırma notları §10–11; tsc + jest temiz
- [ ] Gerçek cihazda gerçek Sparkasse CSV ile dene

## Faz 2 (ayrı plan yazılacak)
- Claude API (anahtar `expo-secure-store`'da): gider kategorisi/atama önerisi, Klarna ekran görüntüsünden işlem çıkarma, serbest soru ("Laptop alsam ne kadar düşer?"). Hesap yine motorda; AI yalnız sınıflandırır ve açıklar. Uygularken `claude-api` skillini oku.
- FinTS (Sparkasse otomatik): önce DK ürün kaydı gerekir; kullanıcı isterse başlat.
- JSON yedek dışa/içe aktarma.
