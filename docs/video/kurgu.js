// Tanıtım videosunun kurgusu. cek.mjs bunu demo sayfasına koyar ve kare kare sürer.
// Her şey t (saniye) ile belirlenir; uygulama gerçek fare ve klavye olaylarıyla kullanılır.
(() => {
  const G = 1280, H = 720, BANT = 120, ALAN = H - BANT;
  const S = window.evren.sahne, bul = (s) => document.querySelector(s);
  const kis = (x) => Math.max(0, Math.min(1, x));
  const ara = (t, a, b) => kis((t - a) / (b - a));
  const cik = (x) => 1 - (1 - x) ** 3, iki = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
  const kar = (a, b, x) => a + (b - a) * x;
  const el = (sinif, ana, yazi) => { const e = document.createElement('div'); e.className = sinif; if (yazi !== undefined) e.textContent = yazi; ana?.append(e); return e; };

  const stil = document.createElement('style');
  stil.textContent = `
  #ara { caret-color: transparent; } :focus-visible { outline: none; } #ara:focus { border-color: var(--sari); }
  #k-pencere { position: absolute; left: 0; top: 0; width: ${G}px; height: ${ALAN}px; overflow: hidden; background: var(--zemin); }
  #k-kam { position: absolute; left: 0; top: 0; width: ${G}px; height: ${ALAN}px; transform-origin: 0 0; }
  #k-ust { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
  .k-bant { position: absolute; left: 0; right: 0; bottom: 0; height: ${BANT}px; background: var(--zemin); }
  .k-maske { position: absolute; left: 44px; top: 26px; height: 64px; right: 44px; overflow: hidden; }
  .k-bas { position: absolute; left: 0; top: 0; font: 600 40px/60px var(--baslik); color: var(--yazi); white-space: nowrap; letter-spacing: -.2px; font-variant-numeric: lining-nums; }
  .k-yan { position: absolute; right: 0; top: 4px; font: 400 22px/56px var(--arayuz); color: var(--soluk); white-space: nowrap; font-variant-numeric: lining-nums tabular-nums; text-align: right; }
  .k-yan b { color: var(--sari); font-weight: 600; }
  .k-dolap { position: absolute; width: 400px; height: 268px; background: #cbc7bb; color: #2c302d; border-radius: 6px; overflow: hidden; box-shadow: 0 10px 34px #0009; font: 17px/1 var(--arayuz); transform-origin: 50% 50%; }
  .k-yol { height: 40px; line-height: 40px; padding: 0 14px; background: #a9a69b; font-size: 15px; white-space: nowrap; }
  .k-sat { position: relative; height: 44px; line-height: 44px; padding-left: 48px; }
  .k-sat.sec { background: #8f9a94; }
  .k-sat::before { content: ''; position: absolute; left: 18px; top: 13px; width: 13px; height: 17px; background: #f0ede4; border: 1px solid #77766f; }
  .k-sat.kl::before { left: 15px; top: 15px; width: 20px; height: 14px; background: #a08a55; border-color: #7a683c; border-radius: 2px; }
  .k-kanit { position: absolute; left: 0; top: 0; width: ${G}px; height: ${ALAN}px; background: var(--zemin); }
  .k-is { position: absolute; left: 160px; width: 960px; height: 96px; border-top: 1px solid var(--cizgi); font: 600 38px/96px var(--baslik); }
  .k-is span { position: absolute; right: 0; font: 400 30px/96px "Cascadia Mono", Consolas, monospace; color: #e58a76; }
  .k-sayi { position: absolute; top: 150px; font: 600 200px/1 var(--baslik); font-variant-numeric: lining-nums; }
  .k-sayi p { font: 400 28px/1.4 var(--arayuz); color: var(--soluk); margin-top: 18px; }
  .k-son { position: absolute; left: 0; top: 0; width: 600px; height: ${H}px; }
  .k-ad { position: absolute; left: 64px; top: 56px; font: 600 26px/1.2 var(--baslik); color: var(--yazi); display: flex; gap: 12px; align-items: center; }
  .k-ad img { width: 32px; height: 32px; }
  .k-cagri { position: absolute; left: 64px; top: 112px; white-space: pre; font: 600 50px/1.16 var(--baslik); letter-spacing: -.4px; }
  .k-dosya { position: absolute; left: 64px; width: 440px; height: 50px; border-radius: 7px; font: 21px/50px var(--arayuz); color: var(--soluk); padding-left: 54px; }
  .k-dosya::before { content: ''; position: absolute; left: 20px; top: 15px; width: 15px; height: 19px; border: 1.5px solid currentColor; border-radius: 2px; }
  .k-dosya.kl::before { left: 17px; top: 17px; width: 21px; height: 15px; }
  .k-gerek { position: absolute; left: 64px; top: 640px; font: 19px/1.4 var(--arayuz); color: var(--soluk); white-space: nowrap; }
  #k-fare { position: absolute; left: 0; top: 0; width: 30px; height: 30px; }
  .k-halka { position: absolute; width: 60px; height: 60px; margin: -30px 0 0 -30px; border: 3px solid var(--sari); border-radius: 50%; }`;
  document.head.append(stil);

  const pencere = el('', document.body); pencere.id = 'k-pencere';
  const kam = el('', pencere); kam.id = 'k-kam';
  kam.append(bul('#gok'), bul('#sol'), bul('#sag'), bul('#zaman'), bul('#ileti'));
  const ust = el('', document.body); ust.id = 'k-ust';
  const degisken = (ad, d) => document.documentElement.style.setProperty(ad, d);

  // ---- yazı bandı: tek satır söz, sağda tek ek bilgi ----
  const bant = el('k-bant', ust), maske = el('k-maske', bant);
  const gunEn = (T) => new Date(T).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const SOZ = [
    [0, 3, 'Rewind your notes. Watch them grow.', () => [gunEn(Math.min(S.T, S.son)), `${gorunen()} notes`]],
    [3, 5.4, 'Where did I write about temperature?', () => ['', `${acikDolap} ${acikDolap === 1 ? 'folder' : 'folders'} opened`]],
    [5.4, 8, 'The old way: open, look, close, repeat.', () => [`${acikDolap}`, 'folders opened, 0 answers']],
    [8, 11.1, 'Drag time. See what you knew back then.', () => [gunEn(Math.min(S.T, S.son)), `${gorunen()} notes`]],
    [11.1, 14.1, 'One word lights up every match.', () => ['sıcaklık', 'means temperature']],
    [14.1, 17.1, 'Open a note. Its neighbours stay lit.', () => ['Kovan tartısı', 'means hive scale']],
    [17.1, 20, 'It suggests links. You decide.', () => ['Bağla', 'means link']],
    [20, 21.8, 'It reads your notes. It cannot change them.', () => ['', 'checked by a test']],
    [21.8, 23.4, 'Nothing leaves your computer.', () => ['', 'counted while filming']],
    [23.4, 25.2, '2,000 notes at 140 fps.', () => ['', 'measured at 1920×1080, desktop GPU']],
  ].map(([a, b, soz, yan]) => {
    const bas = el('k-bas', maske, soz), y = el('k-yan', maske), k = document.createElement('b'), d = document.createElement('span');
    y.append(k, ' ', d);
    return { a, b, yan, bas, y, k, d };
  });
  const gorunen = () => S.veri.notlar.filter((_, i) => S.gorunur(i)).length;
  function bantCiz(t) {
    bant.hidden = t >= 25.2;
    for (const s of SOZ) {
      const acik = t >= s.a && t < s.b;
      s.bas.hidden = s.y.hidden = !acik;
      if (!acik) continue;
      const g = s.a === 0 ? 1 : cik(ara(t, s.a, s.a + 0.3));
      s.bas.style.transform = s.y.style.transform = `translateY(${(1 - g) * 62}px)`;
      const [k, d] = s.yan();
      s.k.textContent = k; s.d.textContent = d;
    }
  }

  // ---- eski yol: uydurma klasörler ----
  const DOLAP = [
    ['Notes', ['+Ideas', '+Home', '+Old laptop', '+Misc', '+Sort later'], 0],
    ['Notes / Ideas', ['+2024', '+2025', 'untitled.md', 'list.md', 'ideas-2.md'], 1],
    ['Notes / Ideas / 2025', ['sunday.md', 'new note (4).md', 'draft.md', 'draft-final.md', '+more'], 4],
    ['Notes / Home', ['+Kitchen', '+Balcony', 'todo.md', 'todo-old.md', 'list.md'], 0],
    ['Notes / Home / Kitchen', ['monday.md', 'jar.md', 'try again.md', 'photo-notes.md', 'list.md'], 2],
    ['Notes / Old laptop', ['+Desktop', '+Desktop (2)', '+Notes', 'readme.md', 'a.md'], 2],
    ['Old laptop / Notes', ['+Ideas', '+Ideas (copy)', 'untitled.md', 'untitled-2.md', 'b.md'], 1],
    ['Notes / Misc', ['+Misc', '+Workshop', 'new note.md', 'new note (2).md', 'c.md'], 1],
    ['Notes / Misc / Workshop', ['test.md', 'test-2.md', 'numbers.md', 'draft.md', 'list.md'], 2],
    ['Notes / Sort later', ['+January', '+March', '+Sort later', 'untitled-9.md', 'd.md'], 2],
    ['Sort later / Sort later', ['new note (11).md', 'x.md', 'final.md', 'final-2.md', '?.md'], 4],
  ];
  const AC = [3.15, 3.95, 4.6, 5.15, 5.6, 5.95, 6.25, 6.5, 6.72, 6.92, 7.1];
  const YER = [[90, 40], [330, 150], [610, 60], [800, 270], [470, 300], [150, 290], [40, 170], [560, 180], [830, 30], [280, 20], [440, 165]];
  let acikDolap = 0;
  const dolaplar = DOLAP.map(([yol, satirlar], i) => {
    const e = el('k-dolap', ust);
    e.style.left = `${YER[i][0]}px`; e.style.top = `${YER[i][1]}px`;
    el('k-yol', e, yol);
    const s = satirlar.map((x) => el(x[0] === '+' ? 'k-sat kl' : 'k-sat', e, x.replace('+', '')));
    return { e, s };
  });
  const satirYeri = (i) => [YER[i][0] + 120, YER[i][1] + 40 + DOLAP[i][2] * 44 + 24];
  const COK = [7.35, 8.05];
  function dolapCiz(t) {
    acikDolap = AC.filter((a) => t >= a).length;
    dolaplar.forEach(({ e, s }, i) => {
      const x = ara(t, COK[0] + i * 0.02, COK[1] - 0.22 + i * 0.02);
      e.hidden = t < AC[i] || t >= COK[1] || x >= 1;
      if (e.hidden) return;
      const g = cik(ara(t, AC[i], AC[i] + 0.14));
      s[DOLAP[i][2]].classList.toggle('sec', t >= (AC[i + 1] ?? 7.3) - 0.12);
      if (!x) { e.style.transform = `scale(${kar(0.92, 1, g)})`; e.style.opacity = g; return; }
      // Pencereler haritadaki yıldızlara dönüşür.
      const [hx, hy] = yildiz(HEDEF[i]), q = 1 - (1 - x) ** 2.4;
      e.style.transform = `translate(${(hx - YER[i][0] - 200) * q}px,${(hy - YER[i][1] - 134) * q}px) scale(${kar(1, 0.02, q)})`;
      e.style.opacity = 1 - ara(x, 0.8, 1);
    });
  }
  const HEDEF = [0, 9, 14, 20, 26, 31, 36, 41, 45, 49, 53];
  const yildiz = (i) => S.izdusum(S.yer[i * 3], S.yer[i * 3 + 1], S.yer[i * 3 + 2]) ?? [640, 300];

  // ---- kanıtlar ----
  const k1 = el('k-kanit', ust);
  const isler = ['Create a note', 'Append to a note', 'Delete a note'].map((x, i) => {
    const e = el('k-is', k1, x), s = document.createElement('span');
    s.textContent = 'ERR_ACCESS_DENIED'; e.append(s); e.style.top = `${150 + i * 96}px`;
    return { e, s };
  });
  const k2 = el('k-kanit', ust);
  const icSayi = el('k-sayi', k2), disSayi = el('k-sayi', k2);
  const icRakam = document.createElement('span'), disRakam = document.createElement('span');
  const p1 = document.createElement('p'), p2 = document.createElement('p');
  p1.textContent = 'requests to 127.0.0.1, this computer'; p2.textContent = 'requests to anywhere else';
  icSayi.append(icRakam, p1); disSayi.append(disRakam, p2);
  icSayi.style.left = '130px'; disSayi.style.left = '740px'; disSayi.style.color = 'var(--sari)';
  function kanitCiz(t) {
    k1.hidden = !(t >= 20 && t < 21.8); k2.hidden = !(t >= 21.8 && t < 23.4);
    isler.forEach(({ e, s }, i) => {
      e.style.opacity = cik(ara(t, 20 + i * 0.1, 20.25 + i * 0.1));
      const g = cik(ara(t, 20.4 + i * 0.22, 20.52 + i * 0.22));
      s.style.opacity = g; s.style.transform = `translateX(${(1 - g) * 24}px)`;
    });
    const ag = window.k_ag ?? { ic: 0, dis: 0 };
    icRakam.textContent = Math.round(ag.ic * cik(ara(t, 21.8, 22.5))); disRakam.textContent = ag.dis;
  }

  // ---- son: ilk tıklama ----
  const son = el('k-son', ust);
  const ad = el('k-ad', son), simge = document.createElement('img');
  simge.src = '/simge.svg'; ad.append(simge, 'Memory Universe');
  const cagri = [el('k-cagri', son, 'Try it on made-up\nnotes first.'), el('k-cagri', son, 'Start here:\ndouble-click Demo.cmd')];
  const DOSYA = ['+public', '+src', '+test', 'Demo.cmd', 'Hafiza Evreni.cmd', 'README.md'];
  const dosyalar = DOSYA.map((x, i) => { const e = el(x[0] === '+' ? 'k-dosya kl' : 'k-dosya', son, x.replace('+', '')); e.style.top = `${276 + i * 54}px`; return e; });
  const gerek = el('k-gerek', son, 'Windows and Node.js 22.13 or newer. No npm install, no account.');
  const DEMO = [330, 276 + 3 * 54 + 28], TIK = [27.35, 27.53];
  function sonCiz(t) {
    son.hidden = t < 25.2;
    if (son.hidden) return;
    const g = (a) => cik(ara(t, a, a + 0.3));
    const degis = t >= 27.1;
    cagri[0].hidden = degis; cagri[1].hidden = !degis;
    ad.style.opacity = g(25.2); cagri[0].style.opacity = g(25.25); cagri[1].style.opacity = kar(0.2, 1, g(27.1));
    dosyalar.forEach((e, i) => {
      e.style.opacity = g(25.35 + i * 0.05) * (i !== 3 && degis ? kar(1, 0.45, g(27.1)) : 1);
      if (i !== 3) return;
      const u = t >= 26.85;
      e.style.background = u ? 'var(--sari)' : ''; e.style.color = u ? '#1c1608' : ''; e.style.fontWeight = u ? 600 : 400;
    });
    gerek.style.opacity = g(25.7);
  }

  // ---- fare ----
  const halkalar = [0, 1].map(() => el('k-halka', ust));
  const fare = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  fare.id = 'k-fare'; fare.setAttribute('viewBox', '0 0 30 30');
  fare.innerHTML = '<path d="M3 2v21l5.6-5 3.7 8.4 4-1.8-3.7-8.2 7.6-.6Z" fill="#fff8e6" stroke="#0b1514" stroke-width="1.6" stroke-linejoin="round"/>';
  ust.append(fare);
  const orta = (e, dx = 0.5, dy = 0.5) => { const r = e.getBoundingClientRect(); return [r.left + r.width * dx, r.top + r.height * dy]; };
  const cubukta = (T) => { const r = bul('#cubuk').getBoundingClientRect(); return [r.left + r.width * Math.min(0.994, (T - S.bas) / (S.son - S.bas)), r.top + 30]; };
  const sonuc = () => [...document.querySelectorAll('#sonuclar button')].find((b) => b.textContent.startsWith('Kovan tartısı')) ?? bul('#ara');
  const bagla = () => { const li = [...document.querySelectorAll('#not-oneri li')].find((x) => x.textContent.startsWith('Sıcaklık sensörü')); return li?.querySelector('.karar button') ?? bul('#kapat'); };
  const MAYIS = 0.2; // zaman çubuğunda geri gidilen yer
  const zamanda = (oran) => S.bas + (S.son - S.bas) * oran;
  // [başlangıç, varış, hedef]: aradaki kareler son konumda bekler.
  const YOL = [
    ...AC.slice(1).map((a, i) => [Math.max(AC[i] + 0.05, a - 0.5), a - 0.06, () => satirYeri(i)]),
    [8.2, 8.75, () => cubukta(S.son)],
    [8.9, 9.8, () => cubukta(zamanda(MAYIS))],
    [9.95, 10.8, () => [cubukta(S.son)[0] + 8, cubukta(S.son)[1]]],
    [10.9, 11.35, () => orta(bul('#ara'), 0.4)],
    [13.2, 13.95, () => orta(sonuc(), 0.5, 0.3)],
    [14.35, 14.95, () => [740, 440]],
    [15.2, 16.6, () => [610, 455]], // basılı: harita döner
    [17.35, 18.15, () => orta(bagla())],
    [18.8, 19.4, () => [1010, 545]],
    [25.6, 26.8, () => DEMO],
  ];
  const TIKLAMA = [...AC.slice(1).map((a) => a - 0.05), 11.4, 14.05, 18.3, ...TIK];
  // Sahneye gerçekten gönderilen olaylar.
  const OLAY = [[8.85, 'bas'], [10.85, 'birak'], [11.4, 'tik'], [14.05, 'tik'], [15.15, 'bas'], [16.65, 'birak'], [18.3, 'tik']];
  const YAZI = [...'sıcaklık'].map((h, i) => [11.62 + i * 0.095, h]);
  let konum = [240, 330], cikis = konum, adimNo = -1;
  function fareYeri(t) {
    if (t < 3) return null;
    if (t >= 7.3 && t < 8.15) { konum = [900, 640]; return null; }
    if (t >= 20 && t < 25.5) { konum = [560, 660]; return null; }
    const k = YOL.findLastIndex(([a]) => t >= a);
    if (k < 0) return konum;
    if (k !== adimNo) { adimNo = k; cikis = konum; }
    const [a, b, h] = YOL[k], hedef = h(), x = iki(ara(t, a, b));
    if (t > b + 0.05 && x === 1 && k !== YOL.length - 1 && t > b + 0.4) return konum; // vardı: sayfa kayınca peşinden gitme
    konum = [kar(cikis[0], hedef[0], x), kar(cikis[1], hedef[1], x)];
    return konum;
  }
  function fareCiz(t, k) {
    fare.style.display = k ? '' : 'none';
    const son2 = TIKLAMA.filter((x) => t >= x);
    if (k) {
      const b = son2.length ? ara(t, son2.at(-1), son2.at(-1) + 0.16) : 1;
      fare.style.transform = `translate(${k[0] - 3}px,${k[1] - 2}px) scale(${b < 1 ? kar(0.82, 1, b) : 1})`;
    }
    halkalar.forEach((h, i) => {
      const z = son2.at(-1 - i), x = z === undefined ? 1 : ara(t, z, z + 0.4);
      h.hidden = !k || x >= 1 || t < 8;
      if (!h.hidden) { h.style.left = `${k[0]}px`; h.style.top = `${k[1]}px`; h.style.transform = `scale(${kar(0.2, 1, cik(x))})`; h.style.opacity = 1 - x; }
    });
  }

  // ---- yakın plan: [zaman, büyütme, odak x, odak y] ----
  const YAKIN = [[0, 1, 640, 300], [11.3, 1, 0, 0], [11.9, 1.42, 0, 0], [12.5, 1.42, 0, 0], [13.1, 1, 0, 0], [17.1, 1, 1280, 330], [17.8, 1.3, 1280, 330], [20, 1.3, 1280, 330], [20.01, 1, 0, 0]];
  function yakin(t) {
    const k = Math.max(0, YAKIN.findLastIndex(([a]) => t >= a)), A = YAKIN[k], B = YAKIN[k + 1] ?? A, x = B === A ? 0 : iki(ara(t, A[0], B[0]));
    const z = kar(A[1], B[1], x), fx = kar(A[2], B[2], x), fy = kar(A[3], B[3], x);
    kam.style.transform = `translate(${fx * (1 - z)}px,${fy * (1 - z)}px) scale(${z})`;
  }

  // ---- sahne geçişleri ----
  let bolum = '';
  const demoVeri = window.evren.veri;
  function bolumKur(ad2) {
    if (bolum === ad2) return;
    bolum = ad2;
    const panel = ad2 === 'urun';
    pencere.style.height = kam.style.height = `${ad2 === 'son' ? H : ALAN}px`;
    degisken('--alt', panel ? '84px' : '0px');
    bul('#sol').hidden = bul('#zaman').hidden = !panel;
    if (!panel) { bul('#sag').hidden = true; bul('#ileti').hidden = true; S.durum.secili = -1; S.durum.bulunan = null; S.odak = null; S.sagBosluk = 0; }
    if (ad2 === 'buyuk') { S.yukle(window.k_buyuk); S.zaman(Infinity); }
    if (ad2 === 'son') { S.yukle(demoVeri); S.zaman(S.bas - 1); }
    S.gor.fill(1);
    S.solBosluk = ad2 === 'son' ? 560 : panel ? 288 : 0;
    S.kayma = S.solBosluk / G;
    S.kamera.yon = ad2 === 'son' ? 0.75 : 0.5; S.kamera.egim = ad2 === 'acilis' ? 0.52 : 0.72;
    if (panel) { S.durum.tarihsiz = true; window.evren.zamanKur(S.son); }
    S.butunuGor(true);
  }

  /** Kare başı: kurguyu kurar, gönderilecek olayları döndürür. */
  window.k_once = (t, dt) => {
    bolumKur(t < 3 ? 'acilis' : t < 23.4 ? 'urun' : t < 25.2 ? 'buyuk' : 'son');
    if (bolum === 'acilis') {
      const geri = iki(ara(t, 0.3, 1.05)), ileri = ara(t, 1.15, 2.8) ** 1.25;
      const T = t < 1.15 ? kar(S.son, S.bas - 2 * 86400e3, geri) : kar(S.bas - 2 * 86400e3, S.son, ileri);
      S.buyume = 12 * 86400e3; // hızlı akışta doğumlar gözle izlensin
      S.zaman(T >= S.son ? Infinity : T);
      S.kamera.yon = 0.5 + (t - 1.5) * 0.06;
      S.durum.tarihsiz = T > S.bas + 15 * 86400e3; // tarihsiz tek yıldız boş gökte asılı kalmasın
      if (t > 2.85) S.buyume = (S.son - S.bas) / 70;
    } else if (bolum === 'buyuk') S.kamera.yon = 0.5 + (t - 23.4) * 0.12;
    else if (bolum === 'son') {
      const x = ara(t, 27.6, 29.1);
      S.durum.tarihsiz = x > 0.1;
      S.buyume = 12 * 86400e3;
      S.zaman(x >= 1 ? Infinity : kar(S.bas - 86400e3, S.son, x ** 1.2));
      S.kamera.yon = 0.75 + (t - 27.5) * 0.05;
    } else {
      S.buyume = (S.son - S.bas) / 70;
      // Paneller pencereler çöktükten sonra yerine kayar.
      const p = cik(ara(t, 7.85, 8.25));
      bul('#sol').style.transform = p < 1 ? `translateX(${(p - 1) * 290}px)` : ''; bul('#zaman').style.transform = p < 1 ? `translateY(${(1 - p) * 86}px)` : '';
      bul('#gok').style.opacity = t < 8.2 ? cik(ara(t, 7.4, 7.9)) : 1;
    }
    if (bolum !== 'urun') bul('#gok').style.opacity = 1;
    if (t >= 17.1 && t - dt < 17.1) { // öneri çizgisinin iki ucu da görünsün
      const o = window.evren.veri.oneriler, n = window.evren.veri.notlar, a = S.durum.secili;
      const u = o.find((x) => [x.a, x.b].includes(a) && [x.a, x.b].some((i) => n[i].ad === 'Sıcaklık sensörü'));
      if (u) S.sigdir([u.a, u.b], 0.9);
    }
    yakin(t);
    const k = fareYeri(t);
    const gecti = (a) => t >= a && t - dt < a;
    return { fare: k && t >= 8.2 && t < 20 ? k : null, olaylar: OLAY.filter(([a]) => gecti(a)).map((o) => o[1]), yazilar: YAZI.filter(([a]) => gecti(a)).map((o) => o[1]), k };
  };
  /** Olaylar işlendikten sonra: sahneyi ilerletir, üst katmanı çizer. */
  window.k_sonra = (t, dt, k) => {
    S.adim(dt);
    dolapCiz(t); kanitCiz(t); sonCiz(t); bantCiz(t); fareCiz(t, k);
    return true;
  };
})();
