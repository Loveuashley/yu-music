const { createMixer } = require('./queue.js');
const assert = require('assert');
let seed = 1; const rng = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pool = Array.from({ length: 20 }, (_, i) => ({ id: 's' + i, artist: 'a' + i % 7 }));
for (let r = 0; r < 300; r++) for (const n of [1, 2, 3]) {
  const anchors = pool.slice(0, n), A = new Set(anchors.map(s => s.id));
  const q = createMixer({ pool, anchors, min: 3, max: 5, rng }).take(200);
  assert(q[0].anchor);
  let gap = null, order = [];
  q.forEach(x => { assert.equal(x.anchor, A.has(x.id));
    if (x.anchor) { if (gap !== null) assert(gap >= 3 && gap <= 5); gap = 0; order.push(x.id); } else gap++; });
  order.forEach((id, i) => assert.equal(id, anchors[i % n].id));
  const fill = q.filter(x => !x.anchor).map(x => x.id), k = 20 - n;
  for (let i = 0; i + k <= fill.length; i += k) assert.equal(new Set(fill.slice(i, i + k)).size, k);
  for (let i = 1; i < q.length; i++) assert.notEqual(q[i].id, q[i - 1].id);
}
const m = createMixer({ pool, anchors: [pool[0]], min: 3, max: 3, lastId: 's0', rng });
m.skippedAnchor(); assert.equal(m.take(6).findIndex(x => x.anchor), 5);
assert.equal(createMixer({ pool: [], anchors: [] }).take(3).length, 0);
assert.equal(createMixer({ pool: [pool[0]], anchors: [pool[0]] }).take(3).length, 3);
console.log('排歌规则全部通过');
