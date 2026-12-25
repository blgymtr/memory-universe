// Kasayı haritaya çevirir: notlar, bağlar, alanlar, tarihler.
import { createHash } from 'node:crypto';
import { baslikOku, gorunurluk, gorunurlukYazili, adSuzgeci, adSade, sadelestir } from './gizlilik.mjs';

const SAAT = 3600e3;
const ALAN_ADI = { genel: 'Genel', kavramlar: 'Kavramlar', projeler: 'Projeler' };
const KLASOR_ALANI = { concepts: 'kavramlar', projects: 'projeler', connections: 'genel' };

export const kimlik = (yol) => createHash('sha256').update(yol).digest('hex').slice(0, 12);
const yolSade = (yol) => yol.replace(/\\/g, '/').replace(/^\.?\//, '').normalize('NFC');
const govdeAdi = (yol) => yol.split('/').pop().replace(/\.md$/i, '');

/** Not olmayanlar: araç klasörleri, şablonlar, makine çıktısı, köke bırakılan talimatlar. */
function atla(yol) {
  const p = yol.split('/');
  if (p.some((x) => x.startsWith('.'))) return true;
  if (p.length === 1) return true;
  const kok = sadelestir(p[0]);
  return kok === 'receipts' || /templates$|sablonlar$/.test(kok) || p.some((x) => /yedek|backup/.test(sadelestir(x)));
}

/** @returns {[string, string]} alan kimliği ve klasörde ya da başlıkta yazıldığı biçim */
function alanBul(yol, ust) {
  const p = yol.split('/');
  const duz = (s) => sadelestir(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const ver = (s) => [duz(s) || 'genel', s];
  if (p[0] === 'notes' && p.length > 2) return ver(p[1]);
  if (typeof ust.project === 'string' && ust.project.trim()) return ver(ust.project.trim());
  if (p[0] === 'knowledge' && p.length > 2) return ver(KLASOR_ALANI[p[1]] ?? p[1]);
  if (['notes', 'knowledge', 'tasks', 'daily'].includes(p[0])) return ver('genel');
  return ver(p[0]);
}

const alanEtiketi = (id, ham, ozel) => ozel[id] ?? ALAN_ADI[id] ?? (ham.charAt(0).toLocaleUpperCase('tr') + ham.slice(1)).replace(/[-_]/g, ' ');

function tarihCoz(deger, simdi) {
  if (typeof deger !== 'string') return null;
  const m = deger.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}).*)?$/);
  if (!m) return null;
  const t = m[4] ? Date.parse(deger.trim().replace(' ', 'T')) : new Date(+m[1], m[2] - 1, +m[3], 12).getTime();
  // Olmayan gün (31 Şubat) ve gelecekteki tarih kanıt sayılmaz.
  if (!Number.isFinite(t) || t > simdi + 24 * SAAT || (!m[4] && new Date(t).getDate() !== +m[3])) return null;
  return Math.min(t, simdi);
}

const DOGUM_ALANI = ['created', 'created_at', 'date_created', 'olusturma', 'tarih', 'date'];
const DEGISIM_ALANI = ['updated', 'updated_at', 'modified', 'last_modified', 'date_modified', 'guncelleme'];

/** `git log --reverse --format=@@%ct --name-status` çıktısı → yol başına ilk görünüş ve değişimler. */
export function gitCoz(metin) {
  const gecmis = new Map();
  gecmis.sonYedek = null;
  let t = 0, onceki = null, ilk = null;
  for (const satir of (metin ?? '').split('\n')) {
    if (satir.startsWith('@@')) {
      onceki = t || null;
      t = Number(satir.slice(2)) * 1000;
      ilk ??= t;
      gecmis.sonYedek = t;
      continue;
    }
    const p = satir.split('\t');
    if (p.length < 2 || !t) continue;
    const tur = p[0][0];
    const yol = yolSade(p.at(-1));
    if (tur === 'R') {
      const eski = gecmis.get(yolSade(p[1]));
      if (eski) { gecmis.delete(yolSade(p[1])); gecmis.set(yol, eski); eski.degisim.push(t); continue; }
    }
    const k = gecmis.get(yol);
    if (k) { if (tur !== 'D') k.degisim.push(t); }
    else if (tur !== 'D') gecmis.set(yol, { ilk: t, alt: t === ilk ? null : onceki, degisim: [] });
  }
  return gecmis;
}

