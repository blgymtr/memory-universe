// Küçük Markdown çizici. HTML yorumlamaz; her şey düz metin düğümü olarak eklenir.
const yap = (etiket, ...c) => { const e = document.createElement(etiket); e.append(...c); return e; };

const SATIR_ICI = /(`+)([\s\S]+?)\1|\[\[@(\w+)\|([^\]]*)\]\]|!?\[([^\]]*)\]\(([^)\s]+)[^)]*\)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|~~([\s\S]+?)~~|(?<![\p{L}\p{N}*])\*([^*\n]+)\*(?!\*)|(?<![\p{L}\p{N}_])_([^_\n]+)_(?![\p{L}\p{N}_])/gu;

function ici(metin, git) {
  const c = [];
  let son = 0;
  for (const m of metin.matchAll(SATIR_ICI)) {
    if (m.index > son) c.push(metin.slice(son, m.index));
    son = m.index + m[0].length;
    if (m[1]) c.push(yap('code', m[2]));
    else if (m[3]) {
      const b = yap('button', m[4]);
      b.className = 'bag';
      b.addEventListener('click', () => git(m[3]));
      c.push(b);
    } else if (m[6]) {
      // Dış adres açılmaz: hiçbir şey bilgisayardan çıkmaz. Adres yazı olarak durur.
      const s = yap('span', m[5] || m[6]);
      s.className = 'adres'; s.title = m[6];
      c.push(s);
    } else if (m[7] ?? m[8]) c.push(yap('strong', ...ici(m[7] ?? m[8], git)));
    else if (m[9]) c.push(yap('s', ...ici(m[9], git)));
    else c.push(yap('em', ...ici(m[10] ?? m[11], git)));
  }
  if (son < metin.length) c.push(metin.slice(son));
  return c;
}

export function markdown(kaynak, git) {
  const parca = document.createDocumentFragment();
  const satirlar = kaynak.split('\n');
  let i = 0;
  const blokMu = (s) => /^(#{1,6}\s|\s*[-*+]\s|\s*\d+[.)]\s|>|```|~~~|\||\s*([-*_])(\s*\2){2,}\s*$)/.test(s);
  while (i < satirlar.length) {
    const s = satirlar[i];
    if (!s.trim()) { i++; continue; }
    const cit = s.match(/^\s*(```|~~~)/);
    if (cit) {
      const k = [];
      while (++i < satirlar.length && !satirlar[i].trim().startsWith(cit[1])) k.push(satirlar[i]);
      i++; parca.append(yap('pre', yap('code', k.join('\n')))); continue;
    }
    const b = s.match(/^(#{1,6})\s+(.*)$/);
    if (b) { parca.append(yap(`h${Math.min(4, Math.max(2, b[1].length))}`, ...ici(b[2], git))); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(s)) { parca.append(yap('hr')); i++; continue; }
    if (s.startsWith('>')) {
      const k = [];
      while (i < satirlar.length && satirlar[i].startsWith('>')) k.push(satirlar[i++].replace(/^>\s?/, '').replace(/^\[!(\w+)\][+-]?\s*/, ''));
      const q = yap('blockquote'); q.append(markdown(k.join('\n'), git)); parca.append(q); continue;
    }
    if (s.startsWith('|') && /^\|?[\s:|-]+$/.test(satirlar[i + 1] ?? '')) {
      const hucre = (r) => r.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|(?![^[]*\]\])/).map((h) => h.trim().replace(/\\\|/g, '|'));
      const t = yap('table'), bas = yap('tr', ...hucre(s).map((h) => yap('th', ...ici(h, git))));
      t.append(bas); i += 2;
      while (i < satirlar.length && satirlar[i].startsWith('|')) t.append(yap('tr', ...hucre(satirlar[i++]).map((h) => yap('td', ...ici(h, git)))));
      const d = yap('div', t); d.className = 'tablo'; parca.append(d); continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s/.test(s)) {
      const yigin = [];
      while (i < satirlar.length) {
        const m = satirlar[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
        if (!m) {
          if (satirlar[i].trim() && /^\s+/.test(satirlar[i]) && yigin.length) { yigin.at(-1).el.lastChild.append(' ', ...ici(satirlar[i].trim(), git)); i++; continue; }
          break;
        }
        const g = m[1].replace(/\t/g, '    ').length;
        while (yigin.length > 1 && g < yigin.at(-1).g) yigin.pop();
        if (!yigin.length || g > yigin.at(-1).g + 1) {
          const l = yap(/\d/.test(m[2]) ? 'ol' : 'ul');
          if (l.tagName === 'OL') l.start = parseInt(m[2], 10);
          (yigin.at(-1)?.el.lastChild ?? parca).append(l);
          yigin.push({ g, el: l });
        }
        const kutu = m[3].match(/^\[([ xX])\]\s+(.*)$/);
        yigin.at(-1).el.append(yap('li', ...(kutu ? [kutu[1] === ' ' ? '☐ ' : '☑ ', ...ici(kutu[2], git)] : ici(m[3], git))));
        i++;
      }
      continue;
    }
    const p = [s]; i++;
    while (i < satirlar.length && satirlar[i].trim() && !blokMu(satirlar[i])) p.push(satirlar[i++]);
    const el = yap('p');
    p.forEach((x, k) => { if (k) el.append(yap('br')); el.append(...ici(x.trim(), git)); });
    parca.append(el);
  }
  return parca;
}
