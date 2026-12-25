import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { kur, not, adlar } from './yardim.mjs';
import { oneriBul } from '../src/oneri.mjs';
import { sunucuKur } from '../src/sunucu.mjs';
import { bellekKaynagi } from '../src/kaynak.mjs';
import { demoKasasi } from '../src/demo.mjs';

const acik = { visibility: 'internal' };

test('gizliliğin her yazılışı tanınır', () => {
  const gizli = [
    '{"visibility":"private"}', '{"Visibility":"Private"}', '{"private":true}', '{"gizli":"evet"}', '{"tags":["#gizli/terapi"]}',
    'visibility: private', 'VİSİBİLİTY: PRIVATE', 'private: 1', 'tags: a, private', 'tags:\n  - private',
    '{"visibility":"private","visibility":"internal"}', '{"visibility":"internal","private":"doğru"}',
  ];
  gizli.forEach((b, i) => {
    const h = kur({ 'notes/a/x.md': not(b, '# X'), 'notes/a/y.md': '# Y' });
    assert.deepEqual(adlar(h), ['Y'], `${i}: ${b}`);
    assert.equal(h.sayim.belirsiz, 0, 'gizli not sayıya girmez');
  });
});

test('belirsiz görünürlük dışarıda kalır ve sayılır', () => {
  const belirsiz = {
    'notes/a/1.md': not('{"visibility":"belki"}', '# B1'), 'notes/a/2.md': not('{"visibility": null}', '# B2'),
    'notes/a/3.md': not('{"visibility":', '# B3'), 'notes/a/4.md': '---\nvisibility: internal\n# kapanmadı',
    'notes/a/5.md': '\n---\nvisibility: private\n---\n# B5', 'notes/a/6.md': '# B6\nbu yazı #gizli kalsın',
    'notes/şifreler/7.md': '# B7', 'notes/a/8.md': not('visibility: internal\nvisibility: public', '# B8'),
  };
  const h = kur({ ...belirsiz, 'notes/a/acik.md': '# Açık', 'notes/a/acik2.md': not('private: false', '# Açık2') });
  assert.deepEqual(adlar(h), ['Açık', 'Açık2']);
  assert.equal(h.sayim.belirsiz, 8);
});

// İçinde geçen her "zümrüt" bir sızıntıdır.
const SIZINTI = /z[uü]mr[uü]t|kaplan/i;
const KASA = {
  'notes/ozel-alan/zumrut-gunluk.md': not({ visibility: 'private', project: 'zumrut', aliases: ['Kaplan'] }, '# Zümrüt günlük\nfener iskele martı halat çapa yelken dümen pusula'),
  'notes/a/deniz.md': not(acik, '# Deniz\nfener iskele martı halat çapa yelken dümen pusula\n- [[zumrut-gunluk]] gizli bağ\n- [[zumrut-gunluk|örtülü]] Zümrüt\n- [[Kaplan]] takma\n- [md](../ozel-alan/zumrut-gunluk.md)\n- düz: Zümrüt Günlük\'e bak\n- yol: notes/ozel-alan/zumrut-gunluk.md\nKaplan\'ın sözü\n## Zümrüt günlük özeti\nburada zümrüt anlatılır\n### alt\nzümrüt yine\n## Kalan\ntemiz satır'),
  'notes/a/kiyi.md': not(acik, '# Kıyı\nfener iskele martı halat çapa yelken dümen pusula'),
  'notes/a/zumrut-gunluk-eki.md': not(acik, '# Zümrüt günlük eki'),
  'receipts/1.md': not({ refs: ['notes/a/deniz.md', 'notes/ozel-alan/zumrut-gunluk.md'], visibility: 'internal', created_at: '2026-06-01T10:00:00Z' }, 'zümrüt işlendi'),
  'receipts/2.md': not({ refs: ['notes/a/deniz.md'], visibility: 'internal', created_at: '2026-06-02T10:00:00Z' }, 'Zümrüt günlük de değişti'),
  'receipts/3.md': not({ refs: ['notes/a/deniz.md', 'notes/a/silinmis.md'], visibility: 'internal', created_at: '2026-06-03T10:00:00Z' }, 'zümrüt silindi'),
  'receipts/4.md': not({ refs: ['notes/a/deniz.md'], visibility: 'private', created_at: '2026-06-04T10:00:00Z' }, 'zümrüt kayıt'),
  'receipts/5.md': not({ refs: ['notes/a/deniz.md'], visibility: 'internal', created_at: '2026-06-05T10:00:00Z' }, 'temiz iş'),
};
const GIT = `@@1780000000\nA\tnotes/ozel-alan/zumrut-gunluk.md\nA\tnotes/a/deniz.md`;

test('gizli not haritada hiçbir biçimde geçmez', () => {
  const h = kur(KASA, { git: GIT });
  const o = oneriBul(h, { enAz: 0.01 });
  assert.doesNotMatch(JSON.stringify([h, o]), SIZINTI);
  assert.deepEqual(adlar(h), ['Deniz', 'Kıyı']);
  assert.deepEqual(h.alanlar.map((a) => a.id), ['a'], 'yalnız gizli notu olan alan görünmez');
  assert.equal(h.baglar.length, 0);
  assert.match(h.notlar.find((n) => n.ad === 'Deniz').metin, /temiz satır/);
  assert.deepEqual(h.notlar.find((n) => n.ad === 'Deniz').kayitlar.map((k) => k.metin), ['temiz iş']);
});

