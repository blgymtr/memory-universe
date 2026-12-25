// Uydurma kasa. Hiçbir satır gerçek bir nottan alınmadı.
// Satır: alan | dosya | başlık | kaç gün önce doğdu | sonraki dokunuşlar (gün önce) | bağlar | metin
const TABLO = `
bahce|balkon-plani|Balkon planı|232|190,120,31,3|toprak-karisimi,gunes-haritasi,sulama-takvimi|Balkon güneye bakıyor. Sol köşe öğleden sonra gölgede kalıyor. Domates sağa, nane sola gelecek. Rüzgâr için ip gerilecek.
bahce|toprak-karisimi|Toprak karışımı|230|188|balkon-plani,kompost-gunlugu|İki ölçü torf, bir ölçü kompost, bir ölçü perlit. Karışım nemli kalıyor ama su göllenmiyor. Saksı dibine kırık kiremit konacak.
bahce|gunes-haritasi|Güneş haritası|228||balkon-plani|Saat saat ışık ölçüldü. En çok ışık 11 ile 15 arasında. Ağustosta gölge iki karış kayıyor.
bahce|sulama-takvimi|Sulama takvimi|221|150,96,40|balkon-plani,damla-sulama|Sabah erken sulama yaprak yanığını önlüyor. Sıcak haftada her gün, serin haftada iki günde bir.
bahce|damla-sulama|Damla sulama denemesi|140|131,96|sulama-takvimi|Şişe kapağına iğneyle delik açıldı. Basınç düşünce damla hızı yarıya iniyor. Zamanlayıcı ve küçük pompa denenecek.
bahce|kompost-gunlugu|Kompost günlüğü|205|170,133,88,29|toprak-karisimi|Kahve telvesi, yumurta kabuğu ve kuru yaprak. Sıcaklık üçüncü günde yükseldi. Koku çıkarsa kuru yaprak ekle.
bahce|domates-gunlugu|Domates günlüğü|198|160,121,97|balkon-plani,sulama-takvimi|İlk çiçek kırkıncı günde. Koltuk sürgünleri alındı. Alt yapraklarda sararma sulama düzensizliğinden.
bahce|tohum-arsivi|Tohum arşivi|92|30,6|domates-gunlugu|Zarfa tür, tarih ve kaynak yazılıyor. Serin ve karanlık kutu. Çimlenme oranı pamukta deneniyor.
aricilik|ari-gozlemi|Arı gözlemi|214|180,152|lavanta-kosesi|Arılar en çok sabah ona kadar geliyor. Mor çiçeklere sarıdan daha çok konuyorlar. Rüzgârlı günde hiç gelmiyorlar.
aricilik|lavanta-kosesi|Lavanta köşesi|210|122|ari-gozlemi|Lavanta kuru toprak ve bol güneş seviyor. Çiçek açınca arılar sürekli geldi. Budama eylül sonunda.
aricilik|kovan-okumalari|Kovan okumaları|176|140,75|ari-gozlemi|Kovan içi sıcaklık sabit tutuluyor. İşçi arılar kanat çırparak serinletiyor. Dans, çiçeğin yönünü ve uzaklığını anlatıyor.
aricilik|bal-tadimi|Bal tadımı|118|61|kovan-okumalari|Kestane balı acımsı, ıhlamur balı ferah. Kristalleşme bozulma değil. Kavanozlar ışıktan uzak.
aricilik|kovan-tartisi|Kovan tartısı fikri|44|38,20,4|kovan-okumalari|Kovanın altına yük hücresi konursa bal akışı ağırlıktan izlenir. Sıcaklık sensörü ve pil ömrü sorun. Ölçüm saatte bir yeter.
ahsap|ilk-masa|İlk çalışma masası|225|202,171|zivana-notlari,agac-turleri|Tabla kayın, ayaklar çam. Zıvana birleşim vidadan sağlam çıktı. Tabla bir kışta iki milim çalıştı.
ahsap|zivana-notlari|Zıvana notları|219|168,54|ilk-masa,el-aletleri|Erkek parça üçte bir kalınlıkta. Önce delik, sonra dil kesilir. Tutkal az, sıkıştırma bir gece.
ahsap|agac-turleri|Ağaç türleri|216||ilk-masa|Kayın sert ve düzgün, ceviz işlenmesi kolay, çam reçineli. Damar yönü rendede belli oluyor.
ahsap|el-aletleri|El aletleri bakımı|187|134,55|zivana-notlari,bileme|Keski yüzeyi ayna gibi olacak. Yağlı bez, kuru dolap. Paslanan rende tabanı zımparayla düzeltildi.
ahsap|bileme|Bileme açısı|185|55|el-aletleri|Keski için yirmi beş derece, ince iş için yirmi. Taş önce ıslatılır. Açı kılavuzu kendin yapılabilir.
ahsap|yanki-kutusu|Yankı kutusu|71|66,58,49,12|agac-turleri|İnce ladin kapak, ceviz gövde. Boşluk büyüdükçe bas güçleniyor. Kapak kalınlığı sesi doğrudan değiştiriyor.
ahsap|kitaplik|Duvar kitaplığı|160|112|zivana-notlari|Raf boyu seksen santimi geçerse sehim yapıyor. Arka çubuk sehimi azalttı.
telsiz|dalga-boyu|Dalga boyu defteri|196|142,90|anten-uzunlugu|Dalga boyu ışık hızının frekansa bölümü. Yarım dalga anten en kolayı. Gece uzak istasyonlar daha net.
telsiz|anten-uzunlugu|Anten uzunluğu|193|141|dalga-boyu,balkon-anteni|Tel kısaldıkça rezonans yukarı kayıyor. Kesmeden önce uzun bırak. Ölçüm her kesimde tekrarlandı.
telsiz|balkon-anteni|Balkon anteni|145|139,102,18|anten-uzunlugu|Balkon korkuluğu anteni bozuyor. Tel duvardan bir metre açılınca gürültü yarıya indi. Rüzgâr ipi şart.
telsiz|gece-dinleme|Gece dinleme kayıtları|137|129,113,86,64|dalga-boyu|Gece yarısından sonra gürültü düşüyor. Üç uzak istasyon duyuldu. Kayıtta saat, frekans ve ses düzeyi var.
telsiz|gurultu-avi|Gürültü avı|84|70,17|balkon-anteni,gece-dinleme|Parazit ucuz şarj aletinden geliyormuş. Tek tek fiş çekerek bulundu. Ferrit halka işe yaradı.
ses|oda-akustigi|Oda akustiği|173|127,68|yansima-olcumu|Çıplak duvar yankı yapıyor. Kitaplık ve perde yansımayı kırdı. Bas köşelerde birikiyor.
ses|yansima-olcumu|Yansıma ölçümü|166|68|oda-akustigi|El çırpıp kayıt alındı. Yankı süresi yarım saniyeden üçte bire indi. Ölçüm her değişiklikten sonra tekrarlandı.
ses|saha-kaydi|Saha kaydı|109|80,46,9|ses-arsivi|Sabah kuş sesi, akşam liman. Rüzgâr için tüylü başlık şart. Kayıtta saat, yer ve ses düzeyi yazılıyor.
ses|ses-arsivi|Ses arşivi düzeni|104|45,9|saha-kaydi|Dosya adında tarih, yer ve kaynak. Ham kayıt silinmez. Etiket sayısı onu geçmesin.
ses|bas-kutusu|Bas ve gövde boşluğu|52|41,11|oda-akustigi|Boşluk büyüdükçe rezonans aşağı iniyor. İnce kapak daha canlı ses veriyor. Gövde kalınlığı bası sıkılaştırıyor.
film|kisa-film-fikri|Kısa film: Son Vapur|182|163,144,101,36|sahne-listesi,isik-notlari|Son vapuru kaçıran iki yabancı. Tek gece, tek iskele. Konuşma az, ses çok.
film|sahne-listesi|Sahne listesi|179|143,100|kisa-film-fikri|On iki sahne. İlk sahne iskele, son sahne gün doğumu. Her sahnenin tek işi var.
film|isik-notlari|Işık notları|172|99|kisa-film-fikri|Sokak lambası sarı, liman beyaz. Yüzün yarısı gölgede kalınca gerilim artıyor. Gölge yönü sahne boyunca aynı.
film|ses-tasarimi|Ses tasarımı|95|78,35|kisa-film-fikri,saha-kaydi|Vapur düdüğü uzaktan başlıyor. Sessizlik de bir ses. Liman kaydı sahnenin altına serilecek.
film|kurgu-gunlugu|Kurgu günlüğü|63|57,48,34,22,5|sahne-listesi|İlk kesim on dokuz dakika. Üç sahne çıktı, film nefes aldı. Tempo ikinci yarıda düşüyor.
dil|gunluk-kelime|Günlük kelime usulü|208|165,119,73,28,2|tekrar-araligi|Günde on kelime, hepsi cümle içinde. Tek başına kelime ezberi bir haftada uçuyor.
dil|tekrar-araligi|Tekrar aralığı|203|118|gunluk-kelime,hatirlama-egrisi|Bir gün, üç gün, bir hafta, bir ay. Unutmaya yakın tekrar en çok işe yarıyor.
dil|hatirlama-egrisi|Hatırlama eğrisi|155|72|tekrar-araligi|İlk gün hızlı unutma, sonra yavaşlama. Uykudan önceki tekrar daha kalıcı. Kendi ölçümüm üç haftalık.
dil|golge-okuma|Gölge okuma|126|83,27|gunluk-kelime|Kaydı dinlerken bir adım geriden tekrar. Ses düzeyi ve tempo taklit ediliyor. Beş dakika yetiyor.
dil|yanlis-defteri|Yanlış defteri|77|50,28,2|gunluk-kelime|Aynı hata üç kez olursa deftere giriyor. Haftada bir okunuyor. En çok hata edatlarda.
mutfak|eksi-maya|Ekşi maya günlüğü|189|175,157,130,89,26|hamur-sicakligi|Maya dördüncü günde köpürdü. Un ve su eşit ölçü. Serin mutfakta kabarma iki kat sürüyor.
mutfak|hamur-sicakligi|Hamur sıcaklığı|184|156|eksi-maya|Hamur yirmi dört derecede en iyi. Su sıcaklığı buna göre ayarlanıyor. Sıcaklık sabit kalınca kabarma düzenli.
mutfak|tursu-orani|Turşu oranı|115|93|eksi-maya|Suyun yüzde üçü tuz. Kavanoz ışıktan uzak. Köpük normal, küf değil.
mutfak|fermente-notlari|Fermente notları|59|39,8|tursu-orani,eksi-maya|Sıcaklık ve tuz hızı belirliyor. Koku ekşi olmalı, çürük değil. Günlük tutmadan oran şaşıyor.
okuma|yavas-okuma|Yavaş okuma|200|149,107|not-alma|Bir bölüm, bir cümle özet. Altını çizmek hatırlatmıyor, kendi cümlem hatırlatıyor.
okuma|not-alma|Not alma usulü|195|148,106,60,14|yavas-okuma,baglanti-kurmak|Her not tek fikir taşısın. Başlık cümle olsun. Haftada bir eski not oku.
okuma|baglanti-kurmak|Bağlantı kurmak|147|105,33|not-alma|İki uzak fikir yan yana gelince yeni soru çıkıyor. Bağın sebebi yazılmazsa unutuluyor.
okuma|unutmak-uzerine|Unutmak üzerine|81|32|yavas-okuma|Unutma kusur değil, ayıklama. Tekrar edilen kalıyor, uykudan önceki tekrar daha kalıcı. Hatırlama yeniden kurmaktır.
okuma|merak-listesi|Merak listesi|42|37,24,15,7,1|baglanti-kurmak|Neden gece uzak istasyonlar duyulur? Ahşap neden ısınınca ses değiştirir? Arılar rengi nasıl görür?
atolye|sicaklik-sensoru|Sıcaklık sensörü|128|110,65|zamanlayici|Sensör yarım derece sapıyor. Ölçüm saatte bir. Pil ömrü üç ay hesaplandı.
atolye|zamanlayici|Zamanlayıcı devresi|124|94|sicaklik-sensoru|Röle ve küçük pompa. Devre gece uyuyor, pil ömrü uzuyor. Kutusu su almamalı.
atolye|yuk-hucresi|Yük hücresi denemesi|47|43,19,4|sicaklik-sensoru|Yük hücresi sıcaklıkla sapıyor, düzeltme gerekli. Ağırlık saatte bir okunuyor. Elli kiloya kadar güvenli.
atolye|lehim-dersleri|Lehim dersleri|113|74|zamanlayici|Önce ucu ısıt, sonra lehim ver. Soğuk lehim mat duruyor. Havalandırma şart.
`;

