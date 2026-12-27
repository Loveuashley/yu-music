/* 示例数据：没有后端时用它，接口和真后端一模一样。歌名、歌手、歌词都是编的。 */
(() => {
  const P = {
    dusk: ['#23385c', '#f0a583', '#d9615a', '#fbe3c4'], rain: ['#3d5a5e', '#a9c4bd', '#22373c', '#f2d388'],
    mint: ['#bfe0d2', '#3b8a78', '#f7f3df', '#e98b6f'], plum: ['#4a2744', '#b55a7b', '#f2c1b6', '#2b1530'],
    lemon: ['#f3d76b', '#e28a3c', '#fff6d6', '#41618a'], sky: ['#a8d0e6', '#4b84ab', '#fdf6ea', '#f08a7b'],
    brick: ['#8e3b32', '#e9a24f', '#f6dfb9', '#4c1d1f'], night: ['#1f2a55', '#5165a8', '#f5e6a8', '#121938']
  };
  const D = {
    sea: ([a, b, c, d]) => `<rect width="400" height="400" fill="${a}"/><circle cx="262" cy="150" r="58" fill="${d}"/><rect y="226" width="400" height="174" fill="${b}"/>` + [240, 262, 288, 318, 352].map((y, i) => `<rect x="${222 - i * 16}" y="${y}" width="${80 + i * 32}" height="${6 + i * 2}" rx="4" fill="${d}" opacity="${.9 - i * .13}"/>`).join(''),
    rain: ([a, b, c, d]) => `<rect width="400" height="400" fill="${a}"/><circle cx="120" cy="270" r="70" fill="${d}" opacity=".75"/><circle cx="270" cy="300" r="44" fill="${b}" opacity=".55"/>` + Array.from({ length: 26 }, (_, i) => `<path d="M${(i * 67) % 430} ${(i * 113) % 400}l-14 ${34 + i % 4 * 12}" stroke="${b}" stroke-width="5" stroke-linecap="round"/>`).join('') + `<path d="M200 0V400M0 170H400" stroke="${c}" stroke-width="16"/>`,
    tunnel: ([a, b, c, d]) => `<rect width="400" height="400" fill="${d}"/>` + [190, 150, 112, 74, 38].map((r, i) => `<path d="M${200 - r} 400V${240}a${r} ${r} 0 0 1 ${2 * r} 0V400z" fill="${[a, b, a, b, c][i]}"/>`).join(''),
    hill: ([a, b, c, d]) => `<rect width="400" height="400" fill="${c}"/><circle cx="110" cy="112" r="44" fill="${d}"/><path d="M0 240q100-90 210-20t190-40V400H0z" fill="${a}"/><path d="M0 310q130-70 240-10t160-30V400H0z" fill="${b}"/>`,
    sun: ([a, b, c, d]) => `<rect width="400" height="400" fill="${a}"/><circle cx="200" cy="220" r="126" fill="${b}"/>` + [236, 262, 292, 326].map((y, i) => `<rect y="${y}" width="400" height="${7 + i * 5}" fill="${a}"/>`).join('') + `<path d="M40 70h70M290 96h84" stroke="${c}" stroke-width="12" stroke-linecap="round"/>`,
    window: ([a, b, c, d]) => `<rect width="400" height="400" fill="${a}"/>` + Array.from({ length: 20 }, (_, i) => `<rect x="${42 + i % 4 * 84}" y="${30 + Math.floor(i / 4) * 74}" width="62" height="48" fill="${[6, 13].includes(i) ? c : i % 5 == 1 ? b : d}"/>`).join(''),
    rail: ([a, b, c, d]) => `<rect width="400" height="400" fill="${b}"/><rect width="400" height="170" fill="${a}"/><circle cx="306" cy="78" r="30" fill="${c}"/>` + [186, 210, 242, 284, 338].map((y, i) => `<rect x="${166 - i * 32}" y="${y}" width="${68 + i * 64}" height="${6 + i * 4}" fill="${d}"/>`).join('') + `<path d="M188 170L70 400M212 170L330 400" stroke="${c}" stroke-width="9"/>`,
    leaf: ([a, b, c, d]) => `<rect width="400" height="400" fill="${a}"/><path d="M70 340C60 170 170 60 330 60 340 230 240 340 70 340z" fill="${b}"/><path d="M70 340L290 104M150 256V160M150 256h104M206 198v-74M206 198h84" stroke="${c}" stroke-width="7" fill="none"/><circle cx="330" cy="330" r="26" fill="${d}"/>`
  };
  const art = (scene, pal) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${D[scene](P[pal])}</svg>`);

  /* 给缺封面的歌配图：同一首歌每次都是同一张 */
  window.coverArt = n => { n = Math.imul(n ^ n >>> 15, 2654435761) >>> 0; const k = Object.keys(D), c = Object.keys(P); return art(k[n % k.length], c[(n >>> 13) % c.length]); };

  // 标题 | 歌手 | 秒 | 图 | 色 | 场景标签 | 喜欢
  const SONGS = `海辺の七時|灯台と傘|228|sea|dusk|walk calm sleep|1
窗边的雨|南窗|251|rain|rain|study calm sleep|1
操场看台|三号楼乐队|214|hill|mint|walk wake|1
終電のあとで|ミナト|263|rail|night|sleep calm|1
薄荷冰|林小满|187|leaf|mint|wake walk|1
隧道尽头是夏天|三号楼乐队|242|tunnel|lemon|wake walk|1
对面楼还亮着|南窗|276|window|plum|study sleep calm|1
坂道の猫|灯台と傘|205|hill|sky|walk calm|1
晚风练习曲|周行|198|sun|brick|study calm|1
慢车|周行|289|rail|dusk|study sleep|1
夏のノート|ミナト|236|leaf|lemon|wake study|1
第七节课|林小满|201|window|sky|study walk|1
沿江骑行|北回归线|223|sun|sky|walk wake|1
未寄出|南窗|257|sea|plum|calm sleep|1
雨のち、|灯台と傘|244|rain|sky|calm study|0
早八|三号楼乐队|172|sun|lemon|wake|0
凌晨便利店|北回归线|231|window|night|study calm|0
星を数える|ミナト|270|sea|night|sleep|0
山那边|周行|262|hill|brick|walk calm|0
橘子汽水|林小满|193|tunnel|dusk|wake walk|0`.split('\n').map((l, i) => {
    const [title, artist, d, sc, pal, tags, liked] = l.split('|');
    return { id: 's' + (i + 1), title, artist, duration: +d, cover: art(sc, pal), liked: liked === '1', playable: i !== 18, tags: tags.split(' ') };
  });
  const get = id => SONGS.find(s => s.id === id);

  // {汉字|假名}，竖线后面是翻译
  const parse = s => s.split(/(\{.+?\})/).filter(Boolean).map(p => p[0] === '{' ? p.slice(1, -1).split('|') : [p]);
  const LY = {
    s1: `4 {防波堤|ぼうはてい}に{自転車|じてんしゃ}をとめて / 把自行车停在防波堤旁
11 ぬるい{炭酸|たんさん}を{半分|はんぶん}こした / 分了一瓶不太冰的汽水
18 {町|まち}の{時計|とけい}は{七時|しちじ}をさして / 镇上的钟指着七点
25 {君|きみ}の{影|かげ}だけ{少|すこ}し{長|なが}い / 只有你的影子稍微长一点
34 {言|い}いかけたこと {波|なみ}にのまれて / 话到嘴边，被浪声盖了过去
42 {聞|き}き{返|かえ}す{前|まえ}に {灯|あか}りがついた / 还没来得及再问，灯就亮了
52 {海辺|うみべ}の{七時|しちじ} まだ{帰|かえ}らない / 海边的七点，还不想回家
60 {砂|すな}のついた{靴|くつ}を{並|なら}べて / 把沾了沙的鞋摆成一排
69 {明日|あした}の{話|はなし}は {明日|あした}しよう / 明天的事，明天再聊
78 いまは{風|かぜ}の{番|ばん}だから / 因为现在，轮到风说话了
94 {坂|さか}の{上|うえ}から{汽笛|きてき}が{鳴|な}って / 坡道上面传来汽笛声
103 {知|し}らない{船|ふね}に{手|て}をふった / 我们朝不认识的船挥了挥手
113 {海辺|うみべ}の{七時|しちじ} {夏|なつ}の{途中|とちゅう} / 海边的七点，夏天才过到一半
124 ポケットの{中|なか}に {貝|かい}がひとつ / 口袋里，有一枚贝壳`,
    s4: `5 {最後|さいご}の{電車|でんしゃ}を{見送|みおく}って / 目送走了最后一班电车
13 {駅前|えきまえ}の{時計|とけい}がひとつ{鳴|な}る / 站前的钟响了一声
22 {歩|ある}いて{帰|かえ}ろう {三駅分|さんえきぶん} / 走路回去吧，也就三站
31 {月|つき}もたぶん {同|おな}じ{道|みち} / 月亮大概也同路
41 {自販機|じはんき}の{光|ひかり}がやさしくて / 自动贩卖机的光很温柔
50 {冷|つめ}たい{手|て}に {缶|かん}コーヒー / 冰凉的手里，一罐热咖啡`,
    s2: `6 雨从你那侧先开始下
13 我把台灯往里挪了一点
21 草稿纸上画满了圆圈
29 每一个都没有画完
39 楼下有人收晚了衣服
47 有人在楼道里跺脚
56 我听了一会儿，又低下头
65 这一页还有三行没写`,
    s3: `4 看台第三排，栏杆掉了漆
11 你说从这里看，球门很小
18 风把广播吹得一截一截
25 我们也说得一截一截
35 等灯全灭了再走吧
42 反正宿舍还有半小时`
  };
  const lyrics = {};
  for (const id in LY) lyrics[id] = LY[id].split('\n').map(l => { const m = l.match(/^(\d+) (.+?)(?: \/ (.+))?$/); return { t: +m[1], parts: parse(m[2]), tr: m[3] || '' }; });

  const LISTS = [
    { id: 'liked', name: '我喜欢的', kind: 'mine', pick: s => s.liked },
    { id: 'jp', name: '日语歌', kind: 'mine', pick: s => ['灯台と傘', 'ミナト'].includes(s.artist) },
    { id: 'bus', name: '回家路上', kind: 'mine', pick: s => s.tags.includes('walk') },
    { id: 'daily', name: '每日推荐单曲', kind: 'recommend', pick: s => !s.liked || ['s8', 's13', 's5'].includes(s.id) },
    { id: 'near', name: '和你常听的相近', kind: 'collection', pick: s => ['s15', 's18', 's17', 's9', 's14', 's19'].includes(s.id) },
    { id: 'stroll', name: '沿着海岸慢慢走', kind: 'collection', pick: s => s.tags.includes('walk') },
    { id: 'moon', name: '睡前的安静时光', kind: 'collection', pick: s => s.tags.includes('sleep') }
  ];
  const brief = l => { const s = SONGS.filter(l.pick); return { id: l.id, name: l.name, kind: l.kind, count: s.length, cover: s[0].cover }; };

  // 播放状态
  const st = { song: get('s1'), anchor: true, playing: false, position: 0, volume: 60, mode: 'mix', source: { id: 'liked', name: '我喜欢的' }, mix: { anchors: ['s1'], min: 3, max: 5 }, queue: [], qualities: [{ id: 'standard', name: '标准' }, { id: 'exhigh', name: '极高' }, { id: 'lossless', name: '无损' }], quality: 'exhigh', actual: null, tastes: {} };
  let source = SONGS.filter(s => s.liked), past = [], mixer, subs = [], last = 0;
  const plays = [];
  const wrap = x => ({ song: get(x.id), anchor: !!x.anchor });
  let all = source;
  const want = s => st.tastes[s.id] !== 'block' && (st.tastes[s.id] !== 'less' || Math.random() < .25);
  function rebuild(skipped) {
    const now = st.song.id; source = all.filter(want);
    if (st.mode === 'heart') {
      const tracks = MixQueue.shuffle(SONGS, Math.random);
      st.queue = MixQueue.heartQueue(tracks, [], [now], want).map(song => ({ song, anchor: false }));
    } else if (st.mode === 'mix') {
      mixer = MixQueue.createMixer({ pool: source, anchors: st.mix.anchors.map(get), min: st.mix.min, max: st.mix.max, lastId: now });
      if (skipped) mixer.skippedAnchor();
      st.queue = mixer.take(24).map(wrap);
    } else {
      const ok = source.filter(s => s.playable), i = ok.findIndex(s => s.id === now);
      st.queue = (st.mode === 'shuffle' ? MixQueue.shuffle(ok.filter(s => s.id !== now), Math.random) : [...ok.slice(i + 1), ...ok.slice(0, i + 1)]).map(s => ({ song: s, anchor: false }));
    }
    st.anchor = st.mode === 'mix' && st.mix.anchors.includes(now);
  }
  function begin(x) { st.song = x.song; st.anchor = x.anchor; st.position = 0; st.playing = true; }
  function step(auto) {
    if (auto) plays.push({ id: st.song.id, sec: st.song.duration });
    if (auto && st.mode === 'one') { st.position = 0; return; }
    const skipped = !auto && st.mode === 'mix' && st.anchor;
    past.push({ song: st.song, anchor: st.anchor });
    if (skipped) rebuild(true);
    if (!st.queue.length) rebuild();
    if (!st.queue.length) return;
    begin(st.queue.shift());
    if (st.queue.length < 12) st.mode === 'mix' ? st.queue.push(...mixer.take(12).map(wrap)) : st.queue.length || rebuild();
  }
  const snap = () => JSON.parse(JSON.stringify(st));
  const emit = () => { const s = snap(); subs.forEach(f => f(s)); };
  setInterval(() => {
    const now = performance.now(), dt = (now - last) / 1000; last = now;
    if (!st.playing) return;
    st.position += Math.min(dt, 5);
    if (st.position >= st.song.duration) { step(true); emit(); }
  }, 250);
  rebuild();

  function stats() {
    let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const days = [46, 71, 38, 95, 64, 122, 0].map((m, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, minutes: m }; });
    days[6].minutes = 27 + Math.round(plays.reduce((a, p) => a + p.sec, 0) / 60);
    const cnt = { s1: 17, s4: 11, s2: 9, s7: 8, s5: 6, s11: 5 }; plays.forEach(p => cnt[p.id] = (cnt[p.id] || 0) + 1);
    const hours = Array.from({ length: 24 }, (_, h) => h < 7 ? 0 : Math.round((h > 20 ? 62 : h > 17 ? 34 : h == 12 || h == 13 ? 30 : 8) * (.7 + r() * .6)));
    return { days, hours, top: Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ song: get(id), plays: n })) };
  }

  window.mockApi = {
    mock: true,
    on(f) { subs.push(f); f(snap()); },
    async get(path) {
      const u = new URL(path, 'http://x'), p = u.pathname.split('/').slice(1);
      if (p[0] === 'playlists' && !p[1]) return LISTS.map(brief);
      if (p[0] === 'recommendations') return LISTS.filter(l => l.kind === 'collection').map(brief);
      if (p[0] === 'playlists') return SONGS.filter(LISTS.find(l => l.id === p[1]).pick);
      if (p[0] === 'search') { const q = u.searchParams.get('q').toLowerCase(); return SONGS.filter(s => (s.title + s.artist).toLowerCase().includes(q)); }
      if (p[0] === 'mood') return MixQueue.shuffle(SONGS.filter(s => s.tags.includes(p[1]) && s.playable), Math.random);
      if (p[0] === 'songs' && p[2] === 'lyrics') return lyrics[p[1]] || [];
      if (p[0] === 'taste') return Object.keys(st.tastes).map(get);
      if (p[0] === 'stats') return stats();
      throw Error('没有这个接口：' + path);
    },
    async post(path, b = {}) {
      const p = path.split('/').slice(1);
      if (p[0] === 'songs') {
        const s = get(p[1]);
        if (p[2] === 'taste') {
          if (b.level) st.tastes[s.id] = b.level; else delete st.tastes[s.id];
          if (b.level) st.mix.anchors = st.mix.anchors.filter(x => x !== s.id);
          rebuild();
          if (b.level === 'block' && st.song === s && st.queue.length) { const on = st.playing; begin(st.queue.shift()); st.playing = on; }
        }
        if (p[2] === 'like') s.liked = b.liked;
        if (p[2] === 'kana') lyrics[p[1]][b.line].parts[b.part][1] = b.kana;
      } else switch (p[1]) {
        case 'play': {
          if (b.queueIndex != null) { past.push({ song: st.song, anchor: st.anchor }); const x = st.queue.splice(0, b.queueIndex + 1).pop(); begin(x); if (st.queue.length < 12 && st.mode === 'mix') st.queue.push(...mixer.take(12).map(wrap)); break; }
          if (b.songId) { past.push({ song: st.song, anchor: st.anchor }); begin({ song: get(b.songId) }); rebuild(); break; }
          source = all = b.songIds.map(get); st.source = b.source; past.push({ song: st.song, anchor: st.anchor });
          begin({ song: get(b.startId || source.find(s => s.playable).id) }); rebuild();
          if (!b.startId && st.mode === 'mix' && !st.anchor && st.mix.anchors.length) { begin({ song: get(st.mix.anchors[0]), anchor: true }); rebuild(); }
          break;
        }
        case 'toggle': st.playing = !st.playing; break;
        case 'next': step(false); break;
        case 'prev': if (st.position > 4 || !past.length) st.position = 0; else { st.queue.unshift({ song: st.song, anchor: st.anchor }); begin(past.pop()); } break;
        case 'seek': st.position = Math.max(0, Math.min(b.position, st.song.duration - 1)); break;
        case 'volume': st.volume = b.volume; break;
        case 'quality': st.quality = b.quality; break;
        case 'mode': st.mode = b.mode; rebuild(); break;
        case 'mix': Object.assign(st.mix, b); if (st.mode === 'mix') rebuild(); break;
        case 'queue': st.queue.unshift({ song: get(b.songId), anchor: false }); break;
      }
      last = performance.now(); emit(); return { ok: true };
    }
  };
})();
