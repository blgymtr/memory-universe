import { Sahne } from './sahne.js';
import { markdown } from './metin.js';

const $ = (s) => document.querySelector(s);
const GUN = 86400e3;
const gunYaz = (t, yil = true) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', ...(yil ? { year: 'numeric' } : {}) });
const kisaGun = (t) => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
const gunBasi = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const rgb = (r) => `rgb(${r.map((v) => Math.round(v * 255)).join()})`;
const al = (yol) => fetch(yol).then((y) => { if (!y.ok) throw new Error(y.status); return y.json(); });
const gonder = (yol, veri) => fetch(yol, { method: 'POST', headers: { 'content-type': 'application/json', 'x-hafiza': '1' }, body: JSON.stringify(veri) }).then((y) => { if (!y.ok) throw new Error(y.status); });

let veri, sahne, sira = new Map(), yuklendi = 0, sonGelis = null, oneriHepsi = false;
const zaman = { T: 0, oynuyor: false };

// ---- bellek: yalnız bu tarayıcıda, not adı tutulmaz ----
const sakla = (k, v) => { try { localStorage.setItem(`evren.${veri.demo ? 'demo.' : ''}${k}`, JSON.stringify(v)); } catch { /* özel pencere */ } };
const hatirla = (k) => { try { return JSON.parse(localStorage.getItem(`evren.${veri.demo ? 'demo.' : ''}${k}`)); } catch { return null; } };

let iletiSure;
function ileti(yazi, geri) {
  const e = $('#ileti');
  e.replaceChildren(yazi);
  if (geri) { const b = document.createElement('button'); b.textContent = 'Geri al'; b.onclick = () => { e.hidden = true; geri(); }; e.append(b); }
  e.hidden = false;
  clearTimeout(iletiSure);
  iletiSure = setTimeout(() => { e.hidden = true; }, 6000);
}

// ---- veri ----
async function yukle() {
  const secili = veri && sahne.durum.secili >= 0 ? veri.notlar[sahne.durum.secili].id : null;
  const sondaydi = !veri || zaman.T >= sahne.son;
  veri = await al('/api/harita');
  yuklendi = Date.now();
  sira = new Map(veri.notlar.map((n, i) => [n.id, i]));
  sahne.durum.secili = -1; sahne.durum.ustunde = -1; sahne.durum.bulunan = null; sahne.odak = null;
  sahne.yukle(veri);
  if (sondaydi) zamanKur(sahne.son);
  $('#demo-isareti').hidden = !veri.demo;
  solCiz();
  cubukCiz();
  if (secili) { if (sira.has(secili)) sec(sira.get(secili), { ucma: true }); else secimiKaldir(); }
}