const KLASOR = { bahce: 'Bahçe', aricilik: 'Arıcılık', ahsap: 'Ahşap', telsiz: 'Telsiz', ses: 'Ses', film: 'Kısa film', dil: 'Dil', mutfak: 'Mutfak', okuma: 'Okuma', atolye: 'Atölye' };
const ALAN_YOLU = (a) => `notes/${KLASOR[a]}`;
const GUN = 86400e3;

export function demoKasasi(simdi = Date.now()) {
  const gun = (n) => new Date(simdi - n * GUN - 5 * 3600e3);
  const iso = (n) => gun(n).toISOString();
  const kisa = (n) => { const d = gun(n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const dosyalar = [];
  const bas = (o) => `---\n${JSON.stringify(o, null, 2)}\n---\n`;
  const satirlar = TABLO.trim().split('\n').map((s) => s.split('|'));
  satirlar.forEach(([alan, dosya, ad, dogum, dokunus, baglar, metin]) => {
    const yol = `${ALAN_YOLU(alan)}/${dosya}.md`;
    const bag = baglar ? `\n\n## İlgili\n${baglar.split(',').map((b) => `- [[${b}]]`).join('\n')}` : '';
    dosyalar.push({ yol, metin: `${bas({ kind: 'note', visibility: 'internal', created: kisa(+dogum) })}# ${ad}\n\n${metin}${bag}\n` });
    (dokunus ? dokunus.split(',') : []).forEach((g, i) => dosyalar.push({
      yol: `receipts/${dosya}-${i}.md`,
      metin: `${bas({ kind: 'receipt', refs: [yol], visibility: 'internal', created_at: iso(+g) })}${ad}: ${['yeni gözlem eklendi', 'ölçüm güncellendi', 'eksik adım tamamlandı', 'özet yeniden yazıldı'][i % 4]}.\n`,
    }));
  });
  dosyalar.push({ yol: 'knowledge/index.md', metin: `${bas({ visibility: 'internal', created: kisa(233) })}# Dizin\n\n${satirlar.map((s) => `- [[${s[1]}]]`).join('\n')}\n` });
  // Süzülmesi gerekenler: ikisi gizli, ikisi belirsiz, biri tarihsiz.
  dosyalar.push({ yol: 'notes/Okuma/mavi-defter.md', metin: `${bas({ visibility: 'private' })}# Mavi defter\n\nGörünmemeli.\n` });
  dosyalar.push({ yol: 'notes/Kısa film/kayip-senaryo.md', metin: `---\nprivate: true\n---\n# Kayıp senaryo\n\nGörünmemeli.\n` });
  dosyalar.push({ yol: 'notes/Kısa film/yarim-baslik.md', metin: `---\n{ "visibility": "inter\n---\n# Yarım başlık\n` });
  dosyalar.push({ yol: 'notes/Dil/tuhaf-deger.md', metin: `${bas({ visibility: 'belki' })}# Tuhaf değer\n` });
  dosyalar.push({ yol: 'notes/Okuma/eski-kagit.md', metin: `${bas({ visibility: 'internal' })}# Eski kâğıt\n\nÜzerinde tarih yok. Bir kitabın arasından çıktı.\n\n- [[yavas-okuma]]\n` });
  return dosyalar;
}

/** Yük ölçümü için büyük kasa. */
export function buyukKasa(adet, simdi = Date.now()) {
  let s = 7;
  const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const hece = ['ka', 'le', 'mi', 'ro', 'tu', 'sa', 'ne', 'vi', 'do', 'gu', 'be', 'zi'];
  const sozcuk = Array.from({ length: 900 }, () => Array.from({ length: 3 + (r() * 2 | 0) }, () => hece[r() * 12 | 0]).join(''));
  const alanlar = Array.from({ length: 14 }, (_, i) => `alan-${i + 1}`);
  return Array.from({ length: adet }, (_, i) => {
    const a = i % 14;
    const sec = () => sozcuk[(a * 55 + (r() * r() * 400 | 0)) % 900];
    const bag = Array.from({ length: r() * 4 | 0 }, () => `[[n${r() < 0.85 ? Math.min(adet - 1, (r() * adet / 14 | 0) * 14 + a) : r() * adet | 0}]]`);
    const d = new Date(simdi - r() * 500 * GUN);
    return { yol: `notes/${alanlar[a]}/n${i}.md`, metin: `---\n{"visibility":"internal","created":"${d.toISOString().slice(0, 10)}"}\n---\n# ${sec()} ${sec()} ${i}\n\n${Array.from({ length: 70 }, sec).join(' ')}\n${bag.join(' ')}\n` };
  });
}
