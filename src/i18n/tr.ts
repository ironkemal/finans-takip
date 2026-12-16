export const tr = {
  'app.name': 'Finans Takip',
  'disclaimer.short': 'Tahmindir, vergi danışmanlığı değildir.',
  hello: 'Merhaba {name}',
  'note.estimate': 'Tüm tutarlar tahmindir; vergi danışmanlığı yerine geçmez.',
  'note.paramsFallback': '{year} yılı için en yakın tanımlı vergi parametreleri kullanıldı.',
  'note.pkv': 'Özel sağlık sigortası (PKV) için KV/PV kesintisi hesaplanmadı; Vorsorge eksik görünebilir.',
  'note.marriedWithholding': 'Evli: kesilen Lohnsteuer her iki taraf için Steuerklasse I gibi tahmin edildi; gerçek sınıfınız (III/IV/V) farklıysa bordrodan girin.',
  'note.erststudiumNoCarry': 'Erststudium masrafı yalnız Sonderausgabe olarak (en fazla 6.000 €) düşer ve sonraki yıllara devredilmez.',
  'note.erststudiumNoEffect': 'Erststudium masrafı bu yıl vergiye etki etmiyor (vergin zaten 0), devredilmediği için boşa gider.',
  'note.erststudiumPartLost': 'Erststudium masrafının {lost} € tutarındaki kısmı gelir yetersizliği yüzünden düşülemedi ve devredilmez.',
  'note.verlustvortrag': '{amount} € zarar sonraki yıllara devredilebilir (Verlustfeststellung için beyanname verilmeli).',
  'note.vorauszahlung': 'İşletme kârı var: Finanzamt Vorauszahlung isteyebilir; aylık yaklaşık {monthly} € kenara ayır.',
  'note.estimatedWithholding': 'Kesilen Lohnsteuer bordro girilmediği için tahmin edildi.',
  'note.abgeltungSimplified': 'Abgeltungsteuer\'de kilise vergisi indirimi basitleştirildi.',
} as const;
export type TrKey = keyof typeof tr;