// ---- sol panel ----
function satir(i, ek, alinti) {
  const n = veri.notlar[i], li = document.createElement('li'), b = document.createElement('button');
  const nokta = document.createElement('i'), ad = document.createElement('span');
  nokta.style.color = rgb(sahne.renk[i]);
  ad.className = 'ad'; ad.textContent = ad.title = n.ad;
  b.append(nokta, ad);
  if (ek) { const s = document.createElement('span'); s.className = 'ek'; s.textContent = ek; b.append(s); }
  if (alinti) { const s = document.createElement('span'); s.className = 'alinti'; s.textContent = alinti; b.append(s); }
  b.onclick = () => sec(i);
  b.onpointerenter = () => { sahne.durum.ustunde = i; sahne.uyandir(); };
  b.onpointerleave = () => { sahne.durum.ustunde = -1; sahne.uyandir(); };
  li.append(b);
  return li;
}
function neZaman(t) {
  const g = Math.round((gunBasi(veri.simdi) - gunBasi(t)) / GUN);
  return g <= 0 ? 'bugün' : g === 1 ? 'dün' : g < 7 ? `${g} gün önce` : kisaGun(t);
}
function solCiz() {
  const tum = veri.notlar.map((n, i) => i).filter((i) => veri.notlar[i].son !== null && !veri.notlar[i].dizin);
  const yeniler = sonGelis ? tum.filter((i) => veri.notlar[i].son > sonGelis).sort((a, b) => veri.notlar[b].son - veri.notlar[a].son) : [];
  const canli = [...tum].sort((a, b) => veri.notlar[b].son - veri.notlar[a].son).slice(0, 6);
  $('#yeni').hidden = !yeniler.length;
  $('#yeni ul').replaceChildren(...yeniler.slice(0, 6).map((i) => satir(i, veri.notlar[i].dogum > sonGelis ? 'yeni' : 'değişti')));
  $('#canlilar').hidden = yeniler.length >= 4;
  $('#canlilar ul').replaceChildren(...canli.map((i) => satir(i, neZaman(veri.notlar[i].son))));
  const sessiz = tum.filter((i) => veri.simdi - veri.notlar[i].son > 21 * GUN).sort((a, b) => veri.notlar[a].son - veri.notlar[b].son || veri.notlar[b].derece - veri.notlar[a].derece).slice(0, 4);
  $('#sessizler').hidden = !sessiz.length;
  $('#sessizler ul').replaceChildren(...sessiz.map((i) => satir(i, `${Math.round((veri.simdi - veri.notlar[i].son) / GUN)} gündür`)));
  oneriListesi();

  $('#alanlar ul').replaceChildren(...veri.alanlar.map((a) => {
    const li = document.createElement('li'), git = document.createElement('button'), goz = document.createElement('button');
    const nokta = document.createElement('i'), ad = document.createElement('span'), sayi = document.createElement('span');
    nokta.style.color = rgb(sahne.alanRengi.get(a.id)); ad.textContent = a.ad; sayi.textContent = a.sayi; sayi.className = 'sayi';
    git.className = 'git'; git.append(nokta, ad, sayi);
    git.onclick = () => { if (sahne.durum.gizliAlan.has(a.id)) alanAcKapa(a.id); if (sahne.durum.secili >= 0) secimiKaldir(true); sahne.gitAlan(a.id); };
    goz.className = 'goz';
    li.append(git, goz);
    li.dataset.alan = a.id;
    goz.onclick = () => alanAcKapa(a.id);
    return li;
  }));
  alanGoster();

  const s = veri.sayim;
  $('#tarihsiz-satiri').hidden = !s.tarihsiz;
  $('#tarihsiz-satiri span').textContent = `Tarihi bilinmeyen ${s.tarihsiz} notu göster (içi boş yıldız)`;
  $('#yazilmamis-satiri').hidden = !s.yazilmamis || s.yazilmamis === s.gosterilen;
  $('#yazilmamis-satiri span').textContent = `Görünürlüğü yazılmamış ${s.yazilmamis} notu göster`;
  $('#sayim').textContent = `${s.gosterilen} not haritada.${s.belirsiz ? ` ${s.belirsiz} notun gizli olup olmadığı anlaşılamadı, dışarıda bırakıldı.` : ''}`;
}
const GOZ = { acik: 'M1 8s2.6-4.5 7-4.5S15 8 15 8s-2.6 4.5-7 4.5S1 8 1 8Zm7 2.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z', kapali: 'M1 8s2.6-4.5 7-4.5S15 8 15 8s-2.6 4.5-7 4.5S1 8 1 8ZM2.5 14 13.5 2' };
function alanGoster() {
  const gizli = sahne.durum.gizliAlan;
  for (const li of document.querySelectorAll('#alanlar li')) {
    const kapali = gizli.has(li.dataset.alan), goz = li.querySelector('.goz');
    li.classList.toggle('kapali', kapali);
    goz.setAttribute('aria-label', kapali ? 'Alanı göster' : 'Alanı gizle');
    goz.title = kapali ? 'Göster' : 'Gizle';
    goz.innerHTML = `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="${kapali ? GOZ.kapali : GOZ.acik}"/></svg>`;
  }
  $('#alan-hepsi').hidden = !gizli.size;
}
function alanAcKapa(id) {
  const g = sahne.durum.gizliAlan;
  if (!g.delete(id)) g.add(id);
  sakla('gizliAlan', [...g]);
  alanGoster(); cubukCiz(); gunYazisi(); sahne.uyandir();
}
$('#alan-hepsi').onclick = () => { sahne.durum.gizliAlan.clear(); sakla('gizliAlan', []); alanGoster(); cubukCiz(); gunYazisi(); sahne.uyandir(); };

