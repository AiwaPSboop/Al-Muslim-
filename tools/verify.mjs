// node tools/verify.mjs <proxy-url> <tanzil-uthmani.txt, "text with aya numbers" format>
import fs from 'node:fs';
const [proxy, file] = process.argv.slice(2);
const get = async (p) => { const r = await fetch(proxy + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };
const bare = (s) => s.normalize('NFD').replace(/[\p{M}\u0640\u06D6-\u06ED\s]/gu, '');
const ref = new Map(fs.readFileSync(file, 'utf8').split('\n').filter((l) => /^\d+\|/.test(l)).map((l) => { const [s, a, t] = l.trim().split('|'); return [`${s}:${a}`, t]; }));
const { chapters } = await get('/chapters');
let total = 0; const diff = [];
for (const c of chapters) {
  for (let page = 1; page; ) {
    const d = await get(`/verses/${c.id}?page=${page}`);
    for (const v of d.verses) {
      total++;
      let t = ref.get(v.verse_key) || '';
      if (v.verse_key.endsWith(':1') && c.id !== 1 && c.id !== 9) t = t.split(' ').slice(4).join(' ');
      if (bare(t) !== bare(v.text_uthmani)) diff.push(v.verse_key);
    }
    page = d.pagination.next_page;
  }
}
console.log({ surahs: chapters.length, ayahs: total, letterDifferences: diff.length, first: diff.slice(0, 40) });
process.exit(chapters.length === 114 && total === 6236 && !diff.length ? 0 : 1);
