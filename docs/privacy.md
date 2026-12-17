# Gizlilik

Finans Takip, girdiğin tüm bilgileri (profil, gelirler, giderler, harcamalar) yalnızca bu telefonun
yerel SQLite veritabanında saklar. Hiçbir sunucuya gönderilmez, hesap/giriş yoktur, reklam ya da
analiz aracı içermez (Faz 1).

- Silmek için: Ayarlar → Tüm verileri sil.
- Sparkasse CSV dosyaları yalnızca seçtiğin anda okunur; dosyanın kendisi saklanmaz, içindeki gider satırları saklanır.
- “Hesabı dosyaya kaydet” tüm kayıtları PIN ile şifreli (AES-256) bir dosyaya, senin seçtiğin klasöre yazar. Kısa PIN
  tahmin edilebilir; dosyayı paylaşma. “Var olan hesaba gir” yalnız bu dosyayı telefonda açar, sunucu yoktur.
- Uygulamanın sonuçları tahmindir ve vergi danışmanlığı değildir.
