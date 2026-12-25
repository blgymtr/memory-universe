import test from 'node:test';
import assert from 'node:assert/strict';
import { kur, not, adlar, SIMDI } from './yardim.mjs';
import { baslikOku } from '../src/gizlilik.mjs';
import { gitCoz } from '../src/okuyucu.mjs';
import { oneriBul } from '../src/oneri.mjs';

const acik = { visibility: 'internal' };

test('başlık: JSON, YAML, BOM, CRLF ve başlıksız not', () => {
  assert.equal(baslikOku('\uFEFF---\r\n{"kind":"note"}\r\n---\r\n# A').ust.kind, 'note');
  const y = baslikOku('---\ntitle: "Uzun ad"\ntags: [bir, iki]\naliases:\n  - öteki\n---\ngövde\n---\nson');
  assert.deepEqual([y.ust.title, y.ust.tags, y.ust.aliases], ['Uzun ad', ['bir', 'iki'], ['öteki']]);
  assert.equal(y.govde, 'gövde\n---\nson');
  assert.equal(baslikOku('# Düz').durum, 'yok');
  assert.equal(baslikOku('---\n{"a": \n---\n').durum, 'bozuk');
  assert.equal(baslikOku('---\nkapanmayan: evet\n').durum, 'bozuk');
});

