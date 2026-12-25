# Hafıza Evreni (Memory Universe)

[English](README.md)

İkinci beyninin yerel 3B haritası. Notlar yıldız, `[[bağlar]]` çizgi, alanlar ve projeler galaksi.
Her galaksi ağaç kesiti gibi büyür: en eski not ortada, yenisi dış halkada. Zaman çubuğunu çekince bütün harita geri sarılır.

[![Önizleme: notlar tek tek doğup galaksileri kuruyor, sonra bir arama eşleşen notları yakıyor](docs/onizleme.gif)](docs/tanitim.mp4?raw=true)

[30 saniyelik videoyu indir](docs/tanitim.mp4?raw=true) (MP4, 7,7 MB, sessiz, 1080p). Videodaki her şey uydurma demo verisidir.

## Açmak

Uydurma notlarla denemek için `Demo.cmd` dosyasına çift tıkla. Kendi notların için aşağıdaki ayarı yaz, sonra `Hafiza Evreni.cmd`.
Gereken tek şey Node.js 22.13 ya da yenisi; kurulum adımı yok. Sayfa kapandıktan on dakika sonra sunucu kendiliğinden kapanır.

Kendi notların için bu klasöre `ayar.json` koy: `{"kasa": "C:/yol/kasa", "port": 7373}`. Notlar alt klasörlerde olmalı; en üstteki dosyalar atlanır.
Alan adlarını değiştirmek istersen: `"alanAdlari": {"saglik": "Sağlık"}`

## Kullanmak

| İş | Nasıl |
|---|---|
| Ara | `/` tuşu, sonra yaz, `Enter` |
| Notu oku, komşularına odaklan | Yıldıza tıkla |
| Geçmişi oynat | Boşluk tuşu ya da ▶ |
| Gün gün gez | `←` `→`, hafta hafta için `Shift` ile |
| Döndür, taşı, yaklaş | Sürükle, sağ tuşla sürükle, tekerlek |
| Bütüne dön | `Esc` ya da `Home` |

Parlak yıldız yeni dokunulmuş nottur, parlaklık 14 günde yarıya iner. İçi boş yıldızın tarihi bilinmiyor.
Kesikli çizgi olası bağdır: "Bağla" ve "Geç" kararları yalnız bu klasördeki `veri/` içine yazılır.

## Güvenceler

- Kasa yalnız okunur. Sunucu Node'un izin kipinde çalışır, kasaya yazmaya yetkisi yoktur.
- Sunucu yalnız `127.0.0.1` üzerindedir. Dış adres, dış kütüphane, ölçüm gönderimi yoktur.
- 2000 uydurma not, masaüstü ekran kartında 1920×1080'de saniyede 140 kareyle aktı. Sende farklı olabilir.
- `visibility: private` notlar hiçbir yerde görünmez. Onlara değinen satırlar öteki notlardan da süzülür.
- Görünürlüğü anlaşılamayan not dışarıda bırakılır ve sayısı bildirilir. Alan hiç yazılmamışsa kasanın kuralı geçerlidir (`internal`); sol paneldeki kutuyla bunlar gizlenebilir.

## Tarihler nereden geliyor

Not başlığı, kasanın git geçmişi ve iş kayıtları (`receipts/`). Dosya sistemi tarihi kullanılmaz.
Kesin olmayan tarih "dolayında" ya da "en geç" diye yazılır. Bağların kendi tarihi kasada yok; bağ, iki notu da doğunca görünür.

## Test

```
npm test
```

Videoyu `docs/video/cek.mjs` demodan üretir; Microsoft Edge ve ffmpeg ister.

Sonraki adım: notlar arasındaki çelişkileri bulmak. Dil modeli gerektirdiği için bu sürümde yok.

## Lisans

[MIT](LICENSE)
