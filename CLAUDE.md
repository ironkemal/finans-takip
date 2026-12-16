# finans-takip

Kemal'in kişisel finans + Almanya vergi asistanı (Expo/React Native, Android APK).

- Kullanıcıya Türkçe yaz, cevaba "Patron" ile başla.
- Tasarım: `docs/specs/2026-12-16-finans-takip-design-v2.md` (v1: `...-design.md`); araştırma: `docs/specs/2026-12-16-arastirma-notlari.md`
- Ana amaç aylık finans takibi (birikim, ay geçmişi, senaryo); vergi yan özellik. Yeni kural eklemeden önce araştır, kaynağı notlara yaz.
- Uygulama planı: `docs/plans/2026-12-16-finans-takip-faz1.md` — görevleri sırayla, TDD ile yap, kutucukları işaretle.
- Skill kütüphanesi yanındaki `skillerim` deposunda (`skillerim/INDEX.md`).
- Vergi rakamları yalnız `src/domain/params/` içinde; UI hesap yapmaz.
- APK: GitHub Actions + kendi keystore, Expo/EAS hesabı yok.
