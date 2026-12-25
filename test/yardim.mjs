import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { bellekKaynagi } from '../src/kaynak.mjs';
import { haritaKur } from '../src/okuyucu.mjs';

export const SIMDI = Date.parse('2026-06-30T12:00:00Z');
export const not = (ust, govde) => `---\n${typeof ust === 'string' ? ust : JSON.stringify(ust, null, 2)}\n---\n${govde}`;
export const kur = (dosyalar, ek) => haritaKur(bellekKaynagi(Object.entries(dosyalar).map(([yol, metin]) => ({ yol, metin }))), { simdi: SIMDI, ...ek });
export const adlar = (h) => h.notlar.map((n) => n.ad).sort();

export function geciciKasa(dosyalar) {
  const kok = mkdtempSync(join(tmpdir(), 'evren-test-'));
  for (const [yol, metin] of Object.entries(dosyalar)) { mkdirSync(join(kok, dirname(yol)), { recursive: true }); writeFileSync(join(kok, yol), metin); }
  return { kok, sil: () => rmSync(kok, { recursive: true, force: true }) };
}

/** Klasörün tam özeti: her dosyanın yolu ve içeriği. */
export function ozet(kok) {
  const h = createHash('sha256');
  let sayi = 0;
  (function gez(g) {
    for (const d of readdirSync(join(kok, g), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const yol = join(g, d.name);
      h.update(`${yol}\0`);
      if (d.isDirectory()) gez(yol);
      else if (d.isFile()) { h.update(createHash('sha256').update(readFileSync(join(kok, yol))).digest()); sayi++; }
    }
  })('');
  return { ozet: h.digest('hex'), sayi };
}