// ---- öneriler ----
function oneriListesi() {
  const bekleyen = veri.oneriler.filter((o) => !o.durum);
  $('#olasi').hidden = !bekleyen.length;
  $('#olasi-hepsi').textContent = oneriHepsi ? 'Azalt' : bekleyen.length > 3 ? `Hepsi (${bekleyen.length})` : '';
  $('#olasi ul').replaceChildren(...bekleyen.slice(0, oneriHepsi ? undefined : 3).map((o) => {
    const li = satir(o.a, '', `↔ ${veri.notlar[o.b].ad}`);
    li.firstChild.onclick = () => { sec(o.a, { ucma: true }); sahne.sigdir([o.a, o.b]); $('#not-oneri').scrollIntoView({ block: 'start' }); };
    return li;
  }));
}
$('#olasi-hepsi').onclick = () => { oneriHepsi = !oneriHepsi; oneriListesi(); };
async function karar(o, k) {
  const once = o.durum;
  try { await gonder('/api/oneri', { id: o.id, karar: k }); } catch { ileti('Karar kaydedilemedi.'); return; }
  o.durum = k;
  oneriListesi(); notOneri(sahne.durum.secili); sahne.uyandir();
  if (k) ileti(k === 'kabul' ? 'Bağ haritaya eklendi. Kasaya yazılmadı.' : 'Öneri kaldırıldı.', () => karar(o, once));
}
function notOneri(i) {
  const liste = i < 0 ? [] : veri.oneriler.filter((o) => (o.a === i || o.b === i) && o.durum !== 'ret');
  $('#not-oneri').hidden = !liste.length;
  $('#not-oneri ul').replaceChildren(...liste.map((o) => {
    const diger = o.a === i ? o.b : o.a, li = document.createElement('li'), ad = document.createElement('button'), p = document.createElement('p'), d = document.createElement('div');
    ad.className = 'ad'; ad.textContent = veri.notlar[diger].ad; ad.onclick = () => sec(diger);
    p.textContent = o.durum === 'kabul' ? 'Senin eklediğin bağ' : `Ortak sözcükler: ${o.ortak.join(', ')}`;
    d.className = 'karar';
    const tus = (yazi, k, sinif) => { const b = document.createElement('button'); b.textContent = yazi; b.className = sinif; b.onclick = () => karar(o, k); d.append(b); };
    if (o.durum === 'kabul') tus('Bağı kaldır', null, ''); else { tus('Bağla', 'kabul', 'kabul'); tus('Geç', 'ret', ''); }
    li.append(ad, p, d);
    return li;
  }));
}

