// Uzak ama benzer notlar: yerel kelime ağırlığı (TF-IDF) ve kosinüs. Dil modeli yok.
import { sadelestir } from './gizlilik.mjs';

const DUR = new Set(sadelestir(`acaba ama ancak artık aynı bana bazı belki ben beni benim bile bir biri birkaç birçok biz bize bu buna bunda bundan bunlar bunu bunun burada çok çünkü daha dahi de defa değil diğer diye dolayı en fakat gibi göre hala hangi hem henüz hep hepsi her hiç için ile ilgili ise işte kadar kendi kez ki kim mı mi mu mü nasıl ne neden nerede niye olan olarak oldu olduğu olduğunu olmak olması olsa olsun olup olur önce ora oysa pek rağmen sadece sanki şey siz sonra şu tarafından tüm üzere var ve veya ya yani yapılan yerine yine yok zaten ömer not notu notlar kaynak durum tarih gün bugün var yalnız ayrıca biçimde arası içinde
the and for with that this from are was were not you your can will has have had its into than then them they but all any one two out use used using per via about which when what how why who`).split(/\s+/));

/** İlk altı harf: Türkçe ekleri kabaca eritir. */
const kok = (k) => k.slice(0, 6);

function sozcukler(metin) {
  return (metin
    .replace(/\[\[@\w+\|[^\]]*\]\]/g, ' ') // bağın adı öteki notun sözüdür
    .replace(/https?:\/\/\S+/g, ' ')
    .match(/\p{L}[\p{L}\p{N}]{2,}/gu) ?? []);
}

export const oneriKimligi = (a, b) => [a, b].sort().join('~');

export function oneriBul({ notlar, baglar }, { enAz = 0.16, notBasi = 2 } = {}) {
  const N = notlar.length;
  const gorunus = new Map();
  const df = new Map();
  const tf = notlar.map((n) => {
    const s = new Map();
    const say = (metin, agirlik) => {
      for (const ham of sozcukler(metin)) {
        const duz = sadelestir(ham);
        if (DUR.has(duz)) continue;
        const k = kok(duz);
        s.set(k, (s.get(k) ?? 0) + agirlik);
        const g = gorunus.get(k) ?? gorunus.set(k, new Map()).get(k);
        const kucuk = ham.toLocaleLowerCase('tr');
        g.set(kucuk, (g.get(kucuk) ?? 0) + 1);
      }
    };
    say(n.ad, 3);
    say(n.metin, 1);
    for (const k of s.keys()) df.set(k, (df.get(k) ?? 0) + 1);
    return s;
  });

  const dizin = new Map();
  const vektor = tf.map((s, i) => {
    let boy = 0;
    const v = new Map();
    for (const [k, c] of s) {
      const d = df.get(k);
      if (d < 2 || d > Math.max(4, N * 0.35)) continue;
      const w = (1 + Math.log(c)) * Math.log(N / d);
      v.set(k, w);
      boy += w * w;
    }
    boy = Math.sqrt(boy) || 1;
    for (const [k, w] of v) {
      v.set(k, w / boy);
      (dizin.get(k) ?? dizin.set(k, []).get(k)).push([i, w / boy]);
    }
    return v;
  });

  // Dizin notları hesaba katılmazsa "uzak" anlamlı olur; yoksa her şey iki adım ötededir.
  const komsu = notlar.map(() => new Set());
  for (const { a, b } of baglar) if (!notlar[a].dizin && !notlar[b].dizin) { komsu[a].add(b); komsu[b].add(a); }
  const bagli = new Set(baglar.map(({ a, b }) => `${a}-${b}`));

  const adaylar = [];
  for (let i = 0; i < N; i++) {
    if (notlar[i].dizin || vektor[i].size < 6) continue;
    const puan = new Map();
    for (const [k, w] of vektor[i]) for (const [j, w2] of dizin.get(k)) if (j > i) puan.set(j, (puan.get(j) ?? 0) + w * w2);
    for (const [j, p] of puan) {
      if (p < enAz || notlar[j].dizin || vektor[j].size < 6 || bagli.has(`${i}-${j}`)) continue;
      if ([...komsu[i]].some((k) => komsu[j].has(k))) continue; // ortak komşu: zaten yakın
      adaylar.push({ i, j, p: p * (notlar[i].alan === notlar[j].alan ? 1 : 1.25), ham: p });
    }
  }
  adaylar.sort((x, y) => y.p - x.p);
  const kac = new Array(N).fill(0);
  const sonuc = [];
  for (const { i, j, ham } of adaylar) {
    if (kac[i] >= notBasi || kac[j] >= notBasi) continue;
    kac[i]++; kac[j]++;
    const ortak = [...vektor[i]].filter(([k]) => vektor[j].has(k)).map(([k, w]) => [k, w * vektor[j].get(k)])
      .sort((x, y) => y[1] - x[1]).slice(0, 4)
      .map(([k]) => [...gorunus.get(k)].sort((x, y) => y[1] - x[1])[0][0]);
    if (ortak.length < 3) { kac[i]--; kac[j]--; continue; }
    sonuc.push({ id: oneriKimligi(notlar[i].id, notlar[j].id), a: i, b: j, puan: Math.round(ham * 100) / 100, ortak });
    if (sonuc.length >= Math.max(12, Math.ceil(N / 3))) break;
  }
  return sonuc;
}
