// İzin kipinde çalışan süreç. Git geçmişini başlatıcı standart girdiden verir.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sunucuKur } from './sunucu.mjs';
import { diskKaynagi, bellekKaynagi } from './kaynak.mjs';

const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
let ham = '';
for await (const p of process.stdin.setEncoding('utf8')) ham += p;
const { kasa, git, port, demo, adet, alanAdlari } = JSON.parse(ham);

let kaynak;
if (demo) {
  const d = await import('./demo.mjs');
  kaynak = bellekKaynagi(adet ? d.buyukKasa(adet) : d.demoKasasi());
} else kaynak = diskKaynagi(kasa);

const s = sunucuKur({
  kaynak, git, demo, alanAdlari, bostaKapat: 10 * 60e3, kapaninca: () => process.exit(0),
  kararDosyasi: join(kok, 'veri', demo ? 'demo-oneriler.json' : 'oneriler.json'),
});
try { await s.ac(port); } catch (e) { process.exit(e.code === 'EADDRINUSE' ? 3 : 1); }