test('bağlar: ad, yol, takma ad, başlık parçası, Türkçe harf, md bağlantısı', () => {
  const h = kur({
    'notes/a/bir.md': not(acik, '# Bir\n[[iki]] [[notes/b/uc|üçüncü]] [[Dördüncü Takma]] [[İKİ#Bölüm]] [beş](../b/bes.md) [[yok-boyle]]'),
    'notes/a/iki.md': not(acik, '# İki'),
    'notes/b/uc.md': not(acik, '# Üç'),
    'notes/b/dort.md': not({ ...acik, aliases: ['Dördüncü Takma'] }, '# Dört'),
    'notes/b/bes.md': not(acik, '# Beş'),
  });
  const bir = h.notlar.find((n) => n.ad === 'Bir');
  assert.equal(bir.derece, 4);
  assert.equal(h.baglar.find((b) => [h.notlar[b.a].ad, h.notlar[b.b].ad].includes('İki')).sayi, 2);
  assert.match(bir.metin, /yok-boyle/);
  assert.doesNotMatch(bir.metin, /\[\[(?!@)/, 'çözülmeyen bağ düz yazı olur');
});

test('araç klasörü, yedek, şablon, makine çıktısı ve kök talimat atlanır', () => {
  const h = kur({
    '.claude/skills/x/SKILL.md': '# Skill', '.kiro/.skill-backups/y.md': '# Yedek', 'AGENTS.md': '# Talimat',
    '📋 Templates/Kisi.md': '# Şablon', 'daily/v3/2026-06-01.md': not({ generated: true }, '# Çıktı'),
    'notes/eski-yedek/z.md': '# Z', 'notes/a/kalan.md': '# Kalan',
  });
  assert.deepEqual(adlar(h), ['Kalan']);
  assert.equal(h.sayim.belirsiz, 0);
});

test('alanlar: klasör, proje, kavram klasörü', () => {
  const h = kur({
    'notes/Bahçe/a.md': '# A', 'notes/b.md': not({ project: 'odak' }, '# B'), 'knowledge/concepts/c.md': '# C',
    'knowledge/concepts/d.md': not({ project: 'bahce' }, '# D'), 'notes/e.md': '# E',
  });
  assert.deepEqual(Object.fromEntries(h.alanlar.map((a) => [a.id, [a.ad, a.sayi]])), { bahce: ['Bahçe', 2], odak: ['Odak', 1], kavramlar: ['Kavramlar', 1], genel: ['Genel', 1] });
});

test('alan adı ayardan gelirse o yazılır', () => {
  const h = kur({ 'notes/side-projects/a.md': '# A', 'notes/okuma/b.md': '# B' }, { alanAdlari: { 'side-projects': 'Yan işler' } });
  assert.deepEqual(h.alanlar.map((a) => a.ad).sort(), ['Okuma', 'Yan işler']);
});

const c = (iso) => `@@${Date.parse(iso) / 1000}`;
test('tarihler: kesinlik derecesi kanıttan gelir, kanıt yoksa bilinmiyor', () => {
  const git = [c('2026-06-01T20:30:00Z'), '', 'A\tnotes/a/ilk.md', c('2026-06-02T20:30:00Z'), '', 'A\tnotes/a/gunluk.md', 'M\tnotes/a/ilk.md',
    c('2026-06-20T20:30:00Z'), '', 'A\tnotes/a/seyrek.md', 'R090\tnotes/a/eski.md\tnotes/a/gunluk.md'].join('\n');
  const h = kur({
    'notes/a/ilk.md': '# ilk', 'notes/a/gunluk.md': '# gunluk', 'notes/a/seyrek.md': '# seyrek',
    'notes/a/kesin.md': not({ created: '2026-05-03' }, '# kesin'), 'notes/a/yok.md': '# yok',
    'notes/a/gelecek.md': not({ created: '2031-01-01' }, '# gelecek'), 'notes/a/sahte.md': not({ created: '2026-02-31' }, '# sahte'),
    'notes/a/kayitli.md': '# kayitli',
    'receipts/1.md': not({ refs: ['notes/a/kayitli.md'], visibility: 'internal', created_at: '2026-06-10T10:00:00Z' }, 'iş'),
  }, { git });
  const t = Object.fromEntries(h.notlar.map((n) => [n.ad, n]));
  assert.deepEqual(Object.fromEntries(Object.entries(t).map(([k, n]) => [k, n.tur])),
    { ilk: 'engec', gunluk: 'gun', seyrek: 'engec', kesin: 'kesin', yok: null, gelecek: null, sahte: null, kayitli: 'engec' });
  assert.equal(t.yok.dogum, null);
  assert.equal(h.sayim.tarihsiz, 3);
  assert.equal(t.ilk.son, Date.parse('2026-06-02T20:30:00Z'));
  assert.equal(t.kayitli.kayitlar[0].metin, 'iş');
  assert.ok(h.notlar.every((n) => n.dogum === null || n.dogum <= SIMDI));
});

test('git: yeniden adlandırma geçmişi taşır', () => {
  const g = gitCoz([c('2026-01-01T00:00:00Z'), 'A\tx/a.md', c('2026-01-02T00:00:00Z'), 'R100\tx/a.md\tx/b.md'].join('\n'));
  assert.equal(g.get('x/b.md').ilk, Date.parse('2026-01-01T00:00:00Z'));
  assert.equal(g.has('x/a.md'), false);
});

test('öneri: benzer ve bağsız notları bulur, bağlıları ve ilgisizleri önermez', () => {
  const ari = 'Kovan sıcaklığı sensörle ölçülür, bal akışı ağırlıktan izlenir, işçi arılar kanat çırpar.';
  const dosyalar = {
    'notes/a/kovan.md': `# Kovan\n${ari}`, 'notes/b/tarti.md': `# Tartı\n${ari} Yük hücresi pil ister.`,
    'notes/a/film.md': '# Film\nİskele sahnesi gece çekilir, sokak lambası sarı, yüz gölgede kalır, vapur düdüğü uzaktan.',
    'notes/b/ekmek.md': '# Ekmek\nHamur mayalanır, un tartılır, fırın ısınır, kabuk çıtırdar, tuz unutulmaz.',
  };
  for (let i = 0; i < 8; i++) dosyalar[`notes/c/dolgu-${i}.md`] = `# Dolgu ${i}\nkonu${i}a konu${i}b konu${i}c konu${i}d konu${i}e konu${i}f`;
  const h = kur(dosyalar);
  const o = oneriBul(h).map((x) => [h.notlar[x.a].ad, h.notlar[x.b].ad].sort().join('+'));
  assert.deepEqual(o, ['Kovan+Tartı']);
  // Bağın yönü fark etmez: hangi not ötekini gösterirse göstersin öneri kalkar.
  assert.deepEqual(oneriBul(kur({ ...dosyalar, 'notes/a/kovan.md': `${dosyalar['notes/a/kovan.md']}\n[[tarti]]` })), []);
  assert.deepEqual(oneriBul(kur({ ...dosyalar, 'notes/b/tarti.md': `${dosyalar['notes/b/tarti.md']}\n[[kovan]]` })), []);
});
