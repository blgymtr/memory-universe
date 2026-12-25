// Yerel sunucu. Yalnız 127.0.0.1, dışarıya istek yok, kasaya yazma yok.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { haritaKur } from './okuyucu.mjs';
import { oneriBul } from './oneri.mjs';
import { adSade } from './gizlilik.mjs';

export const UYGULAMA = 'memory-universe';
const KAMU = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const SAYFA = {
  '/': ['index.html', 'text/html'], '/stil.css': ['stil.css', 'text/css'],
  '/uygulama.js': ['uygulama.js', 'text/javascript'], '/sahne.js': ['sahne.js', 'text/javascript'],
  '/yerlesim.js': ['yerlesim.js', 'text/javascript'], '/metin.js': ['metin.js', 'text/javascript'],
  '/simge.svg': ['simge.svg', 'image/svg+xml'],
};
const BASLIKLAR = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
};

/** Öneri kararları. Dosyada yalnız kimlik özetleri durur, not adı durmaz. */
function kararDefteri(dosya) {
  let kararlar = {};
  try {
    const o = JSON.parse(readFileSync(dosya, 'utf8'));
    for (const [k, v] of Object.entries(o)) if (/^[0-9a-f]{12}~[0-9a-f]{12}$/.test(k) && (v === 'kabul' || v === 'ret')) kararlar[k] = v;
  } catch { /* ilk açılış */ }
  return {
    al: () => kararlar,
    yaz(id, karar) {
      kararlar = { ...kararlar };
      if (karar) kararlar[id] = karar; else delete kararlar[id];
      mkdirSync(dirname(dosya), { recursive: true });
      writeFileSync(`${dosya}.gecici`, JSON.stringify(kararlar, null, 1));
      renameSync(`${dosya}.gecici`, dosya);
    },
  };
}

