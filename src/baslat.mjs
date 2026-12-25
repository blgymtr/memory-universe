// Çift tıkla açılan başlatıcı: git geçmişini okur, izinli sunucuyu açar, tarayıcıyı gösterir.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const secenek = process.argv.slice(2);
const demoArg = secenek.find((s) => s.startsWith('--demo'));
const demo = !!demoArg;
const adet = Number(demoArg?.split('=')[1]) || 0;
const bekle = (ms) => new Promise((ok) => setTimeout(ok, ms));
const cik = (m) => { console.error(`\n  ${m}\n`); process.exit(1); };

let ayar = {};
const ayarDosyasi = join(kok, 'ayar.json');
if (existsSync(ayarDosyasi)) {
  try { ayar = JSON.parse(readFileSync(ayarDosyasi, 'utf8').replace(/^\uFEFF/, '')); } catch { cik('ayar.json okunamadı: geçerli JSON değil.'); }
}
const kasa = ayar.kasa;
const port = demo ? 7374 : ayar.port ?? 7373;
const adres = `http://127.0.0.1:${port}`;

/** Yalnız geçmişi okur. `--no-optional-locks`: git kasada kilit ya da dizin dosyası yazmaz. */
export function gitGecmisi(klasor) {
  if (!existsSync(join(klasor, '.git'))) return '';
  try {
    return execFileSync('git', ['--no-optional-locks', '-c', 'core.quotepath=false', '-C', klasor, 'log', '--reverse',
      '--format=@@%ct', '--name-status', '-M', '--relative', '--', '*.md'], { encoding: 'utf8', maxBuffer: 256e6, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { return ''; }
}

const durum = async () => {
  try { return await (await fetch(`${adres}/api/durum`, { signal: AbortSignal.timeout(800) })).json(); } catch { return null; }
};

async function basla() {
  if (!demo && !kasa) cik('Notlarının yerini bu klasördeki ayar.json dosyasına yaz: {"kasa": "C:/yol/notlar"}\n  Önce uydurma notlarla denemek için Demo.cmd dosyasını aç.');
  if (!demo && !existsSync(kasa)) cik(`Kasa bulunamadı: ${kasa}\n  Yerini ayar.json dosyasına yaz: {"kasa": "C:/..."}`);
  // Açık sunucu varsa yenisiyle değiştir: tarihler böylece her açılışta tazelenir.
  if ((await durum())?.uygulama === 'memory-universe') {
    await fetch(`${adres}/api/kapat`, { method: 'POST', headers: { 'x-hafiza': '1' } }).catch(() => {});
    for (let i = 0; i < 30 && await durum(); i++) await bekle(100);
  }
  const veri = join(kok, 'veri');
  mkdirSync(veri, { recursive: true });
  const surec = spawn(process.execPath, ['--permission', `--allow-fs-read=${kok}`, ...(demo ? [] : [`--allow-fs-read=${kasa}`]),
    `--allow-fs-write=${veri}`, join(kok, 'src', 'calistir.mjs')],
  { cwd: kok, detached: true, windowsHide: true, stdio: ['pipe', 'ignore', 'ignore'] });
  let kod = null;
  surec.on('exit', (k) => { kod = k ?? 1; });
  surec.stdin.end(JSON.stringify({ kasa, git: demo ? '' : gitGecmisi(kasa), port, demo, adet, alanAdlari: demo ? {} : ayar.alanAdlari }));
  for (let i = 0; i < 100; i++) {
    if (kod !== null) cik(kod === 3 ? `${port} numaralı kapı başka bir programda. ayar.json içinde "port" değiştir.` : 'Sunucu açılamadı.');
    if ((await durum())?.uygulama === 'memory-universe') {
      surec.unref();
      console.log(`  Hafıza evreni açık: ${adres}`);
      if (!secenek.includes('--sessiz')) spawn('explorer.exe', [adres], { detached: true, stdio: 'ignore' }).unref();
      setTimeout(() => process.exit(0), 300);
      return;
    }
    await bekle(100);
  }
  cik('Sunucu on saniyede yanıt vermedi.');
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].toLowerCase()) await basla();
