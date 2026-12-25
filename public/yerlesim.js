// Yerleşim: her alan bir ağaç kesiti gibi büyür. En eski not merkezde, yenisi dış halkada.
// Halka yeri yalnız sıraya bağlıdır; yeni not eskileri yerinden oynatmaz.

export const ADIM = 7.2; // halkalar arası ölçek

function tohum(metin) {
  let h = 2166136261;
  for (let i = 0; i < metin.length; i++) h = Math.imul(h ^ metin.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const uzunluk = (x, y, z) => Math.hypot(x, y, z) || 1e-6;

export function yerlestir({ notlar, baglar, alanlar }) {
  const n = notlar.length;
  const yer = new Float32Array(n * 3);
  const uyeler = new Map(alanlar.map((a) => [a.id, []]));
  notlar.forEach((d, i) => uyeler.get(d.alan).push(i));
  const komsu = notlar.map(() => []);
  for (const [a, b] of baglar) if (!notlar[a].dizin && !notlar[b].dizin) { komsu[a].push(b); komsu[b].push(a); }

  const galaksiler = alanlar.map((alan) => {
    const liste = uyeler.get(alan.id).sort((a, b) =>
      (notlar[a].dogum ?? Infinity) - (notlar[b].dogum ?? Infinity) || (notlar[a].id < notlar[b].id ? -1 : 1));
    const halka = liste.map((_, k) => (k === 0 ? 0 : ADIM * Math.sqrt(k + 0.6)));
    const x = [], y = [];
    liste.forEach((i, k) => {
      const r = tohum(notlar[i].id);
      const aci = k * 2.39996 + r() * 0.5;
      x.push(Math.cos(aci) * halka[k]); y.push(Math.sin(aci) * halka[k]);
    });
    const sira = new Map(liste.map((i, k) => [i, k]));
    // Gevşetme: bağlı notlar aynı yöne döner, üst üste binenler ayrılır, halka uzaklığı korunur.
    const tur = liste.length > 400 ? 60 : 220;
    for (let t = 0; t < tur; t++) {
      const guc = 1 - t / tur;
      for (let k = 1; k < liste.length; k++) {
        let fx = 0, fy = 0;
        const cek = 0.07 / Math.max(1, komsu[liste[k]].length); // çok bağlı not herkesi üstüne yığmasın
        for (const j of komsu[liste[k]]) {
          const m = sira.get(j);
          if (m === undefined) continue;
          fx += (x[m] - x[k]) * cek; fy += (y[m] - y[k]) * cek;
        }
        for (let m = 0; m < liste.length; m++) {
          if (m === k) continue;
          const dx = x[k] - x[m], dy = y[k] - y[m], d2 = dx * dx + dy * dy + 0.01;
          if (d2 > ADIM * ADIM * 9) continue;
          const f = (ADIM * ADIM * 0.8) / d2;
          fx += dx * f * 0.35; fy += dy * f * 0.35;
        }
        x[k] += fx * guc; y[k] += fy * guc;
        const r = Math.hypot(x[k], y[k]) || 1e-6;
        const hedef = r + (halka[k] - r) * 0.85;
        x[k] *= hedef / r; y[k] *= hedef / r;
      }
    }
    const r = tohum(alan.id);
    // Her diskin eğimi farklı ama hepsi yukarıdan okunur.
    const egim = 0.08 + r() * 0.3, yon = r() * Math.PI * 2;
    const N = [Math.sin(egim) * Math.cos(yon), Math.cos(egim), Math.sin(egim) * Math.sin(yon)];
    let U = [N[1], -N[0], 0]; const ul = uzunluk(...U); U = U.map((v) => v / ul);
    const V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]];
    const yaricap = ADIM * Math.sqrt(liste.length + 0.6) + 2;
    return { alan: alan.id, ad: alan.ad, liste, halka, x, y, U, V, N, yaricap, merkez: [0, 0, 0], r: tohum(`${alan.id}!`) };
  });

  // Galaksi merkezleri: büyükten küçüğe, ortadan dışa; sonra çakışma çözülür.
  const g = galaksiler;
  g.forEach((a, i) => {
    const aci = i * 2.39996 + 0.6, uzak = 34 * Math.sqrt(i);
    a.merkez = [Math.cos(aci) * uzak * 1.35, (a.r() - 0.5) * 10, Math.sin(aci) * uzak];
  });
  const alanSirasi = new Map(g.map((a, i) => [a.alan, i]));
  const cekim = new Map();
  for (const [a, b] of baglar) {
    if (notlar[a].dizin || notlar[b].dizin || notlar[a].alan === notlar[b].alan) continue;
    const k = [alanSirasi.get(notlar[a].alan), alanSirasi.get(notlar[b].alan)].sort((p, q) => p - q).join();
    cekim.set(k, (cekim.get(k) ?? 0) + 1);
  }
  for (let t = 0; t < 400; t++) {
    const guc = 1 - t / 400;
    for (const [k, s] of cekim) {
      const [i, j] = k.split(',').map(Number);
      for (const e of [0, 2]) {
        const d = (g[j].merkez[e] - g[i].merkez[e]) * 0.004 * Math.min(4, s) * guc;
        g[i].merkez[e] += d; g[j].merkez[e] -= d;
      }
    }
    for (let i = 0; i < g.length; i++) {
      for (const e of [0, 2]) g[i].merkez[e] *= 1 - 0.004 * guc * (e ? 1.5 : 1);
      for (let j = i + 1; j < g.length; j++) {
        const dx = g[j].merkez[0] - g[i].merkez[0], dz = g[j].merkez[2] - g[i].merkez[2];
        const d = Math.hypot(dx, dz) || 1e-6, enAz = g[i].yaricap + g[j].yaricap + 13;
        if (d >= enAz) continue;
        const it = (enAz - d) * 0.5 / d;
        g[i].merkez[0] -= dx * it; g[i].merkez[2] -= dz * it;
        g[j].merkez[0] += dx * it; g[j].merkez[2] += dz * it;
      }
    }
  }
  // Ağırlık merkezi ortaya.
  const orta = [0, 2].map((e) => (Math.min(...g.map((a) => a.merkez[e] - a.yaricap)) + Math.max(...g.map((a) => a.merkez[e] + a.yaricap))) / 2);
  for (const a of g) {
    a.merkez[0] -= orta[0]; a.merkez[2] -= orta[1];
    a.liste.forEach((i, k) => {
      const z = (tohum(notlar[i].id + 'z')() - 0.5) * 3.2;
      for (let e = 0; e < 3; e++) yer[i * 3 + e] = a.merkez[e] + a.U[e] * a.x[k] + a.V[e] * a.y[k] + a.N[e] * z;
    });
  }
  const evren = Math.max(30, ...g.map((a) => Math.hypot(a.merkez[0], a.merkez[2]) + a.yaricap));
  return { yer, galaksiler: g, evren };
}

/** Ay sınırlarına düşen halkalar: o ay başlarken galaksinin ulaştığı boy. */
export function ayHalkalari(galaksi, notlar) {
  const cikti = [];
  let onceki = null;
  galaksi.liste.forEach((i, k) => {
    const t = notlar[i].dogum;
    if (t === null) return;
    const d = new Date(t), ay = d.getFullYear() * 12 + d.getMonth();
    if (onceki !== null && ay !== onceki) cikti.push({ r: (galaksi.halka[k - 1] + galaksi.halka[k]) / 2, t: new Date(d.getFullYear(), d.getMonth(), 1).getTime() });
    onceki = ay;
  });
  return cikti;
}