// ---- not okuma ----
const TARIH = {
  kesin: (t) => `${gunYaz(t)} doğdu`, gun: (t) => `${gunYaz(t)} dolayında doğdu`, engec: (t) => `En geç ${gunYaz(t)} doğdu, daha eski olabilir`,
};
let istek = 0;
async function sec(i, { ucma } = {}) {
  const n = veri.notlar[i], no = ++istek;
  if (n.dogum !== null && n.dogum > zaman.T) zamanKur(sahne.son);
  if (sahne.durum.gizliAlan.has(n.alan)) alanAcKapa(n.alan);
  $('#sag').hidden = false;
  sahne.sagBosluk = innerWidth > 760 ? $('#sag').offsetWidth : 0;
  sahne.ayarla({ secili: i });
  const alan = veri.alanlar.find((a) => a.id === n.alan);
  $('#not-alan').textContent = alan.ad; $('#not-alan').style.color = rgb(sahne.renk[i]);
  $('#not-ad').textContent = n.ad;
  $('#not-tarih').textContent = n.tur ? `${TARIH[n.tur](n.dogum)}.${n.son > n.dogum ? ` Son dokunuş ${gunYaz(n.son)}.` : ''}` : 'Tarihi bilinmiyor.';
  $('#not-metin').replaceChildren(); $('#not-kayitlar').hidden = true;
  notOneri(i);
  const komsular = [...sahne.komsu[i]].sort((a, b) => (veri.notlar[b].son ?? 0) - (veri.notlar[a].son ?? 0));
  $('#not-baglar').hidden = !komsular.length;
  $('#not-baglar ul').replaceChildren(...komsular.map((k) => satir(k, veri.alanlar.find((a) => a.id === veri.notlar[k].alan).ad)));
  $('#not-ic').scrollTop = 0;
  if (!ucma) sahne.sigdir([...sahne.cevre(i, 1)].filter((k) => k === i || (sahne.gorunur(k) && !(veri.notlar[i].dizin === false && veri.notlar[k].dizin))));
  try {
    const d = await al(`/api/not?id=${n.id}`);
    if (no !== istek) return;
    const govde = d.metin.split('\n');
    const ilk = govde.findIndex((s) => s.trim());
    if (ilk >= 0 && /^#\s/.test(govde[ilk]) && govde[ilk].includes(n.ad)) govde.splice(0, ilk + 1);
    $('#not-metin').replaceChildren(markdown(govde.join('\n'), (id) => { if (sira.has(id)) sec(sira.get(id)); }));
    if (!govde.join('').trim()) { const p = document.createElement('p'); p.className = 'adres'; p.textContent = 'Gösterilecek metin yok.'; $('#not-metin').append(p); }
    $('#not-kayitlar').hidden = !d.kayitlar.length;
    $('#not-kayitlar ul').replaceChildren(...d.kayitlar.map((k) => { const li = document.createElement('li'), t = document.createElement('time'); t.textContent = gunYaz(k.t); li.append(t, k.metin); return li; }));
    $('#yol-kopyala').onclick = async () => { try { await navigator.clipboard.writeText(d.yol); ileti('Dosya yolu kopyalandı.'); } catch { ileti(d.yol); } };
  } catch {
    if (no === istek) $('#not-metin').textContent = 'Not okunamadı. Silinmiş, taşınmış ya da sunucu kapanmış olabilir.';
  }
}
function secimiKaldir(kal) {
  istek++;
  $('#sag').hidden = true; sahne.sagBosluk = 0;
  sahne.ayarla({ secili: -1 });
  if (!kal && !$('#ara').value) sahne.butunuGor();
}
$('#kapat').onclick = () => secimiKaldir();
function adimSec(a) {
  for (const b of document.querySelectorAll('#komsuluk button')) b.setAttribute('aria-pressed', String(+b.dataset.adim === a));
  sahne.ayarla({ adim: a });
}
for (const b of document.querySelectorAll('#komsuluk button')) b.onclick = () => {
  adimSec(+b.dataset.adim);
  const s = sahne.durum.secili;
  if (+b.dataset.adim) sahne.sigdir([...sahne.cevre(s, +b.dataset.adim)].filter((k) => k === s || (sahne.gorunur(k) && !veri.notlar[k].dizin))); else sahne.butunuGor();
};

// ---- arama ----
let aramaNo = 0, aramaSure;
$('#ara').addEventListener('input', () => { clearTimeout(aramaSure); aramaSure = setTimeout(ara, 60); });
async function ara() {
  const q = $('#ara').value.trim(), no = ++aramaNo;
  $('#sol').classList.toggle('araniyor', !!q);
  $('#ana').hidden = !!q; $('#sonuclar').hidden = !q;
  if (!q) { sahne.ayarla({ bulunan: null }); return; }
  let sonuc;
  try { ({ sonuc } = await al(`/api/ara?q=${encodeURIComponent(q)}`)); } catch { if (no === aramaNo) $('#sonuclar').textContent = 'Arama yapılamadı.'; return; }
  if (no !== aramaNo) return;
  const bulunan = sonuc.filter((s) => sira.has(s.id));
  sahne.ayarla({ bulunan: new Set(bulunan.map((s) => sira.get(s.id))) });
  if (!bulunan.length) { const p = document.createElement('p'); p.className = 'bos'; p.textContent = 'Eşleşen not yok. Daha kısa bir sözcük dene.'; $('#sonuclar').replaceChildren(p); return; }
  const ul = document.createElement('ul');
  ul.className = 'liste';
  ul.append(...bulunan.map((s) => satir(sira.get(s.id), '', s.alinti)));
  ul.querySelector('button').classList.add('isaretli');
  $('#sonuclar').replaceChildren(ul);
}
$('#ara').addEventListener('keydown', async (e) => {
  const tuslar = [...document.querySelectorAll('#sonuclar button')];
  const k = tuslar.findIndex((t) => t.classList.contains('isaretli'));
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    if (!tuslar.length) return;
    const y = (k + (e.key === 'ArrowDown' ? 1 : -1) + tuslar.length) % tuslar.length;
    tuslar[k]?.classList.remove('isaretli'); tuslar[y].classList.add('isaretli'); tuslar[y].scrollIntoView({ block: 'nearest' });
  } else if (e.key === 'Enter') {
    clearTimeout(aramaSure);
    const once = $('#ara').value; await ara();
    if ($('#ara').value === once) (document.querySelectorAll('#sonuclar button')[Math.max(0, k)] ?? document.querySelector('#sonuclar button'))?.click();
  } else if (e.key === 'Escape') {
    e.stopPropagation();
    if ($('#ara').value) { $('#ara').value = ''; ara(); } else $('#ara').blur();
  }
});