function dogumBul(ust, git, kayitlar, simdi, sonYedek) {
  const oku = (alanlar) => alanlar.map((a) => tarihCoz(ust[a], simdi)).filter((x) => x !== null);
  const [baslik] = oku(DOGUM_ALANI);
  const adaylar = [];
  if (baslik !== undefined) adaylar.push([baslik, 'baslik']);
  if (git) adaylar.push([git.ilk, 'git']);
  if (kayitlar.length) adaylar.push([Math.min(...kayitlar), 'kayit']);
  const hareket = [...oku(DEGISIM_ALANI), ...(git?.degisim ?? []), ...kayitlar];
  if (!adaylar.length) {
    // Değişim tarihi doğumu söylemez, ama notun o gün var olduğunu kanıtlar.
    if (!hareket.length) return { t: null, tur: null, kaynak: null, olaylar: [] };
    adaylar.push([Math.min(...hareket), 'baslik']);
  }
  const [t, kaynak] = adaylar.reduce((a, b) => (b[0] < a[0] ? b : a));
  let tur = 'engec';
  if (kaynak === 'baslik' && baslik === t) tur = 'kesin';
  else {
    // Alt sınır: notun henüz olmadığı son yedek. Git'te hiç yoksa son yedekten sonra doğmuştur.
    const alt = git ? git.alt : sonYedek;
    if (alt && t > alt && t - alt <= 36 * SAAT) tur = 'gun';
  }
  return { t, tur, kaynak, olaylar: [...new Set(hareket.filter((h) => h > t && h <= simdi))].sort((a, b) => a - b) };
}

