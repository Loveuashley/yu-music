/* 穿插播放的排歌规则。前端和后端共用这一份，别各写一套。
   浏览器：window.MixQueue    Node：const { createMixer } = require('./queue.js') */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.MixQueue = make();
})(typeof self !== 'undefined' ? self : this, function () {

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* pool     可以穿插的歌 [{id, artist, playable}]
     anchors  最爱的歌，1 到 3 首，轮流出现
     min,max  两次最爱之间隔几首（含两端）
     lastId   正在放的歌，避免紧接着又放一遍 */
  function createMixer({ pool, anchors, min = 3, max = 5, lastId = null, rng = Math.random }) {
    if (min > max) [min, max] = [max, min];
    const ok = s => s && s.playable !== false;
    const stars = anchors.filter(ok);
    const starIds = new Set(stars.map(s => s.id));
    const rest = pool.filter(s => ok(s) && !starIds.has(s.id));
    const byId = new Map([...pool, ...anchors].map(s => [s.id, s]));

    let bag = [];                       // 这一轮还没放的歌
    let prev = byId.get(lastId) || null;
    let turn = 0;                       // 轮到第几首最爱
    let left = prev && starIds.has(prev.id) ? newGap() : 0;

    function newGap() { return min + Math.floor(rng() * (max - min + 1)); }

    function takeFiller() {
      if (!bag.length) bag = shuffle(rest, rng);
      const nextStar = left === 1 && stars.length ? stars[turn % stars.length] : null;
      const differs = s => !prev || (s.id !== prev.id && s.artist !== prev.artist);
      let i = bag.findIndex(s => differs(s) && (!nextStar || s.artist !== nextStar.artist));
      if (i < 0) i = bag.findIndex(differs);
      if (i < 0) i = bag.findIndex(s => !prev || s.id !== prev.id);
      if (i < 0) i = 0;
      return bag.splice(i, 1)[0];
    }

    return {
      /* 下一首。anchor 为 true 表示这是最爱 */
      next() {
        if (!stars.length && !rest.length) return null;
        let song, anchor = false;
        if (stars.length && (left <= 0 || !rest.length)) {
          song = stars[turn++ % stars.length];
          anchor = true;
          left = newGap();
        } else {
          song = takeFiller();
          left--;
        }
        prev = song;
        return { id: song.id, anchor };
      },
      take(n) {
        const out = [];
        while (out.length < n) { const x = this.next(); if (!x) break; out.push(x); }
        return out;
      },
      /* 最爱被跳过：说明这会儿不想听，下次多隔 2 首 */
      skippedAnchor() { left = newGap() + 2; }
    };
  }

  // 保留推荐顺序，每两首新歌穿插一首红心。两边共享排除集合。
  function heartQueue(tracks, liked, exclude, allow, limit = 24) {
    const seen = new Set(exclude);
    const take = s => {
      if (!s || seen.has(s.id)) return false;
      seen.add(s.id);
      return s.playable !== false && allow(s);
    };
    const fresh = tracks.filter(s => !s.liked && take(s));
    const familiar = [...tracks.filter(s => s.liked), ...shuffle(liked, Math.random)].filter(take);
    if (!fresh.length) return familiar.slice(0, limit);
    const out = [];
    for (let i = 0; i < fresh.length && out.length < limit; i += 2) {
      out.push(...fresh.slice(i, i + 2));
      if (familiar[i / 2]) out.push(familiar[i / 2]);
    }
    return out.slice(0, limit);
  }
  return { createMixer, shuffle, heartQueue };
});
