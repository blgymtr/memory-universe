# Memory Universe: tasarım notları

İkinci beynin yerel 3B haritası. Asıl özellik zaman: harita geri sarılır, notların doğuşu izlenir.

**Başarı ölçütü:** Bir hafta sonra kendiliğinden açılıyor mu? Açılmıyorsa süs olmuştur.
Bu yüzden hızlı açılış, hızlı arama ve geri sarma görsel efektten önce gelir.

## Beklenen not düzeni

- Not başlığı (`---` arası) JSON olabilir. Alanlar: `kind`, `project`, `visibility`. Tarih alanı olmayabilir.
- `receipts/`: iş kayıtları. `created_at` ve hangi nota dokunulduğunu söyleyen `refs` içerir.
- `daily/v3` ve `knowledge/v3`: `generated: true`, makine çıktısı.
- Klasör bir git deposuysa geçmişi de okunur. Seyrek yedekte tarih "en geç" diye yazılır.
- `visibility` yazılmamışsa not `internal` sayılır ve gösterilir.

## Kararlar

| Konu | Karar |
|---|---|
| Teknoloji | Node ve tarayıcının WebGL2'si. Dış kütüphane yok, `npm install` yok. |
| Yıldız olan | İnsan notları. Makine çıktısı, şablon, kök talimat dosyaları ve nokta ile başlayan klasörler değil. |
| İş kayıtları | Yıldız değil, dokunduğu notun hareketi. |
| Galaksi | `notes/<alan>`, yoksa `project`, o da yoksa klasör adı. Tahmin yok. |
| Doğum tarihi | Başlıktaki tarih, git'te ilk görünüş, ilk iş kaydı. En erkeni alınır, ne kadar kesin olduğu yazılır. Hiçbiri yoksa "bilinmiyor". Dosya sistemi tarihi kullanılmaz: klasör taşınınca değişir. |
| Bağlantı tarihi | Kasada yok. Bağ, iki ucu da doğduğunda görünür. |
| Öneriler | Yerel kelime ağırlığı (TF-IDF) ve kosinüs benzerliği. Dil modeli yok. |

## Gizlilik

- `private` ve eş yazımları (`Visibility: Private`, `private: true`, `tags: [gizli]`) gizli sayılır.
- Okunamayan, çelişen ya da tanınmayan görünürlük "belirsiz"dir: not dışarıda kalır, yalnız sayısı bildirilir.
- Gizli not için sayı da bildirilmez.
- Görünür bir notta gizli nota değinen satırlar (bağ, dosya yolu, ad) ekrana, aramaya ve önerilere girmez.
- Gizli, belirsiz ya da silinmiş bir nota dokunan iş kaydının metni gösterilmez.

## Salt okunurluk

- Sunucu Node'un izin kipiyle açılır: kasada yalnız okuma, yazma yalnız uygulamanın `veri/` klasöründe.
- Test, kasanın özetini önce ve sonra alıp karşılaştırır.
- Git geçmişini, sunucu açılmadan önce başlatıcı okur (`--no-optional-locks`).

## Ağ

Yalnız `127.0.0.1`. Host ve Origin denetimi, katı içerik güvenliği kuralı, dış adres yok.

## Sonraki adım (bu sürümde yok)

Notlar arasındaki çelişkileri bulmak. Bunun için dil modeli gerekir.
