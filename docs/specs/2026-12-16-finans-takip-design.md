# Finans Takip — Tasarım (Spec)

Tarih: 2026-12-16 · Durum: taslak, kullanıcı onayı bekliyor

## 1. Amaç

Almanya'ya özel, telefonda çalışan bir kişisel finans ve vergi asistanı. İlk kullanıcı
Kemal; sonra eş dosta APK olarak verilebilir veya Google Play'e çıkabilir. Bu yüzden
**genel kullanıma uygun** yapılır: koda kişisel veri gömülmez, her şey sihirbazdan gelir. Şu üç soruya cevap verir:

1. **Ayda gerçekten ne kalıyor?** Net gelirler − sabit giderler − değişken harcamalar.
2. **Yıl sonunda ne kadar geri alırım?** Tahmini Einkommensteuer ile kesilmiş Lohnsteuer
   arasındaki fark; hangi giderin ne kadar etkilediği.
3. **Neyi düşebilirim, neden?** Her gider için kural tabanlı öneri ("Werbungskosten,
   ~%35 geri döner" gibi).

Uygulama **tahmin ve yön gösterme aracıdır**, Steuerberater değildir. Her ekranda kısa
bir uyarı ve hesap kırılımı gösterilir.

## 2. Kapsam

### Faz 1 (MVP) — bu planın konusu
- Profil sihirbazı (eyalet, medeni durum, eş geliri, çocuk, kilise, öğrencilik, işe başlama).
- Gelir kaynakları: Arbeitnehmer maaşı (tam/yarı zamanlı, Werkstudent, Minijob),
  Einzelunternehmen (Gewerbe veya Freiberuf), UG'den şahsa gelen para
  (Geschäftsführergehalt = maaş gibi; Gewinnausschüttung = Kapitalertrag).
- Sabit giderler ve abonelikler (aylık/yıllık, başlangıç–bitiş tarihi), her biri için
  **atama**: özel / Arbeitnehmer işi / Einzelunternehmen + iş payı yüzdesi.
- Değişken harcamalar: hızlı giriş (Klarna'nın küçük harcamaları), Sparkasse CSV içe aktarma.
- **Klarna mutabakatı** (bkz. §5).
- Vergi motoru: 2025 ve 2026 parametreleri, EStG tarifesi, Splitting, Soli, KiSt,
  Sozialabgaben, Gewerbesteuer + §35 mahsubu, Abgeltungsteuer, Verlustausgleich,
  Studium kuralları.
- Gösterge paneli: aylık nakit akışı, yıllık vergi tahmini, iade tahmini, öneriler.
- Android APK: GitHub Actions ile derlenir, Releases sayfasına konur.

### Başkalarının kullanımına hazırlık (Faz 1'de uyulacak kurallar)
- Kişisel değer (eyalet, maaş, Hebesatz vb.) kodda yok; hepsi profil/sihirbazdan.
- UI metinleri tek yerde (`src/i18n/tr.ts`, `t('anahtar')`); ileride `de`/`en` eklenebilir.
- İmza anahtarı kalıcı olmalı: Play'e çıkınca aynı anahtar şart. Keystore GitHub secret'ta
  tutulur ve kullanıcıya yedeği verilir (yalnız CI önbelleği yetmez, silinebilir).
- Her derlemede `versionCode` artar (CI run numarası).
- Veri cihazda kaldığı için gizlilik politikası basit; Play öncesi `docs/privacy.md` yazılır.
- Uygulama içinde "Tahmindir, vergi danışmanlığı değildir" uyarısı ve ilk açılışta onay.

### Faz 3 (Play Store, istenirse)
- AAB derlemesi, Play Console hesabı (tek seferlik 25 $), mağaza metinleri/ekran görüntüleri,
  gizlilik politikası linki, Data safety formu.
- Yapay zeka başkalarına açılacaksa: herkesin kendi API anahtarını girmesi kullanıcı dostu
  değil → küçük bir sunucu/proxy veya özelliği kapalı tutma kararı o zaman verilir.

### Faz 2 (sonra)
- Claude API: gider sınıflandırma, "neden düşülür" açıklaması, Klarna ekran görüntüsünden
  harcama okuma (görsel → işlem listesi).
- Sparkasse otomatik bağlantı (FinTS). **Faz 1'de yok**, çünkü FinTS istemcisi için
  Deutsche Kreditwirtschaft'a ürün kaydı (Produktregistrierung) gerekiyor, bu haftalar
  sürebilir; üstüne pushTAN/SCA akışı var. "Tık diye bağla" seviyesinde değil.
  Onun yerine Sparkasse online banking'den CSV (CSV-CAMT) dışa aktarılıp uygulamaya
  paylaşılır.
- Yedekleme/dışa aktarma (JSON dosyası).

### Kapsam dışı
- UG'nin kendi muhasebesi, Körperschaftsteuer.
- Umsatzsteuer beyanı (yalnız Kleinunternehmer sınırı uyarısı var).
- Cihazlar arası senkron, hesap/giriş sistemi.

## 3. Teknik mimari

- **Expo (React Native) + TypeScript**, expo-router ile sekmeli gezinti.
- **Veri cihazda**: `expo-sqlite`. Sunucu yok. Yedek için JSON dışa aktarma (Faz 2).
- **Vergi motoru** `src/domain/` altında, React'tan bağımsız saf TypeScript; Jest ile
  test edilir. UI yalnız motoru çağırır, kendi hesap yapmaz.
- Yıl bazlı parametreler `src/domain/params/<yıl>.ts`. Yeni yıl = yeni dosya.
- Para birimi: tüm tutarlar **cent cinsinden integer** saklanır; tarife hesabı euro ile,
  sonuç aşağı yuvarlanır (EStG gibi).
- UI dili Türkçe; vergi terimleri Almanca kalır (Werbungskosten, Sonderausgaben…).
- APK: GitHub Actions → `expo prebuild` → `gradlew assembleRelease` → kendi imza anahtarı
  (CI önbelleğinde saklanan keystore, Android Debug anahtarı değil) → GitHub Release.
  Expo/EAS hesabı kullanılmaz.

## 4. Veri modeli

```
profile        (tek satır) taxYear, state(Bundesland), maritalStatus(single|married),
               churchMember, spouse{churchMember, employed, grossYearlyCents,
               withheldLohnsteuerCents}, children[{birthYear}], healthInsurance(gkv|pkv),
               zusatzbeitragPct, student{enrolled, kind(erststudium|zweitstudium|none),
               since}, employmentStart(date)

income_source  id, kind(employment|minijob|werkstudent|business|ug_salary|ug_dividend),
               label, grossMonthlyCents | grossYearlyCents, startDate, endDate,
               withheldLohnsteuerYTDCents (opsiyonel, maaş bordrosundan),
               business{type(gewerbe|freiberuf), expectedRevenueYearlyCents,
               hebesatzPct, kleinunternehmer}

recurring_expense id, label, amountCents, interval(monthly|yearly|quarterly),
               startDate, endDate, category, assignment(private|employment|business),
               businessSharePct(0–100), paidVia(sparkasse|klarna|other)

transaction    id, date, amountCents, label, category, source(manual|sparkasse_csv|klarna),
               assignment, businessSharePct, isKlarnaSettlement(bool),
               importHash (tekrar içe aktarmayı engeller)
```

## 5. Klarna ↔ Sparkasse mutabakatı

Gerçek durum: küçük harcamalar (3–25 €) Klarna'da kalemli görünür; Klarna ayda/periyotta
toplamı tek seferde Sparkasse'den çeker. Sparkasse yalnız toplamı görür.

Kural:
- Sparkasse CSV'sinde karşı tarafı/açıklaması `klarna` içeren borç kayıtları
  `isKlarnaSettlement = true` işaretlenir ve **harcama toplamlarına girmez** (çift sayım olmaz).
- Kalemli harcamalar `source = klarna` olarak girilir (hızlı giriş; Faz 2'de ekran görüntüsünden).
- Gösterge panelinde "Klarna mutabakatı" kartı: dönem içindeki Sparkasse→Klarna ödemeleri
  toplamı vs. girilmiş Klarna kalemleri toplamı. Fark varsa "x € detaylandırılmamış Klarna
  harcaması" olarak gösterilir ve nakit akışında "Diğer (Klarna)" kategorisine düşer.
- Sabit giderler (kira, telefon, sigorta…) zaten Sparkasse'den çekilir; CSV'deki eşleşen
  kayıtlar `recurring_expense` ile eşleştirilip yeniden sayılmaz (etiket + tutar ±%5).

## 6. Vergi motoru

Girdi: profil + gelir kaynakları + giderler (yıl). Çıktı: `TaxResult` (kırılımlı).

1. **Sozialabgaben** (Arbeitnehmer payı): KV (genel %14,6/2 + Zusatzbeitrag/2), PV
   (%3,6/2 + 23 yaş üstü çocuksuz %0,6; Sachsen farkı yok sayılır, not düşülür), RV %18,6/2,
   AV %2,6/2; BBG'ler parametrede. Werkstudent: yalnız RV. Minijob: 0 (RV-Befreiung varsayılır).
2. **Einkünfte aus nichtselbständiger Arbeit** = brüt − max(Werbungskosten-Pauschbetrag,
   gerçek Werbungskosten). Gerçek Werbungskosten = `employment` atanmış giderlerin iş payı
   + Homeoffice-Pauschale (gün × 6 €, max 1.260 €) + Fahrtkosten (km × gün × 0,38 €).
3. **Gewerbe/Freiberuf kârı** = beklenen gelir − `business` atanmış giderlerin iş payı.
   Negatif olabilir → **Verlustausgleich**: aynı yıl diğer gelirlerden düşülür
   (vorweggenommene Betriebsausgaben; Gewinnerzielungsabsicht varsayımı ekranda belirtilir).
4. **UG**: `ug_salary` maaş gibi işlenir (GF genelde sosyal sigortasız — kullanıcı seçer);
   `ug_dividend` Abgeltungsteuer %25 + Soli (+KiSt), Sparer-Pauschbetrag 1.000/2.000 € sonrası,
   ayrı hesaplanır.
5. **Sonderausgaben**: Vorsorgeaufwendungen (Arbeitnehmer RV payı + KV/PV temel payı,
   basitleştirilmiş), Kirchensteuer ödemesi, Erststudium masrafları (max 6.000 €, devredilmez),
   Sonderausgaben-Pauschbetrag 36/72 €.
6. **Zweitstudium** masrafları Werbungskosten'tır; zarar oluşursa `Verlustvortrag` olarak
   raporlanır (beyan edilmeli uyarısı).
7. **zvE** = Gesamtbetrag der Einkünfte − Sonderausgaben − (Kinderfreibetrag, Günstigerprüfung
   ile Kindergeld'den iyiyse).
8. **ESt** = Tarif(zvE) veya Splitting 2×Tarif(zvE/2). **Soli** Freigrenze + Milderungszone.
   **KiSt** %8 (BY, BW) / %9 (diğerleri).
9. **Gewerbesteuer** (yalnız Gewerbe): (kâr − 24.500 €, 100'e aşağı yuvarlı) × %3,5 × Hebesatz;
   ESt'den §35 mahsubu: min(4,0 × Messbetrag, ödenen GewSt).
10. **İade/Ödeme** = kesilmiş Lohnsteuer + Soli + KiSt (bordrodan; girilmemişse motor
    Steuerklasse I/IV varsayımıyla tahmin eder) − hesaplanan toplam vergi.
    Pozitif → iade; negatif → ödeme. Einzelunternehmen varsa "Vorauszahlung gelebilir" uyarısı.

Aylık net: (yıllık brüt − Sozialabgaben − yıllık vergi payı) / 12, kaynak bazlı gösterilir.

## 7. Öneri (asistan) kuralları — Faz 1, kural tabanlı

Gider kategorisi → işlem tablosu (`src/domain/deductions.ts`):

| Kategori | Varsayılan atama | Vergi işlemi | Not |
|---|---|---|---|
| Yazılım/AI aboneliği | business | Betriebsausgabe %100 | Gelir yokken bile zarar olarak düşer |
| Telefon/İnternet | employment | Werbungskosten %20, max 20 €/ay | İş payı belgeyle artırılabilir |
| Laptop/donanım | business/employment | ≤ 1.000 € tek yılda (Nutzungsdauer 1 yıl) | |
| Fachliteratur/Kurs | employment | Werbungskosten | |
| Studium (Erststudium) | private | Sonderausgaben max 6.000 € | Gelir yoksa boşa gider |
| Studium (Zweitstudium) | employment | Werbungskosten + Verlustvortrag | |
| Kira/elektrik/market | private | yok | |
| Haftpflicht/BU sigorta | private | Sonstige Vorsorge (çoğu zaman limit dolu) | |
| Handwerker/Reinigung | private | §35a %20 indirim | yalnız işçilik |
| Bağış | private | Sonderausgaben | |

Öneri motoru şunları üretir: "Bu gideri Einzelunternehmen'e atarsan ~X € vergi etkisi",
"Werbungskosten toplamın Pauschbetrag'ın altında, ek giderler etkisiz", "Kleinunternehmer
sınırına (25.000 € önceki yıl / 100.000 € cari yıl) yaklaşıyorsun" gibi. Vergi etkisi =
marjinal vergi oranı × düşülebilir tutar (motorla iki kez hesaplanarak bulunur, tahmin değil).

## 8. Ekranlar

1. **Sihirbaz** (ilk açılış): 6 adım — Yıl & eyalet · Aile · Öğrencilik · Gelirler · Sağlık
   sigortası & kilise · Özet.
2. **Panel**: Bu ay kalan, aylık gelir/sabit/değişken çubukları, yıllık iade tahmini kartı,
   Klarna mutabakatı kartı, en yüksek 3 öneri.
3. **Gelirler**: liste + ekle/düzenle.
4. **Giderler**: Sabit / Harcamalar sekmeleri; hızlı ekle (+) butonu; CSV içe aktar.
5. **Vergi**: kırılım (Einkünfte → zvE → ESt → Soli → KiSt → GewSt → iade), öneriler listesi.
6. **Ayarlar**: profil düzenle, vergi yılı, (Faz 2) Claude API anahtarı, dışa aktar.

## 9. Hata ve sınır durumları

- Eksik profil → panel sihirbaza yönlendirir.
- Desteklenmeyen yıl → en yakın parametre yılı kullanılır ve uyarı gösterilir.
- CSV başlıkları tanınmazsa sütun eşleme ekranı açılır; aynı satır iki kez içe aktarılmaz.
- Tüm vergi çıktılarında "tahmindir" notu.

## 10. Test

- Domain: Jest birim testleri, BMF tarifesinden elle hesaplanmış değerler
  (ör. 2026: zvE 20.000 € → 1.570 €; 50.000 € → 10.548 €; Splitting 80.000 € → 14.418 €).
- Senaryo testleri: "öğrenci + Werkstudent + zarar eden Einzelunternehmen" → iade > 0.
- UI: ana akışlar için hafif render testleri; APK CI'da derlenir.

## 11. Açık sorular (varsayılanlarla)

- Eyalet, kilise üyeliği, eşin durumu, Studium türü → sihirbazda sorulur (varsayılan yok).
  Kemal: Erststudium (2026-12-16'da teyit edildi) — senaryo testi 3 bu durumu kapsar.
- Einzelunternehmen yazılım satışı: Gewerbe varsayılır (Freiberuf seçilebilir).
- UG'den gelir: hem maaş hem kâr payı desteklenir.