// ---- zaman ----
const cubuk = $('#cubuk'), SIMGE = { oynat: 'M5 3.2v13.6L16.6 10Z', dur: 'M5 3.5h3.6v13H5Zm6.4 0H15v13h-3.6Z' };
function gunYazisi() {
  const son = zaman.T >= sahne.son;
  $('#gun').textContent = gunYaz(son ? sahne.son : zaman.T);
  const gor = veri.notlar.map((_, i) => sahne.gorunur(i));
  const not = gor.filter(Boolean).length, bag = veri.baglar.filter(([a, b]) => gor[a] && gor[b]).length;
  $('#gun-sayi').textContent = `${not} not, ${bag} bağ`;
  $('#bugun').hidden = son;
  cubuk.setAttribute('aria-valuetext', $('#gun').textContent);
}
function zamanKur(T) {
  zaman.T = Math.max(sahne.bas, Math.min(sahne.son, T));
  sahne.zaman(zaman.T >= sahne.son ? Infinity : zaman.T);
  gunYazisi(); cubukCiz();
}
function oynat(ac = !zaman.oynuyor) {
  zaman.oynuyor = ac;
  if (ac && zaman.T >= sahne.son) { zaman.T = sahne.bas; if (sahne.durum.secili < 0) sahne.butunuGor(); }
  $('#oynat path').setAttribute('d', ac ? SIMGE.dur : SIMGE.oynat);
  $('#oynat').setAttribute('aria-label', ac ? 'Durdur' : 'Geçmişi oynat');
  sahne.uyandir();
}
$('#oynat').onclick = () => oynat();
$('#bugun').onclick = () => { oynat(false); zamanKur(sahne.son); };