const BAG = /!?\[\[([^\]\n]+)\]\]|\[([^\]\n]*)\]\(<?([^)>\n]+\.md)(?:#[^)>\n]*)?>?\)/gi;

export function haritaKur(kaynak, { git = '', simdi = Date.now(), alanAdlari = {} } = {}) {
  const hepsi = [];
  const kayitDosyalari = [];
  for (const ham of kaynak.dosyalar()) {
    const yol = yolSade(ham);
    const metin = kaynak.oku(ham);
    const b = metin === null ? { durum: 'bozuk', ciftler: [], ust: {}, govde: '' } : baslikOku(metin);
    let durum = gorunurluk(yol, b);
    const atlandi = atla(yol) || b.ust.generated === true;
    if (yol.startsWith('receipts/')) { if (durum === 'acik') kayitDosyalari.push(b); continue; }
    const govde = b.govde.replace(/<!--[\s\S]*?-->/g, '');
    const h1 = govde.match(/^#\s+(.+)$/m)?.[1].replace(/[*_`]/g, '').trim();
    const ust = b.ust;
    const ad = (typeof ust.title === 'string' && ust.title.trim()) || h1 || govdeAdi(yol);
    const takma = [ust.aliases, ust.alias].flat().filter((x) => typeof x === 'string' && x.trim());
    hepsi.push({ yol, id: kimlik(yol), ust, govde, ad, takma, durum, atlandi, yazili: gorunurlukYazili(b) });
  }

  // Gizli ve belirsiz notların adları: bunlar hiçbir metinde görünmemeli.
  const sakli = hepsi.filter((n) => n.durum === 'gizli' || (n.durum === 'belirsiz' && !n.atlandi));
  const suzgec = adSuzgeci(sakli.flatMap((n) => [n.yol, n.yol.replace(/\.md$/i, ''), govdeAdi(n.yol), n.ad, ...n.takma]));

  let belirsiz = 0;
  const notlar = [];
  for (const n of hepsi) {
    if (n.atlandi || n.durum === 'gizli') continue;
    // Kendi adı gizli bir notun adını taşıyorsa göstermek onu ele verir.
    if (n.durum === 'belirsiz' || suzgec.acikAd(n.yol) || suzgec.acikAd(n.ad)) { belirsiz++; n.durum = 'belirsiz'; continue; }
    notlar.push(n);
  }

  // Ad → not dizini. Bir ad hem görünür hem saklı nota uyuyorsa saklı sayılır.
  const dizin = new Map();
  const ekle = (ad, n) => { const a = adSade(ad); if (!dizin.has(a)) dizin.set(a, new Set()); dizin.get(a).add(n); };
  for (const n of hepsi) {
    const govdesiz = n.yol.replace(/\.md$/i, '');
    const p = govdesiz.split('/');
    for (let i = 0; i < p.length; i++) ekle(p.slice(i).join('/'), n);
  }
  for (const n of hepsi) for (const ad of [n.ad, ...n.takma]) { if (!dizin.has(adSade(ad))) ekle(ad, n); else if (n.durum !== 'acik') ekle(ad, n); }

  const coz = (hedef) => {
    let h = hedef;
    try { h = decodeURIComponent(hedef); } catch { /* yüzde işareti düz metin */ }
    h = h.split(/[#^]/)[0].replace(/\.md$/i, '').replace(/^(\.{0,2}\/)+/, '');
    const adaylar = [...(dizin.get(adSade(h)) ?? [])];
    if (adaylar.some((n) => n.durum !== 'acik')) return 'sakli';
    return adaylar.find((n) => !n.atlandi) ?? null;
  };

  const sira = new Map(notlar.map((n, i) => [n, i]));
  const baglar = new Map();
  for (const n of notlar) n.temiz = temizle(n, coz, suzgec, (o) => {
    if (o === n) return;
    const [a, b] = [sira.get(n), sira.get(o)];
    const k = `${Math.min(a, b)}-${Math.max(a, b)}`;
    const v = baglar.get(k) ?? { a: Math.min(a, b), b: Math.max(a, b), sayi: 0 };
    v.sayi++;
    baglar.set(k, v);
  });

  // İş kayıtları: dokunduğu notun hareketi. Metni ancak bütün dayanakları görünürse gösterilir.
  const yollar = new Map(hepsi.map((n) => [n.yol, n]));
  const kayitlar = new Map(notlar.map((n) => [n.yol, []]));
  for (const k of kayitDosyalari) {
    const t = tarihCoz(k.ust.created_at, simdi);
    const refs = Array.isArray(k.ust.refs) ? k.ust.refs.filter((r) => typeof r === 'string').map(yolSade) : [];
    if (t === null) continue;
    const guvenli = refs.every((r) => !/\.md$/i.test(r) || yollar.get(r)?.durum === 'acik')
      && !suzgec.satir(k.govde) && ![...k.govde.matchAll(BAG)].some((m) => coz((m[1] ?? m[3]).split('|')[0]) === 'sakli');
    for (const r of new Set(refs)) kayitlar.get(r)?.push({ t, metin: guvenli ? k.govde.trim().slice(0, 600) : null });
  }

  const gecmis = gitCoz(git);
  const alanlar = new Map();
  const dugumler = notlar.map((n) => {
    const kendi = kayitlar.get(n.yol).sort((a, b) => b.t - a.t);
    const d = dogumBul(n.ust, gecmis.get(n.yol), kendi.map((k) => k.t), simdi, gecmis.sonYedek);
    const [alan, ham] = alanBul(n.yol, n.ust);
    const kayit = alanlar.get(alan) ?? alanlar.set(alan, { ham, sayi: 0 }).get(alan);
    kayit.sayi++;
    return {
      id: n.id, yol: n.yol, ad: n.ad, alan, metin: n.temiz, takma: n.takma.filter((t) => !suzgec.satir(t)),
      yazili: n.yazili, dogum: d.t, tur: d.tur, kaynak: d.kaynak, olaylar: d.olaylar, son: d.olaylar.at(-1) ?? d.t,
      kayitlar: kendi.filter((k) => k.metin).slice(0, 12), derece: 0,
    };
  });
  const baglantilar = [...baglar.values()];
  for (const b of baglantilar) { dugumler[b.a].derece++; dugumler[b.b].derece++; }
  // Dizin notu: çok sayıda notu yalnız listeleyen not. Bağları haritayı yumağa çevirir, odakta gösterilir.
  const esik = Math.max(12, dugumler.length * 0.3);
  for (const d of dugumler) d.dizin = d.derece >= esik || /(^|\/)(index|moc|dizin)\.md$/i.test(d.yol);

  return {
    notlar: dugumler,
    baglar: baglantilar,
    alanlar: [...alanlar].map(([id, k]) => ({ id, ad: alanEtiketi(id, k.ham, alanAdlari), sayi: k.sayi })).sort((a, b) => b.sayi - a.sayi || a.ad.localeCompare(b.ad, 'tr')),
    sayim: {
      gosterilen: dugumler.length, belirsiz,
      tarihsiz: dugumler.filter((d) => d.dogum === null).length,
      yazilmamis: dugumler.filter((d) => !d.yazili).length,
    },
  };
}

/** Gizli nota değinen satırları (başlıksa bölümü) atar, kalan bağları `[[@kimlik|metin]]` yapar. */
function temizle(not, coz, suzgec, bagEkle) {
  const cikti = [];
  let atlanan = 0;
  for (const satir of not.govde.split('\n')) {
    const baslik = satir.match(/^(#{1,6})\s/);
    if (atlanan && baslik && baslik[1].length <= atlanan) atlanan = 0;
    if (atlanan) continue;
    const hedefler = [...satir.matchAll(BAG)].map((m) => coz((m[1] ?? m[3]).split('|')[0].trim()));
    const kendiAdi = baslik?.[1].length === 1 && satir.includes(not.ad);
    if (hedefler.includes('sakli') || (kendiAdi ? suzgec.acikAd(satir) : suzgec.satir(satir))) {
      if (baslik && baslik[1].length > 1) atlanan = baslik[1].length;
      continue;
    }
    cikti.push(satir.replace(BAG, (tam, ic, mdMetin, mdHedef) => {
      const [hedef, ...etiket] = (ic ?? mdHedef).split('|');
      const n = coz(hedef.trim());
      const metin = etiket.join('|').trim() || mdMetin || n?.ad || govdeAdi(hedef.split('#')[0].trim()) || hedef;
      if (!n) return metin;
      bagEkle(n);
      return `[[@${n.id}|${metin.replace(/[[\]|]/g, ' ')}]]`;
    }));
  }
  return cikti.join('\n').trim();
}
