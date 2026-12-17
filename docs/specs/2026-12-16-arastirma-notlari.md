# Araştırma notları (2026) — hangi durumda ne sorulmalı, nasıl hesaplanmalı

Bu notlar spec v2'nin dayanağıdır. Her madde: kural → uygulamaya etkisi → kaynak.
Kaynakların çoğu kasa/DRV/BMF sayfaları; ratgeber kaynakları "doğrulanacak" diye işaretli.

## 1. Werkstudent

- **Rentenversicherung:** Werkstudent yalnız RV'ye tabidir; işçi payı %9,3 (toplam %18,6'nın yarısı).
  Brüt 603,01–2.000 €/ay arasındaysa **Übergangsbereich** (Midijob) formülü geçerli, işçi payı daha düşük:
  - BE (işçi payı tabanı) = 1,4316392269 × AE − 863,2784538296 (2026, F = 0,6619)
  - İşçi RV = BE × %9,3. Örnek: 750 € brüt → BE 210,45 → 19,57 €.
  - 2.000 € üstü: brüt × %9,3. 603 € ve altı: Minijob (RV muafiyet seçeneği).
  - **Uygulamaya etkisi:** RV'yi kullanıcı girmez; brütten otomatik hesaplanır ve "işverenin kestiği RV ≈ X €" diye gösterilir.
  - Kaynak: [DRV Übergangsbereich](https://www.deutsche-rentenversicherung.de/DRV/DE/Experten/Arbeitgeber-und-Steuerberater/Gleitzone-Uebergangsbereich/uebergangsbereich_gleitzone.html), [mobil-krankenkasse Midijob örneği](https://mobil-krankenkasse.de/arbeitgeber/rund-um-die-sozialversicherung/beitraege/uebergangsbereich-midijobs.html), [AOK Werkstudent](https://www.aok.de/fk/rps/sozialversicherung/studenten-und-praktikanten/beschaeftigung-von-werkstudenten/)
- **Krankenversicherung:** Werkstudent işi KV/PV/AV'den muaf. Öğrenci kendisi **studentische Krankenversicherung** öder;
  gelire bağlı değil, sabit:
  - KV taban 87,38 € (BAföG ihtiyaç tutarına bağlı, kasadan bağımsız) + kasanın Zusatzbeitrag'ı (TK %2,69 = 23,00 €)
  - PV 30,78 € (<23 yaş veya çocuklu) / 35,91 € (≥23, çocuksuz)
  - TK toplam 2026: **141,16 € / 146,29 €**; hkk 140,30 / 145,43.
  - Aile sigortası (Familienversicherung) 25 yaşa kadar ve gelir ≤ 565 €/ay ise ücretsiz.
  - **Uygulamaya etkisi:** "KV tipi: öğrenci sigortası" seçeneği; aylık sabit tutar (varsayılan Zusatzbeitrag'dan hesaplanır, kullanıcı € olarak düzeltebilir). Yüzde gösterilmez. Bu tutar **sabit gider** olarak bütçeye girer (maaştan kesilmez!) ve vergide Vorsorgeaufwand (Sonderausgabe) olarak düşülür.
  - Kaynak: [TK Studierende Beiträge](https://www.tk.de/vertriebspartner/faq/beitragsuebersicht/studenten-und-fachschueler/was-muessen-studierende-beachten-2065514), [AOK Kostenüberblick](https://www.aok.de/pp/rechengroessen/kostenueberblick-studentischen-krankenversicherung/), [hkk 2026](https://assets.hkk.de/fileadmin/dateien/allgemeines_uebergeordnet/broschueren-infoblaetter/vertriebspartner/260113_hkk_faltblatt_gut_im_studium_2026.pdf)
- **20 saat kuralı:** Dönem içinde ≤ 20 saat/hafta (tatilde sınırsız). Aşılırsa Werkstudent statüsü (ve öğrenci KV) riskte → uyarı.
  Kaynak: [TK Geld verdienen im Studium](https://www.tk.de/techniker/versicherung/gut-versichert-in-jeder-lebenslage/versichert-als-studierende/geld-verdienen-im-studium-2004992)
- **Lohnsteuer:** Normal Steuerklasse ile kesilir; yıllık gelir Grundfreibetrag civarındaysa yıl sonunda çoğu geri gelir.

## 2. Evli + eşin yıl içinde işe başlaması

- Aylık Lohnsteuer, o ayın maaşı **12 ay sürecekmiş gibi** hesaplanır. Yılın bir kısmında çalışan kişiden fazla kesilir; fark beyanname ile geri alınır (işveren Jahresausgleich yapamaz).
  Kaynak: [t-online Lohnsteuer Berechnung](https://www.t-online.de/finanzen/ratgeber/steuern-recht/einkommenssteuer/id_48751366/lohnsteuer-wie-wird-sie-berechnet-formel.html), [Haufe Lohnsteuererstattung](https://www.haufe.de/id/beitrag/lohnsteuererstattung-HI630634.html)
- Zusammenveranlagung'da yıllık vergi **Splittingtarif** ile, iki eşin tüm yıl gelirleri toplanarak hesaplanır; Steuerklassen (III/V, IV/IV, Faktor) yalnız yıl içi kesintiyi etkiler.
  Kaynak: [BMF LStH 2026 §26](https://esth.bundesfinanzministerium.de/lsth/2026/A-Einkommensteuergesetz/III-Veranlagung-25-30/Paragraf-26/paragraf-26.html), [Finanzamt BW Steuerklassenwahl](https://finanzamt-bw.fv-bwl.de/%2CLde/Service/FAQ/Elektronische%2BLohnsteuerkarte/Welche%2BFolgen%2Bhat%2Beine%2Bbestimmte%2BSteuerklassenwahl_)
- Eş işe başlamadan önce **Arbeitslosengeld / Elterngeld / Krankengeld** aldıysa: vergisiz ama **Progressionsvorbehalt** (oranı artırır) → iadeyi azaltır, hatta ödeme çıkarabilir. Bürgergeld hariç. > 410 € ise beyanname zorunlu.
  Kaynak: [finanztip Progressionsvorbehalt](https://www.finanztip.de/steuererklaerung/progressionsvorbehalt), [buhl Lohnersatzleistungen](https://www.buhl.de/steuer/ratgeber/lohnersatzleistungen/)
- **Uygulamaya etkisi:** Eş için sorulacaklar:
  1. Çalışıyor mu? → **ne zaman başladı** (tarih), (bitiş varsa) ne zaman bitti
  2. Aylık maaş (net ya da brüt; bilmezse net → brüt çözülür)
  3. Steuerklasse (I/IV/III/V/IV+Faktor) — yıl içi kesinti hesabı için; bilmiyorsa IV varsayılır
  4. Bu yıl Lohnersatzleistung aldı mı (ALG I, Elterngeld, Krankengeld)? → tutar
  5. Öğrenci mi / Minijob mu? (sosyal sigorta mantığı kişiye göre)
  → Eş artık "tek bir yıllık brüt rakam" değil, kendi gelir kaynakları olan **ikinci kişi**dir (aynı gelir motoru).

## 3. 2026 parametreleri (birden çok kaynakta tutarlı)

| Değer | 2026 | Kaynak |
|---|---|---|
| Grundfreibetrag | 12.348 / 24.696 € | [papierkram Zahlen 2026](https://www.papierkram.de/wissen/nachschlagen/zahlen-und-werte/2026/), [ISAR](https://www.isar-ev.com/informationen/steueraenderungen-2026.html) |
| Soli Freigrenze (ESt) | 20.350 / 40.700 € | aynı |
| BBG RV/AV | 8.450 €/ay | aynı |
| BBG KV/PV | 5.812,50 €/ay | aynı |
| Minijob sınırı | 603 €/ay (Mindestlohn 13,90) | aynı |
| Übergangsbereich | 603,01–2.000 €, F = 0,6619 | DRV |
| Kindergeld | 259 €/ay/çocuk | papierkram |
| Kinderfreibetrag | 3.414 € (ebeveyn başı), BEA ile toplam 9.756 €/çocuk | papierkram |
| Arbeitnehmer-Pauschbetrag | 1.230 € | [ADAC](https://www.adac.de/rund-ums-fahrzeug/auto-kaufen-verkaufen/autokosten/pendlerpauschale/) |
| Pendlerpauschale | 0,38 €/km **1. km'den** (2026) | ADAC, [steuerzahler.de](https://steuerzahler.de/fileadmin/user_upload/LV_Baden-W%C3%BCrttemberg/BdSt_AN_News_fuer_Arbeitnehmer_Maerz_2026_Pendlerpauschale.pdf) |
| Homeoffice | 6 €/gün, max 210 gün = 1.260 €; aynı gün Pendler yok | ADAC |
| Studentische KV | 87,38 + Zusatz; PV 30,78/35,91 | TK, AOK |
| Familienversicherung gelir sınırı | 565 €/ay | TK |
| Kleinunternehmer | önceki yıl ≤ 25.000, bu yıl ≤ 100.000 € | [Lexware](https://www.lexware.de/wissen/buchhaltung-finanzen/kleinunternehmerregelung/) |

## 4. Erststudium

- Erststudium (önceden meslek eğitimi yok) masrafları **Sonderausgabe**, max 6.000 €/yıl, sadece o yıl, Verlustvortrag yok; vergiye tabi gelir yoksa etkisiz.
  Kaynak: [VLH Werkstudent](https://www.vlh.de/steuererklaerung/fuer-werkstudenten.html), [Taxfix Erststudium](https://taxfix.de/ratgeber/steuern-sparen/erststudium-absetzen/), [BdSt Steuern und Studium](https://www.steuerzahler.de/fileadmin/user_upload/Info-Service/2024/Nr._12_Steuern_und_Studium.pdf)
- Werkstudent beyanname zorunlu değil ama 4 yıl geriye gönüllü verilebilir (Antragsveranlagung).

## 5. Serbest iş (Einzelunternehmen yazılım) + öğrenci

- Öğrenci KV statüsü, çalışma toplamı ağırlıkla öğrenci olarak kaldıkça (≈ 20 saat/hafta) korunur; kasaya bildirilmeli. Gelir sınırları kaynaklarda çelişkili → uyarı + "kasana sor".
  Kaynak: [TK selbstständig neben Studium](https://www.tk.de/techniker/versicherung/gut-versichert-in-jeder-lebenslage/versichert-als-studierende/geld-verdienen-im-studium/selbststaendig-neben-studium-2007660), [DAK nebenberuflich selbstständig](https://www.dak.de/dak/leistungen/nebenberuflich-selbststaendig-krankenversicherung_64014)
- Freiberufler → Gewerbesteuer yok; Gewerbe → GewSt (24.500 Freibetrag). Yazılımın hangisi olduğu Finanzamt kararı → kullanıcı seçer, varsayılan "bilmiyorum = Gewerbe (temkinli)".
- Gelir vergisi ön ödemesi (Vorauszahlung) ve USt (Kleinunternehmer değilse) **nakit akışında ayrı kalem** olmalı: "kenara ayır" önerisi.

## 6. Bütçe/finans takip uygulamalarında standart olanlar

- Aylık görünüm: gelir − sabit giderler − değişken harcamalar = birikim; **Sparquote** = birikim / gelir.
  Kaynak: [finanzfluss Copilot Budget](https://www.finanzfluss.de/copilot/hilfe/budget/), [Finanztip Haushaltsbuch](https://www.finanztip.de/haushaltsbuch/)
- Sabit giderlerde önceki aylarla karşılaştırma; kategori limitleri ve %80/%100 uyarısı.
  Kaynak: [Sparkasse Finanzplaner](https://www.sparkasse.de/unsere-loesungen/privatkunden/rund-ums-konto/online-banking/finanzplaner.html), [PostFinance Budget-Apps](https://www.postfinance.ch/de/blog/geld-einfach-erklaert/mit-apps-finanzen-im-griff.html)
- **Sinking funds:** yıllık/dönemlik giderleri (sigorta, Rundfunkbeitrag, semestr ücreti) aylık paya bölüp kenara ayırma.
  Kaynak: [SetAside](https://apps.apple.com/de/app/setaside-sinking-funds-app/id6754886161)
- Was-wäre-wenn: piyasada yaygın değil → bizim farkımız olabilir.

## Hâlâ doğrulanması gerekenler

- Soli/BBG/Kindergeld resmi metinden (BMF/BGBl) teyit — şu an tutarlı ratgeber kaynakları.
- Werkstudent için Übergangsbereich formülünün yalnız RV'ye uygulanması (DRV hesaplayıcı ile 2–3 örnek karşılaştırma).
- Öğrenci + Einzelunternehmen KV gelir sınırı (kaynaklar çelişkili).

## 7. Yaşam olayları (2. tur araştırma)

- **Evlilik:** Yıl içinde tek gün evli olmak (ve ayrı yaşamamak) o yılın tamamı için Zusammenveranlagung + Splitting sağlar
  (Silvester'de evlenseniz bile). Nikâhtan itibaren otomatik IV/IV; III/V veya Faktor seçilebilir (değişiklik için 30.11. son tarih).
  → 8 Ocak 2027 nikâh: 2026 ikiniz bekâr (ayrı beyan), 2027 tüm yıl ortak.
- **Ayrılık:** Ayrılık yılı son kez Splitting; ertesi 1 Ocak'tan itibaren I/II zorunlu. Barışma denemesi tekrar açar.
- **Vefat:** Vefat yılı ortak beyan; ertesi yıl Gnadensplitting (yalnız sağ kalanın geliri, Splitting tarifesiyle); sağ kalan o yıl ve ertesi yıl III.
- Kaynak: [VLH Ehepaare](https://www.vlh.de/steuererklaerung/fuer-ehepaare.html), [buhl Splitting](https://www.buhl.de/steuer/ratgeber/splitting-tarif),
  [Bremen Eheschließung Steuerklasse](https://www.service.bremen.de/dienstleistungen/eheschliessung-fuehrt-zur-aenderung-der-steuerklasse-196070),
  [netzwelt Lebensereignisse](https://www.netzwelt.de/news/256490-lebensereignisse-steuern-heirat-trennung-jobwechsel-steuerlich-aendert.html)

## 8. Uygulamanın hazırlıklı olduğu senaryolar (v2'de uygulandı)

| Durum | Nasıl ele alınıyor |
|---|---|
| Werkstudent, saatle değişen maaş | Saatlik ücret × ortalama saat ya da sabit; her ay gerçek net ana ekrandan girilir |
| Werkstudent RV | Übergangsbereich formülüyle otomatik; KV/PV/AV kesilmez |
| Öğrenci sigortası | Sabit aylık gider (formülle hesaplanır, düzeltilebilir); vergide Vorsorge; öğrencilik bitiş tarihinden sonra düşer |
| Aile sigortası / PKV / gönüllü GKV | Kişi bazlı sigorta tipi |
| Yıl ortasında işe başlama/bırakma | Başlangıç/bitiş tarihi; kesinti 12 ay varsayımıyla → iade |
| Partner (evli olmayan) | Ortak bütçe; vergide ayrı beyan, partnerin kendi iade tahmini ayrıca |
| Evlilik (geçmiş/gelecek tarih) | Evlilik yılından itibaren Splitting; nikâh ayından itibaren IV/IV (veya III/V) — aylık net değişir |
| Ayrılık, vefat | Tarih alanları; Splitting ve Steuerklasse kuralları |
| Çocuk doğumu | Doğum ayından Kindergeld (bütçe geliri), Kinderfreibetrag Günstigerprüfung |
| Tek ebeveyn | Steuerklasse II + Entlastungsbetrag |
| İşsizlik/Elterngeld/Krankengeld | "Lohnersatz" gelir türü → bütçede gelir, vergide Progressionsvorbehalt |
| İkinci asıl iş | Steuerklasse VI |
| Minijob | RV %3,6 ya da muafiyet; vergi pauschal (beyana girmez) |
| Midijob (603–2.000 €) | İndirgenmiş sosyal sigorta tabanı |
| Serbest iş (Gewerbe/Freiberuf) | Aylık vergi rezervi bütçede ayrı satır; GewSt; Kleinunternehmer uyarısı |
| UG maaşı / kâr payı | Sigortalı/sigortasız GF; Abgeltungsteuer |
| Yıllık/çeyreklik giderler | Aylık paya bölünür ("kenara ayır") |
| Klarna toplu ödeme | Çift sayım yok (mutabakat) |
| Ya şöyle olursa? | Kimde → ekle / değiştir / kaldır; 12 ay mevcut vs senaryo; "gerçek yap" (§10) |
| Maaş sonraki ay yatar | `payLag`; bütçe yattığı ay, vergi çalışılan ay (§10) |
| Ay ortasında işe başlama/bitiş | Takvim günü oranı (§10) |
| Zam, saat/ücret değişimi, fiyat artışı | Tarihli değişiklik listesi (§10) |
| Sparkasse CSV | Düzenli ödemeler sabit gider önerisi; diğerleri harcama (§11) |

Henüz yok / sınırlı: Sonstige Bezüge (13. maaş, prim) ayrı vergilendirme, PDF Kontoauszug okuma, Faktorverfahren (IV gibi hesaplanır), V/VI üst kademe düzeltmeleri, eyalet değişikliği (yıl sonu ikameti esas),
çocuğun 18 yaş sonrası eğitimde Kindergeld'i (25'e kadar), Kurzarbeit, emeklilik geliri, kira geliri, yatırım (ETF) gelirleri.

## 9. Sözleşmeli sabit giderler

- Asgari süre en çok 24 ay; 1.3.2022'den beri süre dolunca sözleşme süresiz devam eder ve en fazla 1 ay önceden feshedilir
  (Gesetz für faire Verbraucherverträge; telekomda TKG). Sigortalar hariç (genelde 1 yıl, 3 ay önceden).
  Kaynak: [Verbraucherzentrale](https://www.verbraucherzentrale.de/wissen/vertraege-reklamation/kundenrechte/gesetz-fuer-fairere-vertraege-mehr-schutz-bei-kosten-und-laufzeiten-55274),
  [Bundesregierung](https://www.bundesregierung.de/breg-de/themen/buerokratieabbau/faire-verbrauchervertraege-1829172), [test.de](https://www.test.de/Gesetz-fuer-faire-Verbrauchervertraege-Langlaufende-Vertraege-werden-fairer-5600636-0/)
- Deutschlandticket 2026: 63 €/ay ([bahn.de](https://int.bahn.de/en/faq/deutschlandticket-cost-new)); 2027 için 66,80 € haberi tek kaynakta, doğrulanmadı.
- Rundfunkbeitrag 18,36 €/ay, genelde üç ayda bir 55,08 € (bu turda ayrıca doğrulanmadı).
- Uygulamada: aralık aylık/3/6/12 aylık/tek seferlik; dönemsel ödemeler bütçede aylara bölünür (kapatılabilir);
  asgari süre + fesih süresi → "en geç şu ay feshet"; hazır şablonlar (`src/domain/presets.ts`).

## 10. Maaşın yattığı ay, kısmi ay, zam/değişiklik (3. tur)

- **Maaş ne zaman yatar:** §614 BGB — ücret işten *sonra* ödenir; aylık ücret ay bitince, yani ertesi ayın 1'inde
  muaccel olur (sözleşme/toplu sözleşme farklı tarih koyabilir). 1 Ağustos'ta başlanan işin ilk maaşı Eylül başında gelir.
  Kaynak: [buzer.de §614 BGB](https://www.buzer.de/614_BGB.htm), [hensche.de](https://www.hensche.de/Rechtsanwalt_Arbeitsrecht_Gesetze_BGB_p614.html),
  [Haufe/Thüsing](https://www.haufe.de/id/kommentar/thuesingfrikheiseua-bgb-614-faelligkeit-der-verguetung-HI1997840.html).
  → Uygulama: gelir başına `payLag` (çalışan gelirlerinde varsayılan 1 = sonraki ay; "aynı ay" seçilebilir).
- **Vergi yılı:** laufender Arbeitslohn, Lohnzahlungszeitraum'un bittiği yıla sayılır (§38a Abs. 1 S. 2, §11 Abs. 1 S. 4 EStG).
  Aralık maaşı Ocak'ın ilk 3 haftasında ödenirse yine eski yılın geliridir. Sonstige Bezüge (13. maaş, prim) ödeme yılına sayılır.
  Kaynak: [Haufe – Zufluss von Arbeitslohn](https://www.haufe.de/id/beitrag/7zufluss-vonarbeitslohn-HI16889363.html),
  [Haufe §38a](https://www.haufe.de/id/norm/einkommensteuergesetz-38a-hoehe-der-lohnsteuer-HI854593_p38a.html).
  → Uygulama: bütçe parayı yattığı aya, vergi motoru çalışılan aya yazar. (Sonstige Bezüge ayrımı henüz yok.)
- **Ay ortasında başlama/bitiş (Teillohnzahlungszeitraum):** işveren 30-gün ya da takvim günü yöntemini seçer;
  Lohnsteuer Tagestabelle ile gün başına hesaplanır. Kaynak: [lohn-info.de](https://lohn-info.de/lohnsteuerabzug4.html),
  [Haufe – Neueinstellung im laufenden Monat](https://www.haufe.de/id/beitrag/praxis-beispiele-lohnabrechnungszeitraum-1-neueinstellung-im-laufenden-monat-HI1629359.html),
  [factorialhr.de](https://factorialhr.de/blog/gehalt-anteilig-berechnen/), [TK – Übergangsbereich bei anteiligem Gehalt](https://www.tk.de/firmenkunden/versicherung/versicherung-faq/versicherung-uebergangsbereich/uebergangsbereich-bei-anteiligem-gehalt-2037914).
  → Uygulama: takvim günü oranı (çalışılan gün / ayın günü); tam ay neti × oran (Tagestabelle'ye denk yaklaşım).
- **Zam/değişiklik:** gelire ve sabit gidere tarihli değişiklik listesi (`changes`): o aydan itibaren yeni brüt/net,
  saatlik ücret ya da haftalık saat; değişiklikler birikimli. Net girilen zam o ayın Steuerklasse'si ile brüte çözülür;
  bordrodan girilmiş kesintiler (Lohnsteuer vb.) zamdan sonra tahmine döner.
- **Planla:** kimde (ben/eş) → gelir/gider → ekle / mevcudu değiştir / mevcudu kaldır → ay aralığı. Senaryo gerçek kayda
  dokunmaz; "Gerçek yap" aynı fonksiyonla (`applyScenarioItem`) kalıcı kayda yazar.

## 11. Sparkasse dökümü (CSV) ve düzenli ödeme tespiti

- **Kontoauszug ≠ CSV:** Kontoauszug resmî dönem dökümüdür (PDF). Umsatz listesi Online-Banking'de (tarayıcıda) hesap →
  dönem → "Exportieren" → **"Excel (CSV-CAMT V2)"** ile indirilir; mobil uygulamada tam CSV dışa aktarma her zaman yok.
  Bazı kaynaklara göre arama geçmişi ~90 gün (doğrulanmadı). Kaynak: [imagetotable.ai (Sparkasse)](https://imagetotable.ai/de/blog/extract-sparkasse-kontoauszug-excel),
  [antwort.net](https://www.antwort.net/a/technologie/wie-kann-ich-in-der-sparkasse-app-einen-csv-export-meiner-transaktionen-durchfuehren.html),
  [Commerzbank – Umsätze vs. Kontoauszug](https://www.commerzbank.de/service/wie-kann-ich-meine-umsaetze-exportieren/).
- **Sütunlar (CSV-CAMT V2):** Auftragskonto; Buchungstag; Valutadatum; Buchungstext; Verwendungszweck; Glaeubiger ID;
  Mandatsreferenz; …; Beguenstigter/Zahlungspflichtiger; IBAN; BIC; Betrag; Waehrung; Info. Ayraç `;`, tarih `dd.mm.yy`,
  tutar `-1.234,56`, kodlama genelde ISO-8859-1. Ayrıştırıcı sütun adına göre okur (MT940 varyantında Gläubiger/Mandat yok).
- **Tespit kuralı (uygulama):** SEPA Lastschrift'te Gläubiger-ID + Mandatsreferenz aynı sözleşmeyi gösterir (aynı firmanın
  iki sözleşmesi ayrılır); Dauerauftrag/diğerlerinde karşı taraf adı. PayPal'da asıl satıcı Verwendungszweck'ten ("Ihr Einkauf bei …").
  Aynı Mandat içinde tutar ±%15 → fatura (tutar değişiyor), aksi hâlde ±%3 (adla gruplananda ±%1). Ardışık ödemeler arası
  1/3/6/12 ay → aralık. Kartla ödeme (KARTENZAHLUNG) ve Klarna önerilmez. Son ödemeden bir dönem geçmiş ve yeni ödeme
  yoksa "bitmiş". Tek ödeme + bilinen yıllık/çeyreklik gider (Rundfunk, sigortalar, Semesterbeitrag) → düşük güvenle öneri.
- PDF Kontoauszug okuma: cihazda PDF metin çıkarma ağır (pdf.js); şimdilik yok, CSV yolu öneriliyor.

## 12. Gerçek bir döküm üzerinde kurallar (17.12.2026, 2 yıllık CSV-CAMT V2)

Kaynak: gerçek bir Sparkasse dökümünün yerelde incelenmesi (dosya depoya konmaz, `.gitignore` tüm CSV'leri dışlar). §11'deki
tespit kuralının yerine geçer.

- **Sözleşme anahtarı:** sigortacı tüm poliçeleri tek Mandat ile çeker; ayıran numara açıklamadadır ("VS 123…", "Vertrag …",
  "Vertragskonto …"). Sıra: sözleşme no → Gläubiger-ID + Mandat → ad. Kfz-Steuer plakaya göre, Rundfunk tek sözleşme.
- **Aralık:** ay sayısı yerine ödemeler arası gün (14 gün / ay / 3 / 6 / 12 ay); aralıkların en az %60'ı uymalı. Ay sonu çekimi
  bir aya iki ödeme düşürebilir. 14 günlük abonelik ×26/12 ile aylığa çevrilir.
- **Zam:** yeni tutar sonraki ödemede de sürüyorsa `changes` kaydı; tek seferlik sapma "tutar değişiyor".
- **Elle yapılan havale** (kira, Semesterbeitrag, taksit) de sabit giderdir: ad ile gruplanır, çoğu ödeme aynı tutarda olmalı.
  Kişiye düzenli havale önerilir ama seçili gelmez (borç olabilir).
- **Klarna:** "Purchase at X" tek mağaza ödemesidir (kategorisi bellidir); "Purchase at Klarna" ve "22KLARNA5" topludur.
- **Gelir:** Buchungstext LOHN/GEHALT = bordro; çalışılan ay açıklamadan ("11/26", "/2512", "/202505"), her ayın gerçek neti
  `month_actual`'a yazılır, aradaki ödemesiz ay 0'dır. BAföG yattığı aya yazılır (vergisiz, EStG §3 Nr. 11).
- **Öğrenci sigortası:** kasa "BEITRAG MMYY-MMYY" yazar; toplu ilk çekim ay sayısına bölünür, ilk dönem `insuranceSince` olur
  (öncesinde aile sigortası olabilir).
- **Sayılmayanlar:** hesap sahibinin kendi adına transferleri, iade edilen Lastschrift/havale çifti, kişilerden gelen tek tük para.
  Firma iadesi eksi harcamadır.

## 13. Werkstudent bordrosuyla motor kontrolü (17.12.2026)

- Üç gerçek bordro ile karşılaştırıldı: RV payı (Midijob tabanı, %9,3) kuruşuna aynı. Lohnsteuer farklıydı.
- **Vorsorgepauschale** payları indirgenmiş Midijob tabanından değil **Arbeitslohn**'dan (tam brüt) hesaplanır; AV payı KV+PV ile
  birlikte en çok 1.900 €. Kaynak: [§39b Abs. 2 S. 5 Nr. 3 EStG](https://www.gesetze-im-internet.de/estg/__39b.html).
- KV payı indirimli oranla (%14,0 + Zusatzbeitrag) alınır; tam zamanlı bir bordroyla kuruşuna doğrulandı.
- Öğrenci sigortası primi aylık kesintide hesaba katılmaz (Beitragsgruppe 0100); beyannamede Sonderausgabe olarak düşer.
- Sonuç: düşük ücretli Werkstudent'te Grundfreibetrag'ın biraz üstünde küçük bir Lohnsteuer çıkabilir; yıllık gelir düşükse
  beyannameyle geri alınır.
