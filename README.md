# Finans Takip

Almanya'ya özel kişisel finans ve vergi asistanı (Expo / React Native, Android). Veriler yalnızca telefonda tutulur.

- Tasarım: `docs/specs/2026-12-16-finans-takip-design.md`
- Plan ve durum: `docs/plans/2026-12-16-finans-takip-faz1.md`
- Gizlilik: `docs/privacy.md`

## Telefona kurulum
GitHub **Releases** sayfasından en yeni `finans-takip-N.apk` dosyasını indirip kur (bilinmeyen kaynaklara izin ver).
APK'yı GitHub Actions üretir (`.github/workflows/android-apk.yml`); Expo/EAS hesabı gerekmez.

**Kalıcı imza anahtarı:** İlk derlemede anahtar CI önbelleğinde üretilir. Önbellek silinirse yeni anahtar çıkar ve
telefondaki eski sürümün üzerine güncelleme kurulamaz. Kalıcı olması (ve Play Store için) anahtarı repo secret olarak
ekle: `ANDROID_KEYSTORE_BASE64` (+ isteğe bağlı `ANDROID_KEYSTORE_PASSWORD`), alias `finans`.

## Geliştirme
```bash
npm ci
npm test            # vergi motoru, DB, CSV testleri
npx tsc --noEmit
npx expo start      # Expo Go / geliştirme istemcisi
```
Vergi rakamları yalnızca `src/domain/params/` içindedir; yeni yıl = yeni dosya. Yayından önce değerleri
BMF / gesetze-im-internet.de ile doğrula (dosya başındaki uyarıya bak).