let gunler = null;
function cubukCiz() {
  const G = cubuk.clientWidth, H = cubuk.clientHeight, dpr = devicePixelRatio || 1;
  if (!G) return;
  if (cubuk.width !== Math.round(G * dpr)) { cubuk.width = Math.round(G * dpr); cubuk.height = Math.round(H * dpr); }
  const c = cubuk.getContext('2d');
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, G, H);
  const b0 = gunBasi(sahne.bas), adet = Math.max(1, Math.round((gunBasi(sahne.son) - b0) / GUN) + 1);
  const gizli = sahne.durum.gizliAlan, anahtar = `${yuklendi}|${[...gizli]}`;
  if (gunler?.anahtar !== anahtar) {
    gunler = { anahtar, dogum: new Array(adet).fill(0), dokunus: new Array(adet).fill(0) };
    const g = (t) => Math.max(0, Math.min(adet - 1, Math.round((gunBasi(t) - b0) / GUN)));
    for (const n of veri.notlar) {
      if (n.dogum === null || gizli.has(n.alan)) continue;
      gunler.dogum[g(n.dogum)]++;
      for (const x of new Set(n.olaylar.map(g))) gunler.dokunus[x]++;
    }
  }
  // Üstte doğanlar, altta dokunulanlar. Karekök: tek kalabalık gün ötekileri ezmesin.
  const orta = 33, en = G / adet, ust = Math.sqrt(Math.max(1, ...gunler.dogum)), alt = Math.sqrt(Math.max(1, ...gunler.dokunus));
  const uc = zaman.T >= sahne.son ? Infinity : gunBasi(zaman.T);
  const bosluk = en > 5 ? 1.5 : en > 2.5 ? 0.7 : 0;
  for (let i = 0; i < adet; i++) {
    const gecti = b0 + i * GUN <= uc + 3600e3, x = i * en;
    c.globalAlpha = gecti ? 1 : 0.28;
    if (gunler.dogum[i]) { const h = 5 + 25 * Math.sqrt(gunler.dogum[i]) / ust; c.fillStyle = '#e6b45c'; c.fillRect(x + bosluk / 2, orta - h, Math.max(1, en - bosluk), h); }
    if (gunler.dokunus[i]) { const h = 2 + 9 * Math.sqrt(gunler.dokunus[i]) / alt; c.fillStyle = '#5f9c89'; c.fillRect(x + bosluk / 2, orta + 1, Math.max(1, en - bosluk), h); }
  }
  c.globalAlpha = 1; c.fillStyle = '#3a5c54'; c.fillRect(0, orta, G, 1);
  c.font = '12px "Segoe UI", sans-serif'; c.fillStyle = '#a3b0a6'; c.textAlign = 'left';
  let sonX = -99;
  const d = new Date(b0);
  for (let m = new Date(d.getFullYear(), d.getMonth() + 1, 1); m.getTime() < sahne.son; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
    const x = (m.getTime() - b0) / GUN * en;
    if (x - sonX < 44 || x > G - 36) continue;
    c.fillRect(x, orta - 3, 1, 7);
    c.fillText(m.toLocaleDateString('tr-TR', { month: 'short' }), x + 4, H - 5);
    sonX = x;
  }
  const x = Math.min(G - 1.5, Math.max(1.5, ((Math.min(zaman.T, sahne.son) - b0) / GUN) * en));
  c.fillStyle = '#f7f0df'; c.fillRect(x - 1, 2, 2, orta + 12);
  c.beginPath(); c.arc(Math.min(G - 5, Math.max(5, x)), 5, 5, 0, 7); c.fill();
}
const cubuktan = (e) => {
  const r = cubuk.getBoundingClientRect(), b0 = gunBasi(sahne.bas), adet = Math.round((gunBasi(sahne.son) - b0) / GUN) + 1;
  const x = (e.clientX - r.left) / r.width;
  zamanKur(x > 0.995 ? sahne.son : b0 + x * adet * GUN);
};
cubuk.addEventListener('pointerdown', (e) => { oynat(false); cubuk.setPointerCapture(e.pointerId); cubuktan(e); });
cubuk.addEventListener('pointermove', (e) => { if (e.buttons) cubuktan(e); });

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const yazarken = e.target.matches?.('input[type=search]');
  if (e.key === '/' && !yazarken) { e.preventDefault(); $('#ara').focus(); $('#ara').select(); return; }
  if (yazarken) return;
  if (e.key === ' ' && !e.target.matches?.('button, input')) { e.preventDefault(); oynat(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); oynat(false); zamanKur(zaman.T + (e.key === 'ArrowLeft' ? -1 : 1) * GUN * (e.shiftKey ? 7 : 1)); }
  else if (e.key === 'Home') sahne.butunuGor();
  else if (e.key === 'Escape') {
    if (sahne.durum.secili >= 0) secimiKaldir();
    else if ($('#ara').value) { $('#ara').value = ''; ara(); }
    else sahne.butunuGor();
  }
});

