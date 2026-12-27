/* 给日语歌词标假名。自动标的偶尔会错，手动改过的存在 data/kana.json，优先用。 */
const fs = require('node:fs');
const path = require('node:path');
const KANA = /[\u3040-\u30ff]/, KANJI = /[\u3400-\u9fff\u3005\u3006]/;
const hira = s => s.replace(/[\u30a1-\u30f6]/g, c => String.fromCharCode(c.charCodeAt() - 0x60));

let loading;
function tokenizer() {
  return loading ||= new Promise((resolve, reject) => {
    const dir = path.join(__dirname, 'vendor', 'kuromoji');
    require(path.join(dir, 'kuromoji.js')).builder({ dicPath: path.join(dir, 'dict') }).build((e, t) => e ? reject(e) : resolve(t));
  }).catch(error => { loading = null; throw error; });
}

/* 把“聞き返す／ききかえす”拆成 聞=き、き、返=かえ、す */
function split(surface, reading) {
  if (!KANJI.test(surface) || !reading) return [[surface]];
  const runs = surface.match(/[\u3400-\u9fff\u3005\u3006]+|[^\u3400-\u9fff\u3005\u3006]+/g);
  const m = hira(reading).match(new RegExp('^' + runs.map(r => KANJI.test(r) ? '(.+?)' : hira(r).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('') + '$'));
  if (!m) return [[surface, hira(reading)]];
  let i = 1;
  return runs.map(r => KANJI.test(r) ? [r, m[i++]] : [r]);
}
function merge(parts) {
  const out = [];
  for (const p of parts) { const q = out.at(-1); if (q && !q[1] && !p[1]) q[0] += p[0]; else out.push([...p]); }
  return out;
}

function createKana(dir) {
  const file = path.join(dir, 'kana.json'), cache = new Map();
  let fixes = {};
  try { fixes = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  async function annotate(id, lines) {
    if (!Array.isArray(lines) || !lines.some(l => l.parts.some(p => KANA.test(p[0])))) return lines;
    const key = lines.map(l => l.parts.map(p => p[0]).join('')).join('\n');
    let hit = cache.get(id);
    if (hit?.key !== key) {
      let t;
      try { t = await tokenizer(); }
      catch (error) { console.error('假名词典没有加载：' + error.message); return lines; }
      hit = { key, parts: key.split('\n').map(text => merge(t.tokenize(text).flatMap(x => split(x.surface_form, x.reading)))) };
      cache.set(id, hit);
      if (cache.size > 200) cache.delete(cache.keys().next().value);
    }
    const mine = fixes[id] || {};
    return lines.map((l, i) => ({ ...l, parts: hit.parts[i].map((p, j) => { const f = mine[i + ':' + j]; return p[1] && f && f[0] === p[0] ? [p[0], f[1]] : p; }) }));
  }
  function save(id, lines, { line, part, kana }) {
    const p = Number.isInteger(line) && Number.isInteger(part) && lines[line]?.parts[part];
    if (!p?.[1] || typeof kana !== 'string' || !/^[\u3040-\u30ff]{1,20}$/.test(kana)) throw Error('假名只能填平假名或片假名');
    (fixes[id] ||= {})[line + ':' + part] = [p[0], kana];
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file + '.tmp', JSON.stringify(fixes)); fs.renameSync(file + '.tmp', file);
  }
  return { annotate, save };
}
module.exports = { createKana, split };
