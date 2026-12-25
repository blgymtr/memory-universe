import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { geciciKasa, ozet, not } from './yardim.mjs';
import { gitGecmisi } from '../src/baslat.mjs';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');

test('kasa okuyan dosyada yazma işlevi yok', () => {
  const k = readFileSync(join(kok, 'src/kaynak.mjs'), 'utf8');
  assert.match(k, /import \{ readdirSync, openSync, readSync, fstatSync, closeSync \} from 'node:fs'/);
  assert.equal(k.match(/openSync\(/g).length, 1);
  assert.match(k, /openSync\(yol, 'r'\)/);
  for (const d of ['okuyucu.mjs', 'gizlilik.mjs', 'oneri.mjs', 'demo.mjs']) assert.doesNotMatch(readFileSync(join(kok, 'src', d), 'utf8'), /node:fs|child_process|node:net|fetch\(/, d);
});

/** Gerçek süreci, gerçek izin bayraklarıyla açar; bütün uçları dolaşır; kapatır. */
async function turAt(kasa) {
  const veri = mkdtempSync(join(tmpdir(), 'evren-veri-'));
  const port = 20000 + Math.floor(Math.random() * 20000), adres = `http://127.0.0.1:${port}`;
  const s = spawn(process.execPath, ['--permission', `--allow-fs-read=${kok}`, `--allow-fs-read=${kasa}`, `--allow-fs-write=${veri}`, join(kok, 'src/calistir.mjs')], { stdio: ['pipe', 'ignore', 'inherit'] });
  const cikis = new Promise((ok) => s.on('exit', ok));
  s.stdin.end(JSON.stringify({ kasa, git: gitGecmisi(kasa), port }));
  try {
    let h;
    for (let i = 0; i < 80 && !h; i++) h = await fetch(`${adres}/api/harita`).then((y) => y.json()).catch(() => new Promise((ok) => setTimeout(ok, 50)));
    assert.ok(h?.notlar.length);
    for (const n of h.notlar) assert.equal((await fetch(`${adres}/api/not?id=${n.id}`)).status, 200);
    await fetch(`${adres}/api/ara?q=not`);
    await fetch(`${adres}/api/kapat`, { method: 'POST', headers: { 'x-hafiza': '1' } });
    assert.equal(await cikis, 0);
    return h;
  } finally { s.kill(); rmSync(veri, { recursive: true, force: true }); }
}

test('uydurma kasa: önce ve sonra aynı özet, git klasörü dahil', async () => {
  const { kok: kasa, sil } = geciciKasa({ 'notes/a/bir.md': not({ visibility: 'internal' }, '# Bir\n[[iki]]'), 'notes/a/iki.md': '# İki', 'notes/a/sir.md': not({ visibility: 'private' }, '# Sır') });
  try {
    const git = (...a) => execFileSync('git', ['-C', kasa, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'ignore' });
    git('init', '-q'); git('add', '-A'); git('commit', '-qm', 'ilk');
    const once = ozet(kasa);
    const h = await turAt(kasa);
    assert.equal(h.notlar.length, 2);
    assert.ok(h.notlar.every((n) => n.dogum !== null && n.tur === 'engec'), 'git tarihleri okundu');
    assert.deepEqual(ozet(kasa), once);
  } finally { sil(); }
});

test('izin kipi: süreç istese bile kasaya yazamaz', () => {
  const { kok: kasa, sil } = geciciKasa({ 'notes/a/bir.md': '# Bir' });
  try {
    const kod = `const f=require('fs');let n=0;for(const is of [()=>f.writeFileSync(${JSON.stringify(join(kasa, 'x.md'))},'x'),()=>f.appendFileSync(${JSON.stringify(join(kasa, 'notes/a/bir.md'))},'x'),()=>f.rmSync(${JSON.stringify(join(kasa, 'notes/a/bir.md'))})]){try{is()}catch(e){if(e.code==='ERR_ACCESS_DENIED')n++}}process.exit(n)`;
    assert.equal(spawnSync(process.execPath, ['--permission', `--allow-fs-read=${kasa}`, '-e', kod]).status, 3);
    assert.equal(readFileSync(join(kasa, 'notes/a/bir.md'), 'utf8'), '# Bir');
  } finally { sil(); }
});

// Gerçek kasa: yalnız özet ve sayı karşılaştırılır, hiçbir içerik yazdırılmaz.
let ayar = {};
try { ayar = JSON.parse(readFileSync(join(kok, 'ayar.json'), 'utf8')); } catch { /* ayar yoksa test atlanır */ }
const gercek = ayar.kasa ?? '';
test('gerçek kasa: önce ve sonra aynı özet', { skip: !existsSync(gercek) && 'ayar.json içinde kasa yok' }, async (t) => {
  // Başka bir program o sırada yazarsa ölçüm geçersizdir; iki kez daha denenir.
  for (let i = 0; ; i++) {
    const once = ozet(gercek);
    await turAt(gercek);
    const sonra = ozet(gercek);
    t.diagnostic(`${once.sayi} dosya, özet ${once.ozet.slice(0, 16)} → ${sonra.ozet.slice(0, 16)}`);
    if (once.ozet === sonra.ozet) return;
    if (i === 2) assert.deepEqual(sonra, once);
  }
});