// ---- açılış ----
async function basla() {
  try { sahne = new Sahne($('#sahne'), $('#etiketler')); } catch {
    ileti('Bu tarayıcı 3B haritayı açamıyor (WebGL2 yok).'); return;
  }
  sahne.solBosluk = innerWidth > 760 ? $('#sol').offsetWidth : 0;
  sahne.kayma = sahne.solBosluk / Math.max(1, innerWidth);
  sahne.tiklandi = (i) => { if (i >= 0) sec(i); else if (sahne.durum.secili >= 0) secimiKaldir(true); };
  sahne.dinleyen = (dt) => {
    if (!zaman.oynuyor) return false;
    const T = zaman.T + dt * (sahne.son - sahne.bas) / 16;
    if (T >= sahne.son) { zamanKur(sahne.son); oynat(false); return true; }
    zamanKur(T);
    return true;
  };
  $('#oynat path').setAttribute('d', SIMGE.oynat);
  // Son geliş, sayfa yüklenmeden okunur; aynı gün içindeki yenilemeler onu ezmez.
  const durum = await al('/api/durum');
  veri = { demo: durum.demo, notlar: [], alanlar: [] };
  const oturum = sessionStorage.getItem('evren.gelis');
  sonGelis = oturum ? Number(oturum) || null : hatirla('sonGelis');
  if (!oturum) sessionStorage.setItem('evren.gelis', String(sonGelis ?? 0));
  sahne.durum.gizliAlan = new Set(hatirla('gizliAlan') ?? []);
  veri = null;
  adimSec(1);
  await yukle();
  sakla('sonGelis', Date.now());
  for (const [id, alan] of [['#ac-oneri', 'oneri'], ['#ac-tarihsiz', 'tarihsiz'], ['#ac-yazilmamis', 'yazilmamis']]) {
    const k = $(id);
    k.checked = hatirla(alan) ?? true;
    sahne.durum[alan] = k.checked;
    k.onchange = () => { sakla(alan, k.checked); sahne.ayarla({ [alan]: k.checked }); gunYazisi(); };
  }
  gunYazisi(); sahne.uyandir();
  addEventListener('resize', () => { sahne.solBosluk = innerWidth > 760 ? $('#sol').offsetWidth : 0; if (sahne.durum.secili >= 0) sahne.sagBosluk = innerWidth > 760 ? $('#sag').offsetWidth : 0; cubukCiz(); });

  const canli = new EventSource('/api/canli');
  let koptu = false;
  canli.onerror = () => { if (!koptu) { koptu = true; setTimeout(() => { if (koptu) ileti('Sunucu kapandı. Hafiza Evreni dosyasına yeniden çift tıkla.'); }, 5000); } };
  canli.onopen = () => { if (koptu) { koptu = false; $('#ileti').hidden = true; yukle().catch(() => {}); } };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - yuklendi > 3 * 60e3 && !zaman.oynuyor) { yukle().then(() => sakla('sonGelis', Date.now())).catch(() => {}); }
  });
  window.evren = { sahne, sec, secimiKaldir, zamanKur, oynat, ara, yukle, get veri() { return veri; } };
}
basla().catch(() => ileti('Harita yüklenemedi. Sunucunun açık olduğunu denetle.'));
