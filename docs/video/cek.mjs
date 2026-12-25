// Tanıtım videosunu çeker: demo sunucusu + başsız Edge + ffmpeg. Gerçek kasaya hiç bakmaz.
//   node docs/video/cek.mjs                      docs/tanitim.mp4 üretir
//   node docs/video/cek.mjs --kare=1,4.5,12      yalnız bu saniyelerin PNG'lerini alır
//   --kol=4          aynı anda kaç tarayıcı çeksin; her kol baştan sarar, yalnız kendi karelerini alır
//   --cikti=klasor   ara dosyaların yeri (varsayılan: sistemin geçici klasörü)
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const burasi = dirname(fileURLToPath(import.meta.url)), kok = join(burasi, '..', '..');
const sec = Object.fromEntries(process.argv.slice(2).map((s) => s.replace(/^--/, '').split('=')));
const FPS = 60, SURE = 30, DEMO = 'http://127.0.0.1:7374', BUYUK_PORT = 7375, CDP = 9333;
const kareler = sec.kare ? new Set(sec.kare.split(',').map((s) => Math.round(Number(s) * FPS))) : null;
const KOL = kareler ? 1 : Number(sec.kol ?? 4);
const EDGE = sec.edge ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const cikti = sec.cikti ?? mkdtempSync(join(tmpdir(), 'tanitim-'));
mkdirSync(cikti, { recursive: true });
const bekle = (ms) => new Promise((ok) => setTimeout(ok, ms));
const dene = async (is, kac = 100) => { for (let i = 0; ; i++) { try { return await is(); } catch (e) { if (i >= kac) throw e; await bekle(100); } } };

// Demo sunucusu ve 2000 notluk yük kasası (ikisi de uydurma).
execFileSync(process.execPath, [join(kok, 'src/baslat.mjs'), '--demo', '--sessiz'], { stdio: 'inherit' });
const buyukSunucu = spawn(process.execPath, ['--permission', `--allow-fs-read=${kok}`, join(kok, 'src/calistir.mjs')], { stdio: ['pipe', 'ignore', 'inherit'] });
buyukSunucu.stdin.end(JSON.stringify({ kasa: '', git: '', port: BUYUK_PORT, demo: true, adet: 2000 }));
const buyuk = await dene(async () => (await fetch(`http://127.0.0.1:${BUYUK_PORT}/api/harita`)).text());
buyukSunucu.kill();

// Önceki çekimin kararlarını geri al: öneri her seferinde kesik çizgiyle başlasın.
const oneriSil = async () => {
  for (const o of (await (await fetch(`${DEMO}/api/harita`)).json()).oneriler) if (o.durum) await fetch(`${DEMO}/api/oneri`, { method: 'POST', headers: { 'x-hafiza': '1' }, body: JSON.stringify({ id: o.id, karar: null }) });
};
await oneriSil();

