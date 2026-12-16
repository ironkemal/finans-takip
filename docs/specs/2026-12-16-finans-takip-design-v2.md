# Finans Takip — Tasarım v2 (onaylandı 2026-12-16, uygulandı)

v1'in yerine geçer. Dayanak: `2026-12-16-arastirma-notlari.md`.

## 1. Amaç (değişti)

Uygulamanın **ana işi aylık finans takibi**: "Bu ay ne kadar kazandım, sabit giderler ve
harcamalar çıkınca ne kadar biriktirebiliyorum / biriktirdim?" Vergi iadesi tahmini bir
**yan özellik**tir (ayrı sekme), ana ekranı yönetmez.

Sorular:
1. Bu ay elime net ne geçiyor (gerçek ya da tahmini)?
2. Sabit giderler + bu ayki ekstra harcamalar ne?
3. Ay sonu kalan = birikim; Sparquote.
4. Geçmiş aylar nasıldı (ay ay liste/grafik)?
5. **Ya şöyle olursa?** Yeni gelir (örn. eşin işi, serbest iş) veya yeni gider (kira artışı, araba) eklenince aylık tablo nasıl değişir?

## 2. Ana kavramlar

- **Ay (Month)**: `2026-12` gibi; her ayın kendi kayıtları var.
- **Gelir kalemi**: kişi (ben/eş), tür, aylık tutar. Maaşlarda kullanıcı **netini** girer
  (bordrodaki "Auszahlung"); bilmiyorsa brüt girer, net hesaplanır. Ay içinde gerçekleşen
  tutar farklıysa o ay için düzeltilir (prim, eksik maaş).
- **Sabit gider**: her ay (veya yılda/çeyrekte bir) tekrar eden; kira, öğrenci KV (~146 €),
  telefon, abonelikler, sigortalar. Yıllık olanlar aylık paya bölünür (kenara ayırma).
- **Değişken / ekstra harcama**: o aya ait tek seferlik kayıt (hızlı ekle). Klarna/Sparkasse
  CSV içe aktarma mevcut haliyle kalır (çift sayım koruması dahil).
- **Senaryo (Was-wäre-wenn)**: kaydedilmeyen geçici değişiklikler: "+ gelir", "+ gider",
  "gelir şu tarihte başlıyor/bitiyor". Ekranda mevcut vs senaryo yan yana; istenirse
  senaryo kalıcı plana dönüştürülür.

## 3. Ekranlar

1. **Bu Ay (ana ekran)**: büyük rakam "Bu ay kalan / birikim"; altında Gelir, Sabit, Ekstra
   satırları; kategori çubukları; "+ Harcama" butonu. Ay değiştirici (‹ Aralık 2026 ›).
2. **Aylar**: 12 aylık liste/çubuk grafik: gelir, gider, birikim, Sparquote; yıl toplamı.
3. **Planla (Was-wäre-wenn)**: senaryo ekle → gelecek 12 ayın birikim tahmini, mevcut vs yeni.
4. **Gelir & Giderler**: kalıcı kalemlerin yönetimi.
5. **Vergi** (yan özellik): yıl sonu iade/ödeme tahmini + indirim ipuçları.
6. **Ayarlar**: profil, içe aktarma, yedek.

## 4. Kurulum soruları (araştırmaya göre, duruma özel)

Kısa akış; her soru sadece gerekiyorsa çıkar. Vergi detayları "Vergi" sekmesine ilk girişte
istenir — bütçe için gerekmeyen hiçbir şey başta sorulmaz.

