// Kasaya dokunan tek dosya. Yalnız okuma işlevleri içe alınır; yazma işlevi yoktur.
import { readdirSync, openSync, readSync, fstatSync, closeSync } from 'node:fs';
import { join } from 'node:path';

const EN_BUYUK = 4 * 1024 * 1024;

function baytOku(yol) {
  const d = openSync(yol, 'r');
  try {
    const boy = Math.min(fstatSync(d).size, EN_BUYUK + 1);
    const tampon = Buffer.alloc(boy);
    let n = 0;
    while (n < boy) {
      const k = readSync(d, tampon, n, boy - n, n);
      if (!k) break;
      n += k;
    }
    return tampon.subarray(0, n);
  } finally { closeSync(d); }
}

/** Diskteki kasa. Kısayol ve bağlantı klasörleri izlenmez; `.git` hiç açılmaz. */
export function diskKaynagi(kok) {
  return {
    dosyalar() {
      const cikti = [];
      const gez = (goreli) => {
        for (const g of readdirSync(join(kok, goreli), { withFileTypes: true })) {
          if (g.isSymbolicLink() || g.name === '.git' || g.name === 'node_modules') continue;
          const yol = goreli ? `${goreli}/${g.name}` : g.name;
          if (g.isDirectory()) gez(yol);
          else if (g.isFile() && /\.md$/i.test(g.name)) cikti.push(yol);
        }
      };
      gez('');
      return cikti;
    },
    /** @returns {string|null} Okunamayan ya da UTF-8 olmayan dosyada null. */
    oku(yol) {
      try {
        const bayt = baytOku(join(kok, yol));
        if (bayt.length > EN_BUYUK) return null;
        return new TextDecoder('utf-8', { fatal: true }).decode(bayt);
      } catch { return null; }
    },
  };
}

/** Bellekteki kasa: demo için. */
export function bellekKaynagi(dosyalar) {
  const harita = new Map(dosyalar.map((d) => [d.yol, d.metin]));
  return { dosyalar: () => [...harita.keys()], oku: (yol) => harita.get(yol) ?? null };
}
