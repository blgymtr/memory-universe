// Not başlığını okur ve notun görünürlüğüne karar verir.
// Kural: şüphe varsa not dışarıda kalır.

const HARF = { ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', ı: 'i', â: 'a', î: 'i', û: 'u' };

/** Türkçe harfleri ve büyük/küçük farkını eritir: "SAĞLIK", "Sağlık", "saglik" aynı olur. */
export function sadelestir(metin) {
  return String(metin).normalize('NFC')
    .replace(/[İI]/g, 'i').toLowerCase().replace(/\u0307/g, '')
    .replace(/[şğüöçıâîû]/g, (h) => HARF[h]);
}

/** Ad karşılaştırması için: tire, alt çizgi ve boşluk da aynı sayılır. */
export const adSade = (metin) => sadelestir(metin).replace(/[-_\s]+/g, ' ').trim();

const GECERLI = new Set(['public', 'internal', 'private']);
const GIZLI_ANAHTAR = new Set(['private', 'gizli']);
const HAYIR = new Set(['', 'false', 'no', 'n', 'off', '0', 'hayir', 'yok', 'yanlis']);
const HASSAS_KLASOR = /^(?:(?:kasa|sifre|parola|kimlik|kimlig|finans|finansal|musteri|vergi|fatura|maas|ozel|gizli|gizlilik)(?:ler|lar)?(?:i|im|in|imiz|leri|lari)?|(?:private|secret|password|credential)s?)$/;

function yamlDeger(ham) {
  let d = ham.trim();
  const tirnak = d.match(/^(["'])(.*)\1$/);
  if (tirnak) return tirnak[2];
  d = d.replace(/\s+#.*$/, '').trim();
  if (d.startsWith('[') && d.endsWith(']')) {
    return d.slice(1, -1).split(',').map((p) => yamlDeger(p)).filter((p) => p !== '');
  }
  if (/^(true|false)$/i.test(d)) return d.toLowerCase() === 'true';
  return d;
}

/** Basit YAML: üst düzey anahtarlar ve düz listeler. İç içe alanlar atlanır. */
function yamlOku(metin) {
  const ciftler = [];
  let liste = null;
  for (const satir of metin.split('\n')) {
    if (!satir.trim() || /^\s*#/.test(satir)) continue;
    const oge = satir.match(/^\s*-\s+(.*)$/);
    if (oge && liste) { liste.push(yamlDeger(oge[1])); continue; }
    if (/^\s/.test(satir)) continue;
    const m = satir.match(/^(?:"([^"]+)"|'([^']+)'|([^:#\s][^:]*?))\s*:(?:\s+(.*)|)$/);
    if (!m) return null;
    const anahtar = m[1] ?? m[2] ?? m[3];
    if (m[4] === undefined || m[4].trim() === '') {
      liste = [];
      ciftler.push([anahtar, liste]);
    } else {
      liste = null;
      ciftler.push([anahtar, yamlDeger(m[4])]);
    }
  }
  return ciftler;
}

/**
 * @returns {{durum:'yok'|'tamam'|'bozuk', ciftler:Array, ust:object, govde:string}}
 * `ciftler` yinelenen anahtarları korur; JSON.parse onları sessizce ezer.
 */
export function baslikOku(ham) {
  const metin = ham.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!/^---[ \t]*\n/.test(metin)) return { durum: 'yok', ciftler: [], ust: {}, govde: metin };
  const son = metin.slice(4).search(/^---[ \t]*$/m);
  const bozuk = { durum: 'bozuk', ciftler: [], ust: {}, govde: '' };
  if (son < 0) return bozuk;
  const ilk = metin.indexOf('\n') + 1;
  const kapanis = metin.slice(ilk).search(/^---[ \t]*$/m);
  const ic = metin.slice(ilk, ilk + kapanis);
  const govde = metin.slice(ilk + kapanis).replace(/^---[ \t]*\n?/, '');
  let ciftler;
  if (/^\s*\{/.test(ic)) {
    let nesne;
    try { nesne = JSON.parse(ic); } catch { return bozuk; }
    ciftler = Object.entries(nesne);
    // Aynı JSON'da birden çok görünürlük satırı varsa hepsini gör.
    const gorunurluk = [...ic.matchAll(/"((?:[^"\\]|\\.)+)"\s*:\s*("(?:[^"\\]|\\.)*"|[\w.+-]+)/g)]
      .map((m) => { try { return [JSON.parse(`"${m[1]}"`), JSON.parse(m[2])]; } catch { return null; } })
      .filter((c) => c && (sadelestir(c[0]).trim() === 'visibility' || GIZLI_ANAHTAR.has(sadelestir(c[0]).trim())));
    ciftler = ciftler.concat(gorunurluk);
  } else {
    ciftler = yamlOku(ic);
    if (!ciftler) return bozuk;
  }
  return { durum: 'tamam', ciftler, ust: Object.fromEntries(ciftler), govde };
}

/**
 * Kasanın kendi motoruyla aynı kural, belirsizlikte daha katı.
 * @returns {'acik'|'gizli'|'belirsiz'}
 */
export function gorunurluk(yol, baslik) {
  const parcalar = yol.split('/').slice(0, -1);
  if (parcalar.some((p) => (sadelestir(p).match(/[a-z]+/g) ?? []).some((k) => HASSAS_KLASOR.test(k)))) return 'belirsiz';
  if (baslik.durum === 'bozuk') return 'belirsiz';

  const degerler = new Set();
  let taninmayan = false;
  for (const [anahtar, deger] of baslik.ciftler) {
    const a = sadelestir(anahtar).trim();
    if (a === 'visibility') {
      const d = typeof deger === 'string' ? sadelestir(deger).trim() : null;
      if (d && GECERLI.has(d)) degerler.add(d); else taninmayan = true;
    } else if (GIZLI_ANAHTAR.has(a)) {
      if (!(deger === false || deger === null || HAYIR.has(sadelestir(deger).trim()))) return 'gizli';
    } else if (a === 'tags' || a === 'tag') {
      const ogeler = Array.isArray(deger) ? deger : String(deger ?? '').split(/[,\s]+/);
      if (ogeler.some((o) => /^#?(private|gizli)(\/|$)/.test(sadelestir(o).trim()))) return 'gizli';
    }
  }
  if (degerler.has('private')) return 'gizli';
  if (taninmayan || degerler.size > 1) return 'belirsiz';

  // Başlık yanlış yere yazılmış olabilir: gövdede gizlilik işareti varsa karar verme, dışarıda bırak.
  const bas = baslik.govde.split('\n').slice(0, 20).join('\n');
  if (/^\s*["']?(visibility|private|gizli)["']?\s*:/m.test(sadelestir(bas))) return 'belirsiz';
  if (/(^|\s)#(private|gizli)(?=[\s/]|$)/.test(sadelestir(baslik.govde))) return 'belirsiz';
  return 'acik';
}

export const gorunurlukYazili = (baslik) => baslik.ciftler.some(([a]) => sadelestir(a).trim() === 'visibility');

/** Gizli ve belirsiz notların adlarını tanıyan süzgeç. */
export function adSuzgeci(adlar) {
  const cok = new Set();
  const tek = new Set();
  for (const ad of adlar) {
    const a = adSade(ad);
    if (a.length < 3) continue;
    (/[ /]/.test(a) ? cok : tek).add(a);
  }
  const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const cokRe = cok.size ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...cok].map(kacis).join('|')})`, 'u') : null;
  return {
    /** Birden çok sözcüklü ad ya da dosya yolu geçiyor mu? */
    acikAd: (metin) => !!cokRe?.test(adSade(metin)),
    /** Herhangi bir ad, tek sözcük bile olsa geçiyor mu? */
    satir(metin) {
      const s = adSade(metin);
      if (cokRe?.test(s)) return true;
      return tek.size > 0 && (s.match(/[\p{L}\p{N}]+/gu) ?? []).some((k) => tek.has(k));
    },
  };
}