export function sunucuKur({ kaynak, git = '', alanAdlari = {}, kararDosyasi, demo = false, bostaKapat = 0, kapaninca = () => {}, simdi = () => Date.now() }) {
  const defter = kararDefteri(kararDosyasi);
  let harita = null, kurulus = 0;
  const kur = () => {
    harita = haritaKur(kaynak, { git, alanAdlari, simdi: simdi() });
    harita.oneriler = oneriBul(harita);
    harita.kimlikler = new Map(harita.notlar.map((n, i) => [n.id, i]));
    harita.aranan = harita.notlar.map((n) => ({ ad: adSade([n.ad, ...n.takma].join(' ')), metin: adSade(n.metin.replace(/\[\[@\w+\|([^\]]*)\]\]/g, '$1')) }));
    kurulus = Date.now();
    return harita;
  };
  // Not bu arada gizlenmiş olabilir: eski haritadan metin verilmez.
  const taze = () => (harita && Date.now() - kurulus < 3000 ? harita : kur());

  const acik = new Set();
  let bosSay = 0;
  const bekci = bostaKapat ? setInterval(() => {
    bosSay = acik.size ? 0 : bosSay + 1; // tık sayılır, saat değil: uyku sayfayı düşürmesin
    if (bosSay * 15e3 >= bostaKapat) kapat();
  }, 15e3) : null;

  const oneriDokumu = (h) => {
    const k = defter.al();
    const liste = h.oneriler.map((o) => ({ ...o, durum: k[o.id] ?? null }));
    // Kabul edilmiş ama artık önerilmeyen bağ da haritada kalır.
    const var_ = new Set(liste.map((o) => o.id));
    for (const [id, durum] of Object.entries(k)) {
      const [a, b] = id.split('~').map((x) => h.kimlikler.get(x));
      if (durum === 'kabul' && !var_.has(id) && a !== undefined && b !== undefined) liste.push({ id, a, b, puan: null, ortak: [], durum });
    }
    return liste;
  };

  const ucler = {
    'GET /api/durum': () => ({ uygulama: UYGULAMA, demo }),
    'GET /api/harita': () => {
      const h = kur();
      return {
        demo, simdi: simdi(), sayim: h.sayim, alanlar: h.alanlar,
        baglar: h.baglar.map((b) => [b.a, b.b, b.sayi]), oneriler: oneriDokumu(h),
        notlar: h.notlar.map(({ metin, kayitlar, yol, takma, ...n }) => n),
      };
    },
    'GET /api/not': (u) => {
      const h = taze();
      const n = h.notlar[h.kimlikler.get(u.searchParams.get('id'))];
      return n ? { id: n.id, yol: n.yol, metin: n.metin, kayitlar: n.kayitlar } : null;
    },
    'GET /api/ara': (u) => {
      const h = taze();
      const parcalar = adSade((u.searchParams.get('q') ?? '').slice(0, 200)).split(' ').filter(Boolean);
      if (!parcalar.length) return { sonuc: [] };
      const sonuc = [];
      h.aranan.forEach((a, i) => {
        let puan = 0;
        for (const p of parcalar) {
          const ad = a.ad.indexOf(p), metin = a.metin.indexOf(p);
          if (ad < 0 && metin < 0) return;
          puan += ad === 0 ? 12 : ad > 0 ? (a.ad[ad - 1] === ' ' ? 9 : 5) : 0;
          puan += metin >= 0 ? 1 + Math.min(2, a.metin.split(p).length / 6) : 0;
        }
        const n = h.notlar[i];
        // adSade uzunluğu değiştirebilir; alıntı satır satır aranır.
        const satir = n.metin.replace(/\[\[@\w+\|([^\]]*)\]\]/g, '$1').split('\n').find((s) => !s.startsWith('# ') && adSade(s).includes(parcalar[0]));
        sonuc.push({ id: n.id, puan, alinti: satir ? satir.replace(/^[#>\-*\s]+/, '').replace(/[*_`]/g, '').slice(0, 140) : '' });
      });
      return { sonuc: sonuc.sort((a, b) => b.puan - a.puan).slice(0, 40) };
    },
    'POST /api/oneri': (u, govde) => {
      const h = taze();
      const { id, karar } = govde;
      if (![null, 'kabul', 'ret'].includes(karar) || typeof id !== 'string') return null;
      if (!oneriDokumu(h).some((o) => o.id === id)) return null;
      defter.yaz(id, karar);
      return { tamam: true };
    },
    'POST /api/kapat': () => { setTimeout(kapat, 50); return { tamam: true }; },
  };

  const sunucu = createServer(async (istek, yanit) => {
    const port = sunucu.address()?.port;
    const evler = [`127.0.0.1:${port}`, `localhost:${port}`];
    const bitir = (kod, tur, veri) => { yanit.writeHead(kod, { ...BASLIKLAR, 'Content-Type': `${tur}; charset=utf-8` }); yanit.end(veri); };
    const json = (kod, o) => bitir(kod, 'application/json', JSON.stringify(o));
    try {
      // Başka bir sitenin bu adrese yönlendirilmesini (DNS oyunu) ve oradan istek atılmasını engeller.
      if (!evler.includes(istek.headers.host)) return json(403, { hata: 'yasak' });
      const koken = istek.headers.origin;
      if (koken && !evler.some((e) => koken === `http://${e}`)) return json(403, { hata: 'yasak' });
      const u = new URL(istek.url, `http://${evler[0]}`);
      if (istek.method === 'GET' && SAYFA[u.pathname]) {
        const [dosya, tur] = SAYFA[u.pathname];
        return bitir(200, tur, readFileSync(join(KAMU, dosya)));
      }
      if (istek.method === 'GET' && u.pathname === '/api/canli') {
        yanit.writeHead(200, { ...BASLIKLAR, 'Content-Type': 'text/event-stream' });
        yanit.write('retry: 2000\n\n: var\n\n');
        acik.add(yanit);
        yanit.on('close', () => acik.delete(yanit));
        return;
      }
      const uc = ucler[`${istek.method} ${u.pathname}`];
      if (!uc) return json(404, { hata: 'yok' });
      let govde = {};
      if (istek.method === 'POST') {
        // Düz form gönderimi bu başlığı ekleyemez; yabancı sayfa eklerse tarayıcı önce izin sorar.
        if (istek.headers['x-hafiza'] !== '1') return json(403, { hata: 'yasak' });
        let ham = '';
        for await (const p of istek) { ham += p; if (ham.length > 4096) return json(413, { hata: 'uzun' }); }
        govde = JSON.parse(ham || '{}') ?? {};
      }
      const sonuc = uc(u, govde);
      return sonuc ? json(200, sonuc) : json(404, { hata: 'yok' });
    } catch (e) {
      console.error('İstek işlenemedi:', e?.code ?? e?.name);
      if (!yanit.headersSent) json(500, { hata: 'islenemedi' });
    }
  });
  function kapat() {
    clearInterval(bekci);
    for (const y of acik) y.end();
    sunucu.close(() => kapaninca());
    sunucu.closeAllConnections();
  }
  return { sunucu, kapat, ac: (port) => new Promise((ok, hata) => { sunucu.once('error', hata); sunucu.listen(port, '127.0.0.1', () => ok(sunucu.address().port)); }) };
}