async function kol(kolNo) {
  const ilkKare = Math.round(FPS * SURE * kolNo / KOL), sonKare = kareler ? Math.max(...kareler) : Math.round(FPS * SURE * (kolNo + 1) / KOL) - 1;
  const kapi = CDP + kolNo, ham = join(cikti, `ham${kolNo}.mkv`);
  const profil = mkdtempSync(join(tmpdir(), 'tanitim-edge-'));
  const edge = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${kapi}`, `--user-data-dir=${profil}`, '--no-first-run', '--disable-extensions', '--disable-background-networking', '--hide-scrollbars', '--lang=tr', '--force-color-profile=srgb', '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
  const hedef = await dene(async () => (await (await fetch(`http://127.0.0.1:${kapi}/json`)).json()).find((x) => x.type === 'page') ?? Promise.reject(new Error('sayfa yok')));
  const ws = new WebSocket(hedef.webSocketDebuggerUrl);
  await new Promise((ok) => { ws.onopen = ok; });
  let no = 0;
  const bekleyen = new Map(), ag = { ic: 0, dis: 0 };
  ws.onmessage = (m) => {
    const o = JSON.parse(m.data);
    if (o.id) { const b = bekleyen.get(o.id); bekleyen.delete(o.id); if (o.error) b.hata(new Error(o.error.message)); else b.ok(o.result); }
    // Sayfanın yaptığı her istek sayılır; videodaki sayı buradan gelir.
    if (o.method === 'Network.requestWillBeSent') ag[new URL(o.params.request.url).hostname === '127.0.0.1' ? 'ic' : 'dis']++;
  };
  const cdp = (method, params = {}) => new Promise((ok, hata) => { bekleyen.set(++no, { ok, hata }); ws.send(JSON.stringify({ id: no, method, params })); });
  const calistir = async (kod) => {
    const r = await cdp('Runtime.evaluate', { expression: kod, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };

  try {
    await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable');
    await cdp('Page.setBypassCSP', { enabled: true }); // yalnız çekim sayfasında: üst katmanın stilleri için
    await cdp('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1.5, mobile: false });
    // İleti kutusu gerçek saatle değil, kurguyla kapansın.
    await cdp('Page.addScriptToEvaluateOnNewDocument', { source: 'const s_=window.setTimeout;window.setTimeout=(f,ms,...a)=>ms===6000?0:s_(f,ms,...a);' });
    await cdp('Page.navigate', { url: `${DEMO}/` });
    await dene(() => calistir('window.evren && evren.veri.notlar.length ? document.fonts.ready.then(() => 1) : Promise.reject(new Error("bekle"))'));
    await calistir('evren.sahne.elle = true; Object.defineProperty(window, "devicePixelRatio", { get: () => 2 }); 1'); // tuval 2 kat çizilir, yakın plan net kalır
    await calistir(`window.k_buyuk = ${buyuk}; 1`);
    await calistir(readFileSync(join(burasi, 'kurgu.js'), 'utf8'));

    const ff = kareler ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'libx264rgb', '-preset', 'ultrafast', '-qp', '0', ham], { stdio: ['pipe', 'inherit', 'inherit'] });
    const fare = (type, [x, y], ek = {}) => cdp('Input.dispatchMouseEvent', { type, x, y, ...ek });
    let basili = false;
    for (let n = 0; n <= sonKare; n++) {
      const t = n / FPS;
      await calistir(`window.k_ag = ${JSON.stringify(ag)}; 1`);
      const o = await calistir(`k_once(${t}, ${1 / FPS})`);
      if (o.fare) await fare('mouseMoved', o.fare, basili ? { buttons: 1, button: 'left' } : {});
      for (const olay of o.olaylar) {
        if (olay !== 'birak') { await fare('mousePressed', o.fare, { button: 'left', buttons: 1, clickCount: 1 }); basili = true; }
        if (olay !== 'bas') { await fare('mouseReleased', o.fare, { button: 'left', clickCount: 1 }); basili = false; }
      }
      for (const y of o.yazilar) await cdp('Input.insertText', { text: y });
      if (o.olaylar.length || o.yazilar.length) await bekle(250);
      await calistir(`k_sonra(${t}, ${1 / FPS}, ${JSON.stringify(o.k)})`);
      if (kareler ? !kareler.has(n) : n < ilkKare) continue;
      const { data } = await cdp('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
      const png = Buffer.from(data, 'base64');
      if (kareler) writeFileSync(join(cikti, `k${t.toFixed(2).padStart(5, '0')}.png`), png);
      else if (!ff.stdin.write(png)) await new Promise((ok) => ff.stdin.once('drain', ok));
    }
    console.log(`kol ${kolNo}: sayfanın istekleri ${ag.ic} yerel, ${ag.dis} dışarı`);
    if (ff) {
      ff.stdin.end();
      await new Promise((ok) => ff.on('close', ok));
    }
    return ham;
  } finally {
    await cdp('Browser.close').catch(() => {});
    ws.close(); edge.kill();
    await bekle(500);
    try { rmSync(profil, { recursive: true, force: true }); } catch { /* Edge geç kapanabilir */ }
  }
}

try {
  const hamlar = await Promise.all(Array.from({ length: KOL }, (_, i) => kol(i)));
  if (!kareler) {
    const liste = join(cikti, 'liste.txt');
    writeFileSync(liste, hamlar.map((h) => `file '${h.replaceAll('\\', '/')}'`).join('\n'));
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', liste, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', sec.crf ?? '19', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-map_metadata', '-1', join(kok, 'docs', 'tanitim.mp4')], { stdio: 'inherit' });
  }
  console.log(cikti);
} finally { await oneriSil(); }
