// 3B sahne: elle yazılmış WebGL2. Yalnız bir şey değişince çizer, boşta ekran kartını yormaz.
import { yerlestir, ayHalkalari } from './yerlesim.js';

const FOV = 0.72;
const PIGMENT = ['#e0aa4e', '#63bfa0', '#dd7263', '#7d9be6', '#b3c065', '#cf9468', '#bd92d2', '#6fbbd0', '#e094ad', '#d9ceb5', '#88b873', '#c7a0a0'];
const KREM = [0.95, 0.92, 0.84];
const GUN = 86400e3;
const YARI_OMUR = 14 * GUN;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const kis = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const yumusak = (x) => { x = kis(x); return x * x * (3 - 2 * x); };

const NOKTA_V = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 renk; layout(location=2) in vec4 o;
uniform mat4 vp; uniform float olcek, dpr, kay; out vec3 r; out vec2 s; out float cek, gor, boy;
void main(){ vec4 c=vp*vec4(p,1.); c.x+=kay*c.w; gl_Position=c;
 float cekirdek=clamp(o.x*olcek/max(c.w,.1),1.5*dpr,(o.z>1.5?40.:13.)*dpr); float kat=o.z>1.5?1.15:(o.z>.5?1.6:mix(3.,7.,o.y));
 boy=min(cekirdek*kat*2.,900.); gl_PointSize=boy; cek=cekirdek*2./boy; r=renk; s=o.yz; gor=o.w;
 if(o.w<.004||c.w<.5) gl_Position=vec4(2.,2.,2.,1.); }`;
// s.x parlaklık, s.y tür: 0 dolu, 1 içi boş (tarihi bilinmiyor), 2 dalga
const NOKTA_F = `#version 300 es
precision highp float; in vec3 r; in vec2 s; in float cek, gor, boy; out vec4 cikti;
void main(){ float d=length(gl_PointCoord*2.-1.); if(d>1.) discard; float px=2./boy; vec3 c;
 if(s.y>1.5) c=r*smoothstep(1.,1.-px*1.5,d)*smoothstep(1.-px*4.5,1.-px*2.5,d);
 else if(s.y>.5) c=r*.75*smoothstep(px*1.6,0.,abs(d-cek)-px*.5);
 else { float g=smoothstep(cek+px,cek-px,d), h=max(0.,exp(-d*d*5.5)-.0041);
  float ic=clamp(1.-d/cek*.6,0.,1.);
  c=mix(r,vec3(.98,.96,.9),(.12+.5*s.x)*ic)*g*(.34+.66*s.x)+r*h*s.x*.42*(1.-g); }
 cikti=vec4(c*gor,0.); }`;
const CIZGI_V = `#version 300 es
layout(location=0) in vec2 k; layout(location=1) in vec3 a; layout(location=2) in vec3 b; layout(location=3) in vec4 renk; layout(location=4) in vec4 o;
uniform mat4 vp; uniform vec2 ekran; uniform float kay; out vec4 r; out vec3 t;
void main(){ vec4 A=vp*vec4(a,1.),B=vp*vec4(b,1.); if(A.w<.5&&B.w<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
 if(A.w<.5) A=mix(A,B,(.5-A.w)/(B.w-A.w)); if(B.w<.5) B=mix(B,A,(.5-B.w)/(A.w-B.w));
 A.x+=kay*A.w; B.x+=kay*B.w; vec2 pa=A.xy/A.w*ekran,pb=B.xy/B.w*ekran; vec2 y=pb-pa; float l=length(y); y=l>1e-4?y/l:vec2(1.,0.);
 float e=o.x*.5+1.; vec4 P=k.x<.5?A:B; vec2 q=(k.x<.5?pa:pb)+vec2(-y.y,y.x)*k.y*e; gl_Position=vec4(q/ekran*P.w,0.,P.w);
 r=renk; t=vec3(k.y*e,o.x*.5,mix(o.z,o.w,k.x)/max(o.y,.0001)); if(o.y<=0.) t.z=0.; }`;
const CIZGI_F = `#version 300 es
precision highp float; in vec4 r; in vec3 t; out vec4 c;
void main(){ float a=smoothstep(t.y+.6,t.y-.6,abs(t.x)); if(t.z>0.){ float f=fract(t.z); a*=smoothstep(0.,.08,f)*smoothstep(.55,.47,f);} c=vec4(r.rgb*r.a*a,0.); }`;

export class Sahne {
  constructor(tuval, etiketKatmani) {
    this.tuval = tuval;
    this.katman = etiketKatmani;
    const gl = tuval.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl) throw new Error('WebGL2 yok');
    this.gl = gl;
    this.kamera = { hedef: [0, 0, 0], yon: 0.5, egim: 0.72, uzak: 300 };
    this.varis = null;
    this.T = Infinity;
    this.durum = { secili: -1, ustunde: -1, adim: 1, gizliAlan: new Set(), oneri: true, tarihsiz: true, yazilmamis: true, bulunan: null };
    this.sagBosluk = 0; this.solBosluk = 0; this.kayma = 0;
    this.etiketler = new Map();
    this.kirli = true;
    this.oynuyor = false;
    this.dinleyen = null;
    this.#hazirla();
    tuval.addEventListener('webglcontextlost', (e) => e.preventDefault());
    tuval.addEventListener('webglcontextrestored', () => { this.#hazirla(); this.uyandir(); });
    new ResizeObserver(() => this.uyandir()).observe(tuval);
    this.#girdi();
  }

  #program(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [tur, kod] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const s = gl.createShader(tur);
      gl.shaderSource(s, kod); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    const u = {};
    for (const ad of ['vp', 'olcek', 'dpr', 'kay', 'ekran']) u[ad] = gl.getUniformLocation(p, ad);
    return { p, u };
  }

  #hazirla() {
    const gl = this.gl;
    this.nokta = this.#program(NOKTA_V, NOKTA_F);
    this.cizgi = this.#program(CIZGI_V, CIZGI_F);
    const ozellik = (yer, boy, adim, kayik, bolen) => {
      gl.enableVertexAttribArray(yer);
      gl.vertexAttribPointer(yer, boy, gl.FLOAT, false, adim * 4, kayik * 4);
      if (bolen) gl.vertexAttribDivisor(yer, 1);
    };
    this.noktaVao = gl.createVertexArray(); this.noktaTampon = gl.createBuffer();
    gl.bindVertexArray(this.noktaVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.noktaTampon);
    ozellik(0, 3, 10, 0); ozellik(1, 3, 10, 3); ozellik(2, 4, 10, 6);
    this.cizgiVao = gl.createVertexArray(); this.cizgiTampon = gl.createBuffer();
    gl.bindVertexArray(this.cizgiVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW);
    ozellik(0, 2, 2, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cizgiTampon);
    ozellik(1, 3, 14, 0, 1); ozellik(2, 3, 14, 3, 1); ozellik(3, 4, 14, 6, 1); ozellik(4, 4, 14, 10, 1);
    gl.bindVertexArray(null);
  }

  /** Yeni veri. Kamera yalnız ilk yüklemede yerine oturur. */
  yukle(veri) {
    const ilk = !this.veri;
    this.veri = veri;
    const y = yerlestir(veri);
    Object.assign(this, y);
    this.alanRengi = new Map(veri.alanlar.map((a, i) => [a.id, hex(PIGMENT[i % PIGMENT.length])]));
    this.renk = veri.notlar.map((n) => this.alanRengi.get(n.alan));
    this.boy = veri.notlar.map((n) => 0.62 + 0.2 * Math.sqrt(Math.min(n.derece, 16)));
    this.gor = new Float32Array(veri.notlar.length).fill(1);
    this.halkalar = y.galaksiler.map((g) => ayHalkalari(g, veri.notlar));
    this.komsu = veri.notlar.map(() => new Set());
    for (const [a, b] of veri.baglar) { this.komsu[a].add(b); this.komsu[b].add(a); }
    const doganlar = veri.notlar.map((n) => n.dogum).filter((t) => t !== null);
    this.bas = doganlar.length ? Math.min(...doganlar) : veri.simdi - 30 * GUN;
    this.son = veri.simdi;
    this.buyume = Math.max(GUN, (this.son - this.bas) / 70);
    this.yollar = veri.baglar.map(([a, b]) => this.#egri(a, b));
    for (const e of this.etiketler.values()) e.el.remove();
    this.etiketler.clear();
    if (ilk) this.butunuGor(true);
    this.uyandir();
  }

  #egri(a, b, kabarma = 1) {
    const p = this.yer, A = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]], B = [p[b * 3], p[b * 3 + 1], p[b * 3 + 2]];
    const l = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
    const ayni = this.veri.notlar[a].alan === this.veri.notlar[b].alan;
    const yuk = (ayni ? 0.10 : 0.2) * l * kabarma, n = ayni ? 7 : 18, c = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, h = 4 * t * (1 - t) * yuk;
      c.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + h, A[2] + (B[2] - A[2]) * t);
    }
    return { c, l, ayni };
  }

  // ---- durum ----
  gorunur(i) {
    const n = this.veri.notlar[i], d = this.durum;
    if (d.gizliAlan.has(n.alan)) return false;
    if (n.dogum === null) return d.tarihsiz && (d.yazilmamis || n.yazili);
    return n.dogum <= this.T && (d.yazilmamis || n.yazili);
  }
  tazelik(i) {
    const n = this.veri.notlar[i];
    if (n.dogum === null) return 0;
    let son = n.dogum;
    for (const t of n.olaylar) { if (t > this.T) break; son = t; }
    return 2 ** (-Math.max(0, Math.min(this.T, this.son) - son) / YARI_OMUR);
  }
  cevre(i, adim) {
    const s = new Set([i]);
    let uc = [i];
    for (let k = 0; k < adim; k++) {
      const yeni = [];
      for (const x of uc) for (const y of this.komsu[x]) {
        if (s.has(y) || (this.veri.notlar[y].dizin && k > 0)) continue;
        s.add(y); if (!this.veri.notlar[y].dizin) yeni.push(y);
      }
      uc = yeni;
    }
    return s;
  }
  ayarla(degisen) { Object.assign(this.durum, degisen); this.odak = null; this.uyandir(); }
  zaman(T) { this.T = T; this.uyandir(); }

  // ---- kamera ----
  #genislik() { return Math.max(320, this.tuval.clientWidth - this.sagBosluk - this.solBosluk); }
  uc(hedef, uzak, sure = 0.75) {
    this.varis = { bas: structuredClone(this.kamera), hedef, uzak, gecen: 0, sure };
    this.uyandir();
  }
  sigdir(indisler, sure, enAz = 80) {
    const p = this.yer;
    // Her yıldızın çevresinde etiketine yer kalsın.
    this.#cercevele(indisler.flatMap((i) => [-5, 5].flatMap((d) => [[p[i * 3] + d, p[i * 3 + 1], p[i * 3 + 2]], [p[i * 3], p[i * 3 + 1] + d, p[i * 3 + 2]]])), sure, enAz);
  }
  /** Bütün galaksileri gösterir. */
  butunuGor(hemen) {
    const uclar = [];
    for (const g of this.galaksiler) {
      if (this.durum.gizliAlan.has(g.alan)) continue;
      for (let k = 0; k < 12; k++) {
        const t = k / 12 * Math.PI * 2, c = Math.cos(t) * (g.yaricap + 4), s = Math.sin(t) * (g.yaricap + 4);
        uclar.push([0, 1, 2].map((e) => g.merkez[e] + g.U[e] * c + g.V[e] * s));
      }
    }
    this.#cercevele(uclar, hemen ? 0 : 0.8, 40);
  }
  /** Noktaları boş alana tam sığdırır: hedefi ve uzaklığı birkaç adımda yaklaştırır. */
  #cercevele(uclar, sure, enAz) {
    if (!uclar.length) return;
    const G = Math.max(1, this.tuval.clientWidth), H = Math.max(1, this.tuval.clientHeight), en = this.#genislik() / G;
    const orta = [0, 1, 2].map((e) => uclar.reduce((t, u) => t + u[e], 0) / uclar.length);
    const cap = Math.max(...uclar.map((u) => Math.hypot(u[0] - orta[0], u[1] - orta[1], u[2] - orta[2])));
    // Kamera hiçbir adımda noktaların içine girmez; girerse izdüşüm ters döner ve hesap dağılır.
    const enYakin = Math.max(enAz, cap * 1.25);
    const asil = this.kamera, k = this.kamera = { ...structuredClone(asil), hedef: orta, uzak: enYakin * 3 };
    for (let t = 0; t < 14; t++) {
      this.#matris();
      const m = this.m, sinir = [Infinity, Infinity, -Infinity, -Infinity];
      for (const [X, Y, Z] of uclar) {
        const w = Math.max(1, m[3] * X + m[7] * Y + m[11] * Z + m[15]);
        const x = (m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w, y = (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w;
        sinir[0] = Math.min(sinir[0], x); sinir[1] = Math.min(sinir[1], y); sinir[2] = Math.max(sinir[2], x); sinir[3] = Math.max(sinir[3], y);
      }
      const ust = 1 - 88 / H, alt = -1 + 56 / H, yan = en - 48 / G;
      const oran = Math.max((sinir[2] - sinir[0]) / 2 / yan, (sinir[3] - sinir[1]) / (ust - alt));
      const o = k.uzak * Math.tan(FOV / 2), dx = (sinir[0] + sinir[2]) / 2 * o * G / H, dy = ((sinir[1] + sinir[3]) / 2 - (ust + alt) / 2) * o;
      k.hedef = k.hedef.map((h, e) => h + this.eksen.x[e] * dx + this.eksen.y[e] * dy);
      k.uzak = Math.max(enYakin, k.uzak * oran);
    }
    this.kamera = asil;
    this.uc(k.hedef, k.uzak, sure);
  }
  gitAlan(id) { const g = this.galaksiler.find((x) => x.alan === id); if (g) this.sigdir(g.liste); }

  #matris() {
    const k = this.kamera, ce = Math.cos(k.egim), se = Math.sin(k.egim), cy = Math.cos(k.yon), sy = Math.sin(k.yon);
    const z = [ce * sy, se, ce * cy], x = [cy, 0, -sy], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    const goz = k.hedef.map((h, e) => h + z[e] * k.uzak);
    const nokta = (a) => -(a[0] * goz[0] + a[1] * goz[1] + a[2] * goz[2]);
    const f = 1 / Math.tan(FOV / 2), fx = f * this.tuval.clientHeight / Math.max(1, this.tuval.clientWidth);
    // z sabit: derinlik sınaması yok, yalnız w kullanılır.
    this.m = new Float32Array([
      fx * x[0], f * y[0], 0, -z[0], fx * x[1], f * y[1], 0, -z[1], fx * x[2], f * y[2], 0, -z[2],
      fx * nokta(x), f * nokta(y), 0, -nokta(z)]);
    this.eksen = { x, y };
  }
  izdusum(X, Y, Z) {
    const m = this.m, w = m[3] * X + m[7] * Y + m[11] * Z + m[15];
    if (w < 0.5) return null;
    const G = this.tuval.clientWidth, H = this.tuval.clientHeight;
    return [((m[0] * X + m[4] * Y + m[8] * Z + m[12]) / w + this.kayma) * 0.5 * G + G / 2, H / 2 - (m[1] * X + m[5] * Y + m[9] * Z + m[13]) / w * 0.5 * H, w];
  }

  // ---- döngü ----
  uyandir() { this.kirli = true; if (!this.dongude && !this.elle) { this.dongude = true; this.once = 0; requestAnimationFrame(this.#kare); } }
  #kare = (an) => {
    const dt = this.once ? Math.min(0.05, (an - this.once) / 1000) : 1 / 60;
    this.once = an;
    if (this.adim(dt)) requestAnimationFrame(this.#kare); else this.dongude = false;
  };
  /** Bir kare ilerler. Sürecek hareket varsa true. */
  adim(dt) {
    if (!this.veri) return false;
    this.kirli = false;
    let surer = this.dinleyen?.(dt) ?? false;
    if (this.varis) {
      const v = this.varis;
      v.gecen += dt;
      const t = v.sure ? kis(v.gecen / v.sure) : 1, e = 1 - (1 - t) ** 3;
      this.kamera.hedef = v.bas.hedef.map((b, i) => b + (v.hedef[i] - b) * e);
      this.kamera.uzak = v.bas.uzak * (v.uzak / v.bas.uzak) ** e;
      if (t >= 1) this.varis = null; else surer = true;
    }
    const hedefKayma = (this.solBosluk - this.sagBosluk) / Math.max(1, this.tuval.clientWidth);
    this.kayma += (hedefKayma - this.kayma) * kis(dt * 9);
    if (Math.abs(hedefKayma - this.kayma) > 0.0008) surer = true; else this.kayma = hedefKayma;

    const d = this.durum;
    this.odak ??= d.secili >= 0 ? (d.adim ? this.cevre(d.secili, d.adim) : null) : d.bulunan ?? undefined;
    const odak = this.odak;
    for (let i = 0; i < this.gor.length; i++) {
      const h = odak && !odak.has(i) ? 0.13 : 1, f = h - this.gor[i];
      if (Math.abs(f) > 0.004) { this.gor[i] += f * kis(dt * 9); surer = true; } else this.gor[i] = h;
    }
    this.#ciz();
    return surer || this.kirli;
  }

  #dogumPayi(t) { return this.T >= this.son ? 1 : yumusak((this.T - t) / this.buyume); }

  #ciz() {
    const gl = this.gl, dpr = Math.min(2, devicePixelRatio || 1);
    const G = Math.max(1, Math.round(this.tuval.clientWidth * dpr)), H = Math.max(1, Math.round(this.tuval.clientHeight * dpr));
    if (this.tuval.width !== G || this.tuval.height !== H) { this.tuval.width = G; this.tuval.height = H; }
    this.#matris();
    const { notlar, baglar, oneriler } = this.veri, d = this.durum, p = this.yer;
    const gorunur = notlar.map((_, i) => this.gorunur(i));

    // Çizgiler
    const C = [];
    const ekle = (c, i, r, a, en, kesik, s0, s1) => C.push(c[i], c[i + 1], c[i + 2], c[i + 3], c[i + 4], c[i + 5], r[0], r[1], r[2], a, en * dpr, kesik, s0, s1);
    this.galaksiler.forEach((g, gi) => {
      if (d.gizliAlan.has(g.alan)) return;
      const r = this.alanRengi.get(g.alan), canli = g.liste.filter((i) => gorunur[i]);
      if (!canli.length) return;
      // Kabuk: galaksinin bu tarihteki boyu.
      const dis = Math.max(...canli.map((i) => g.halka[g.liste.indexOf(i)])) + 4.2;
      g.simdikiBoy = dis;
      const sonuk = this.odak ? 0.45 : 1;
      const cember = (R, a, en, dilim) => {
        const c = [];
        for (let k = 0; k <= dilim; k++) {
          const t = k / dilim * Math.PI * 2, cs = Math.cos(t) * R, sn = Math.sin(t) * R;
          for (let e = 0; e < 3; e++) c.push(g.merkez[e] + g.U[e] * cs + g.V[e] * sn);
        }
        for (let k = 0; k < dilim; k++) ekle(c, k * 3, r, a, en, 0, 0, 0);
      };
      cember(dis, 0.30 * sonuk, 1.1, 72);
      for (const h of this.halkalar[gi]) if (h.t <= this.T && h.r < dis) cember(h.r, 0.13 * sonuk, 1, 56);
    });
    const cizYol = (y, renk, a, en, kesik, buyume) => {
      const n = y.c.length / 3 - 1, son = n * buyume;
      for (let k = 0; k < son; k++) ekle(y.c, k * 3, renk, a, en, kesik, y.l * k / n, y.l * (k + 1) / n);
    };
    const seyrek = Math.min(1, Math.sqrt(400 / Math.max(1, baglar.length))); // çok bağ varken yumak olmasın
    baglar.forEach(([a, b], k) => {
      if (!gorunur[a] || !gorunur[b]) return;
      const secimde = d.secili === a || d.secili === b, uzerinde = d.ustunde === a || d.ustunde === b;
      if ((notlar[a].dizin || notlar[b].dizin) && !secimde) return;
      const g = Math.min(this.gor[a], this.gor[b]), y = this.yollar[k];
      const r = this.renk[a].map((v, e) => (v + this.renk[b][e]) / 2);
      const t = Math.max(notlar[a].dogum ?? 0, notlar[b].dogum ?? 0);
      cizYol(y, r, (secimde || uzerinde ? 0.85 : (y.ayni ? 0.34 : 0.22) * seyrek) * g * g, secimde || uzerinde ? 1.8 : 1.1, 0, this.#dogumPayi(t));
    });
    if (d.oneri && this.T >= this.son) for (const o of oneriler) {
      if (o.durum === 'ret' || !gorunur[o.a] || !gorunur[o.b]) continue;
      const secimde = d.secili === o.a || d.secili === o.b;
      const g = secimde ? 1 : Math.min(this.gor[o.a], this.gor[o.b]);
      o.yol_ ??= this.#egri(o.a, o.b, -1.1);
      cizYol(o.yol_, KREM, (o.durum === 'kabul' ? 0.6 : secimde ? 0.6 : 0.15) * g * g, o.durum === 'kabul' ? 1.7 : 1.3, o.durum === 'kabul' ? 1.3 : 3.4, 1);
    }

    // Yıldızlar
    const Y = [];
    const oneriUcu = d.secili >= 0 && d.oneri ? new Set(oneriler.filter((o) => o.durum !== 'ret' && (o.a === d.secili || o.b === d.secili)).map((o) => (o.a === d.secili ? o.b : o.a))) : null;
    notlar.forEach((n, i) => {
      if (!gorunur[i]) return;
      const taz = this.tazelik(i), r0 = this.renk[i], x = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
      const pay = n.dogum === null ? 1 : this.#dogumPayi(n.dogum);
      const vurgu = i === d.secili || i === d.ustunde;
      const g = vurgu ? 1 : oneriUcu?.has(i) ? Math.max(0.6, this.gor[i]) : this.gor[i];
      const gri = 0.42 * (1 - taz), ort = (r0[0] + r0[1] + r0[2]) / 3 * 0.9;
      const r = r0.map((v) => v * (1 - gri) + ort * gri);
      const parlak = 0.06 + 0.94 * taz;
      Y.push(...x, ...r, this.boy[i] * (0.35 + 0.65 * pay) * (vurgu ? 1.3 : 1), vurgu ? Math.max(0.75, parlak) : parlak, n.dogum === null ? 1 : 0, g * pay * (n.dogum === null ? 0.9 : 1));
      if (i === d.secili) Y.push(...x, ...KREM, this.boy[i] * 3.1 + 0.8, 1, 2, 0.8);
      // Doğum dalgası: yalnız geçmiş oynarken.
      if (this.T < this.son && n.dogum !== null) {
        const q = (this.T - n.dogum) / (this.buyume * 2.4);
        if (q < 1) Y.push(...x, ...r0, this.boy[i] + 7 * yumusak(q), 1, 2, (1 - q) * 0.8 * g);
      }
    });

    gl.viewport(0, 0, G, H);
    gl.clearColor(0.043, 0.082, 0.078, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(this.cizgi.p);
    gl.uniformMatrix4fv(this.cizgi.u.vp, false, this.m); gl.uniform2f(this.cizgi.u.ekran, G / 2, H / 2); gl.uniform1f(this.cizgi.u.kay, this.kayma);
    gl.bindVertexArray(this.cizgiVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.cizgiTampon);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(C), gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, C.length / 14);
    gl.useProgram(this.nokta.p);
    gl.uniformMatrix4fv(this.nokta.u.vp, false, this.m); gl.uniform1f(this.nokta.u.olcek, H / 2 / Math.tan(FOV / 2)); gl.uniform1f(this.nokta.u.dpr, dpr); gl.uniform1f(this.nokta.u.kay, this.kayma);
    gl.bindVertexArray(this.noktaVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.noktaTampon);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(Y), gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.POINTS, 0, Y.length / 10);
    this.sayac = { cizgi: C.length / 14, nokta: Y.length / 10 };
    this.#etiketle(gorunur, oneriUcu);
  }

  /** Yazılar yakınlığa göre çıkar ve üst üste binmez. */
  #etiketle(gorunur, oneriUcu) {
    const { notlar } = this.veri, d = this.durum, p = this.yer;
    const G = this.tuval.clientWidth, H = this.tuval.clientHeight, olcek = H / 2 / Math.tan(FOV / 2);
    const aday = [];
    for (const g of this.galaksiler) {
      if (d.gizliAlan.has(g.alan) || !g.liste.some((i) => gorunur[i])) continue;
      const boy = (g.simdikiBoy ?? g.yaricap);
      const m = this.izdusum(...g.merkez);
      if (!m) continue;
      const px = boy * olcek / m[2];
      // Ad, diskin ekrandaki üst kenarına oturur.
      let ust = null;
      for (let k = 0; k < 24; k++) {
        const t = k / 24 * Math.PI * 2, c = Math.cos(t) * boy, s = Math.sin(t) * boy;
        const q = this.izdusum(...[0, 1, 2].map((e) => g.merkez[e] + g.U[e] * c + g.V[e] * s));
        if (q && (!ust || q[1] < ust[1])) ust = q;
      }
      if (ust) aday.push({ k: `g:${g.alan}`, ad: g.ad, x: m[0], y: ust[1] - 13, tur: 'galaksi', on: 5000 + px, g: this.odak ? 0.5 : 1, en: g.ad.length * 11 + 14, by: 24, renk: this.alanRengi.get(g.alan) });
    }
    notlar.forEach((n, i) => {
      if (!gorunur[i]) return;
      const q = this.izdusum(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      if (!q || q[0] < -60 || q[0] > G + 60 || q[1] < 0 || q[1] > H) return;
      const vurgu = i === d.secili || i === d.ustunde, komsuluk = this.odak?.has(i) || oneriUcu?.has(i);
      const birim = olcek / q[2]; // bir birimin piksel karşılığı
      if (!vurgu && !komsuluk && (birim < 3.4 || this.odak)) return;
      const cap = i === d.secili ? Math.min((this.boy[i] * 3.1 + 0.8) * birim, 40) * 1.1 : Math.min(this.boy[i] * birim, 13);
      const ad = n.ad.length > 36 && !vurgu ? `${n.ad.slice(0, 34).trimEnd()}…` : n.ad;
      aday.push({ k: n.id, ad, x: q[0], y: q[1] + cap + 13, tur: vurgu ? 'yildiz secili' : 'yildiz', on: vurgu ? 9000 + (i === d.ustunde) : (komsuluk ? 6000 : 0) + this.boy[i] * 100 + this.tazelik(i) * 80 + (this.etiketler.has(n.id) ? 40 : 0),
        g: vurgu ? 1 : (komsuluk ? 0.95 : (0.55 + 0.45 * yumusak((birim - 3.4) / 2)) * (0.72 + 0.28 * this.tazelik(i))) * (n.dogum === null ? 1 : this.#dogumPayi(n.dogum)), en: ad.length * 6.5 + 8, by: 17 });
    });
    aday.sort((a, b) => b.on - a.on);
    const dolu = [], kalan = new Set();
    for (const a of aday) {
      if (kalan.size >= 90) break;
      const k = [a.x - a.en / 2, a.y - a.by / 2, a.x + a.en / 2, a.y + a.by / 2];
      if (a.on < 9000 && dolu.some((q) => k[0] < q[2] && k[2] > q[0] && k[1] < q[3] && k[3] > q[1])) continue;
      dolu.push(k); kalan.add(a.k);
      let e = this.etiketler.get(a.k);
      if (!e) {
        const el = document.createElement('div');
        this.katman.append(el);
        this.etiketler.set(a.k, e = { el });
      }
      if (e.ad !== a.ad) e.el.textContent = e.ad = a.ad;
      if (e.tur !== a.tur) e.el.className = `etiket ${e.tur = a.tur}`;
      if (a.renk && !e.renk) { e.renk = true; e.el.style.color = `rgb(${a.renk.map((v) => Math.round(120 + v * 135)).join()})`; }
      e.el.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px) translate(-50%,-50%)`;
      e.el.style.opacity = a.g.toFixed(2);
    }
    for (const [k, e] of this.etiketler) if (!kalan.has(k)) { e.el.remove(); this.etiketler.delete(k); }
  }

  bul(x, y) {
    let en = -1, eu = Infinity;
    const olcek = this.tuval.clientHeight / 2 / Math.tan(FOV / 2);
    for (let i = 0; i < this.gor.length; i++) {
      if (!this.gorunur(i)) continue;
      const q = this.izdusum(this.yer[i * 3], this.yer[i * 3 + 1], this.yer[i * 3 + 2]);
      if (!q) continue;
      const u = Math.hypot(q[0] - x, q[1] - y) - Math.min(this.boy[i] * olcek / q[2], 13);
      if (u < 11 && u < eu) { eu = u; en = i; }
    }
    return en;
  }

  #girdi() {
    const t = this.tuval;
    let bas = null;
    const yer = (e) => { const r = t.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    t.addEventListener('pointerdown', (e) => {
      bas = { x: e.clientX, y: e.clientY, tasi: e.button === 2 || e.button === 1 || e.shiftKey, yol: 0, tus: e.button };
      t.setPointerCapture(e.pointerId);
    });
    t.addEventListener('pointermove', (e) => {
      if (!bas) {
        const i = this.veri ? this.bul(...yer(e)) : -1;
        if (i !== this.durum.ustunde) { this.durum.ustunde = i; t.style.cursor = i >= 0 ? 'pointer' : ''; this.uyandir(); }
        return;
      }
      const dx = e.clientX - bas.x, dy = e.clientY - bas.y;
      bas.x = e.clientX; bas.y = e.clientY; bas.yol += Math.abs(dx) + Math.abs(dy);
      if (bas.yol < 4) return;
      this.varis = null;
      const k = this.kamera;
      if (bas.tasi) {
        const o = k.uzak * 2 * Math.tan(FOV / 2) / t.clientHeight;
        k.hedef = k.hedef.map((h, e2) => h - this.eksen.x[e2] * dx * o + this.eksen.y[e2] * dy * o);
      } else { k.yon -= dx * 0.005; k.egim = kis(k.egim + dy * 0.004, 0.08, 1.5); }
      this.uyandir();
    });
    const birak = (e) => {
      if (bas && bas.yol < 4 && bas.tus === 0 && e.type === 'pointerup') this.tiklandi?.(this.bul(...yer(e)));
      bas = null;
    };
    t.addEventListener('pointerup', birak);
    t.addEventListener('pointercancel', birak);
    t.addEventListener('pointerleave', () => { if (!bas && this.durum.ustunde >= 0) { this.durum.ustunde = -1; this.uyandir(); } });
    t.addEventListener('contextmenu', (e) => e.preventDefault());
    t.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.varis = null;
      const k = this.kamera, once = k.uzak;
      k.uzak = kis(k.uzak * Math.exp(kis(e.deltaY, -120, 120) * 0.0016), 14, this.evren * 6);
      // İmlecin altındaki yere doğru yaklaş.
      const [x, y] = yer(e), o = (once - k.uzak) * Math.tan(FOV / 2) / (t.clientHeight / 2);
      const mx = (x - t.clientWidth / 2 - this.kayma * t.clientWidth / 2) * o, my = (t.clientHeight / 2 - y) * o;
      k.hedef = k.hedef.map((h, i) => h + this.eksen.x[i] * mx + this.eksen.y[i] * my);
      this.uyandir();
    }, { passive: false });
  }
}