const cek = (port, yol, ek = {}) => new Promise((ok, hata) => {
  const r = request({ host: '127.0.0.1', port, path: yol, method: ek.method ?? 'GET', headers: ek.headers ?? {} }, (y) => {
    let v = ''; y.setEncoding('utf8').on('data', (p) => { v += p; }).on('end', () => ok({ kod: y.statusCode, basliklar: y.headers, metin: v }));
  });
  r.on('error', hata); r.end(ek.govde);
});

async function sunucuyla(dosyalar, is) {
  const klasor = mkdtempSync(join(tmpdir(), 'evren-karar-')), kararDosyasi = join(klasor, 'alt', 'oneriler.json');
  const s = sunucuKur({ kaynak: bellekKaynagi(dosyalar), git: GIT, kararDosyasi, simdi: () => Date.parse('2026-06-30T12:00:00Z') });
  const port = await s.ac(0);
  try { await is(port, kararDosyasi, s); } finally { s.kapat(); rmSync(klasor, { recursive: true, force: true }); }
}
const liste = (o) => Object.entries(o).map(([yol, metin]) => ({ yol, metin }));

test('sunucunun hiçbir ucu gizli notu vermez', async () => {
  await sunucuyla(liste(KASA), async (port) => {
    const h = await cek(port, '/api/harita');
    assert.doesNotMatch(h.metin, SIZINTI);
    for (const n of JSON.parse(h.metin).notlar) assert.doesNotMatch((await cek(port, `/api/not?id=${n.id}`)).metin, SIZINTI);
    for (const q of ['zümrüt', 'kaplan', 'zumrut gunluk']) assert.deepEqual(JSON.parse((await cek(port, `/api/ara?q=${encodeURIComponent(q)}`)).metin).sonuc, []);
    const { kimlik } = await import('../src/okuyucu.mjs');
    assert.equal((await cek(port, `/api/not?id=${kimlik('notes/ozel-alan/zumrut-gunluk.md')}`)).kod, 404);
  });
});

test('yalnız yerel adres; yabancı Host, Origin ve başlıksız POST geri çevrilir', async () => {
  await sunucuyla(liste(KASA), async (port, _, s) => {
    assert.equal(s.sunucu.address().address, '127.0.0.1');
    assert.equal((await cek(port, '/api/harita', { headers: { host: 'kotu.test' } })).kod, 403);
    assert.equal((await cek(port, '/api/harita', { headers: { origin: 'https://kotu.test' } })).kod, 403);
    assert.equal((await cek(port, '/api/oneri', { method: 'POST', govde: '{}' })).kod, 403);
    assert.equal((await cek(port, '/../package.json')).kod, 404);
    const sayfa = await cek(port, '/');
    assert.match(sayfa.basliklar['content-security-policy'], /default-src 'none'/);
    for (const yol of ['/', '/stil.css', '/uygulama.js', '/sahne.js', '/yerlesim.js', '/metin.js']) {
      const d = await cek(port, yol);
      assert.equal(d.kod, 200, yol);
      assert.doesNotMatch(d.metin, /https?:\/\/(?!www\.w3\.org)/, `${yol} dış adres içermez`);
    }
  });
});

test('öneri kararı yalnız uygulama klasörüne, not adı olmadan yazılır', async () => {
  await sunucuyla(demoKasasi(Date.parse('2026-06-30T12:00:00Z')), async (port, dosya) => {
    const al = async () => JSON.parse((await cek(port, '/api/harita')).metin);
    const h = await al();
    assert.ok(h.oneriler.length >= 10);
    const [o, r] = h.oneriler;
    const gonder = (govde) => cek(port, '/api/oneri', { method: 'POST', headers: { 'x-hafiza': '1' }, govde: JSON.stringify(govde) });
    assert.equal((await gonder({ id: o.id, karar: 'kabul' })).kod, 200);
    assert.equal((await gonder({ id: r.id, karar: 'ret' })).kod, 200);
    assert.equal((await gonder({ id: 'aaaaaaaaaaaa~bbbbbbbbbbbb', karar: 'kabul' })).kod, 404);
    assert.deepEqual(JSON.parse(readFileSync(dosya, 'utf8')), { [o.id]: 'kabul', [r.id]: 'ret' });
    const y = await al();
    assert.equal(y.oneriler.find((x) => x.id === o.id).durum, 'kabul');
    await gonder({ id: o.id, karar: null }); await gonder({ id: r.id, karar: null });
    assert.deepEqual(JSON.parse(readFileSync(dosya, 'utf8')), {});
    assert.ok(existsSync(dosya));
  });
});

test('demo: gizli notlar yok, iki belirsiz, bir tarihsiz', () => {
  const h = kur(Object.fromEntries(demoKasasi(Date.parse('2026-06-30T12:00:00Z')).map((d) => [d.yol, d.metin])));
  assert.doesNotMatch(JSON.stringify(h), /mavi defter|kay[ıi]p senaryo|görünmemeli/i);
  assert.deepEqual([h.sayim.belirsiz, h.sayim.tarihsiz], [2, 1]);
});