**Adım 1 — Sen:** Eyalet; doğum yılı; kilise vergisi (evet/hayır); öğrenci misin?
- Öğrenci → Erststudium mu? Sağlık sigortan: *öğrenci sigortası* / *aile sigortası* / *normal (işten)* / *özel*.
  - Öğrenci sigortası → "Aylık ne ödüyorsun?" varsayılan 146,29 € (yaşa ve Zusatzbeitrag'a göre hesaplanmış), düzeltilebilir. → otomatik **sabit gider** olur.

**Adım 2 — Gelirlerin** (her biri için tür seçilince yalnız o türün soruları):
- **Werkstudent**: aylık net (veya brüt), başlangıç tarihi, haftalık saat (>20 → uyarı).
  RV otomatik: brüt ≤ 2.000 € ise Übergangsbereich formülü, üstü %9,3. KV kesintisi **yok**.
  Ekranda: "Brüt X → RV −Y → Lohnsteuer −Z → net N" kırılımı.
- **Normal iş (sigortalı)**: net/brüt, başlangıç, Steuerklasse, KV Zusatzbeitrag (bilmiyorsa ortalama %2,9).
- **Minijob**: aylık tutar (≤ 603 €), RV muafiyeti var mı.
- **Serbest iş (Einzelunternehmen)**: aylık ortalama gelir & gider, Freiberuf/Gewerbe/bilmiyorum,
  Kleinunternehmer mi → "vergi için ayda X € kenara ayır" önerisi (bütçede ayrı satır).
- **UG'den maaş / kâr payı**: yalnız kişiye geçen tutar.

**Adım 3 — Aile:** Medeni durum.
- Evli → eş **ikinci kişi** olarak eklenir; onun için de Adım 2 (gelir kaynakları + **başlangıç
  tarihi**), Steuerklasse (bilmiyorsa IV), bu yıl ALG I / Elterngeld / Krankengeld aldı mı (tutar).
- Çocuklar → doğum yılları; Kindergeld 259 €/ay otomatik **gelir** olarak bütçeye girer.

**Adım 4 — Sabit giderler:** hazır liste (kira, Strom, Internet, Handy, Rundfunkbeitrag 18,36 €,
Versicherungen, abonelikler, Deutschlandticket…) dokun-tutar-gir; periyot (aylık/yıllık).

## 5. Hesaplama kuralları (yenilenen kısımlar)

- **Kişi bazlı sosyal sigorta** (gelir türü × sigorta tipine göre):
  - Werkstudent: yalnız RV; Übergangsbereich formülü (F 0,6619, BE = 1,4316392269·AE − 863,2784538296).
  - Midijob (normal iş 603,01–2.000): tüm kollar Übergangsbereich.
  - Öğrenci KV: maaştan kesinti değil, sabit gider; vergide Sonderausgabe.
- **Kısmi yıl**: Her gelir başlangıç/bitiş tarihine göre aylara dağıtılır (bütçe) ve
  yıl toplamı alınır (vergi). Yıl içi kesilen Lohnsteuer = aylık maaşın "12 ay sürecekmiş gibi"
  Steuerklasse'ye göre aylık vergisi × çalışılan ay. Yıllık vergi = gerçek yıl geliri üzerinden
  (evlilerde Splitting, iki kişinin toplamı). Fark = iade/ödeme. → Eşin yıl ortası başlaması
  doğal olarak iadeyi büyütür.
- **Progressionsvorbehalt**: Lohnersatzleistungen oranı yükseltir (§32b).
- **Steuerklassen**: I, II, III, IV, V, (IV+Faktor ilk sürümde IV gibi) aylık kesinti tahmini için.
- 2026 değerleri araştırma notlarındaki tablodan; Pendler 0,38 €/km 1. km'den.

## 6. Veri modeli değişiklikleri (özet)

- `Person { id, role: self|spouse, birthYear, church, student?, insurance{type, monthlyCents?, zusatzPct?}, taxClass? , benefits[] }`
- `IncomeSource.personId` (eş artık tek rakam değil).
- `MonthOverride { month, incomeId|expenseId, amountCents }` (o ay gerçekleşen farklı tutar).
- `Scenario { id, name, items[] }` (geçici gelir/gider, başlangıç-bitiş).
- RecurringExpense: periyot aylık/çeyreklik/yıllık + `startMonth/endMonth`.
- Migration v2 eski profili `self` + `spouse` kişilerine çevirir.

## 7. Uygulama sırası (öneri)

1. Domain: kişi modeli, Werkstudent/Midijob/öğrenci KV hesapları, kısmi yıl + Steuerklasse kesintisi, testler (araştırmadaki örneklerle).
2. Aylık bütçe motoru (`monthBudget(month)`), ay geçmişi, senaryo karşılaştırma + testler.
3. Yeni ekranlar: Bu Ay, Aylar, Planla; kurulum akışı v2.
4. Vergi sekmesini yeni motora bağlama; eski profilden migration.
5. APK.

## 8. Kullanıcı cevapları (2026-12-16)

- Partner Nisan'da tam zamanlı işe başladı; nikâh 8 Ocak 2027 → 2026 ayrı ayrı bekâr, 2027 ortak beyan.
  Genelleme: partner evli olmadan eklenebilir; nikâh/ayrılık/vefat tarihleri (bkz. araştırma notları §7).
- Maaş saatle değişiyor, kabaca sabit → saatlik ücret girişi + her ay gerçek net düzeltmesi.
- "Her duruma hazırlıklı ol": araştırma notları §8'deki senaryo tablosu.
