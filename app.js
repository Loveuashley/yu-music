{
const $ = id => document.getElementById(id), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
const mmss = s => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const jp = s => /[\u3040-\u30ff]/.test(s) ? ' lang="ja"' : '';
const I = window.ICONS;
const MOODS = [['study', '写作业'], ['sleep', '睡前'], ['wake', '提神'], ['walk', '走路'], ['calm', '静一静']];
const store = { get(k, d) { try { return JSON.parse(localStorage['gjs.' + k]) ?? d; } catch { return d; } }, set(k, v) { try { localStorage['gjs.' + k] = JSON.stringify(v); } catch {} } };
let api, S, got = 0, lines = [], cur = -1, view = 'play', list = null, listSongs = [], held = 0, dragging = false, lyricFor;

let scene = store.get('scene', 'sea'); if (!SCENES.ink[scene]) scene = 'sea';
let tt; window.toast = (m, label, act) => { $('toast').textContent = m; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { $('toast').classList.remove('show'); act(); }; $('toast').append(b); } $('toast').classList.add('show'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('show'), label ? 6000 : 2200); };
const guard = f => async (...a) => { try { return await f(...a); } catch (e) { toast(e.message); } };
const post = guard((p, b) => api.post(p, b));
const pos = () => api.playbackPosition?.(S) ?? (S.playing ? Math.min(S.position + (performance.now() - got) / 1000, S.song.duration) : S.position);

/* 从封面取色：算出主色相，明暗跟着封面走，文字对比度固定 */
function tint(img) {
  if (scene !== 'cover') return;
  const c = document.createElement('canvas'); c.width = c.height = 24;
  const x = c.getContext('2d', { willReadFrequently: true }); let d;
  try { x.drawImage(img, 0, 0, 24, 24); d = x.getImageData(0, 0, 24, 24).data; } catch { return; }
  let L = 0, W = 0; const px = [], n = d.length / 4, f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  for (let i = 0; i < d.length; i += 4) {
    const r = f(d[i]), g = f(d[i + 1]), b = f(d[i + 2]);
    const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .6300 * b);
    const a = 1.9780 * l - 2.4286 * m + .4506 * s, bb = .0259 * l + .7828 * m - .8087 * s;
    const y = .2105 * l + .7936 * m - .0041 * s, c = Math.hypot(a, bb); L += y; W += c; px.push([y, a, bb, c]);
  }
  const dark = L / n < .66, bins = Array.from({ length: 12 }, () => [0, 0, 0]);
  for (const [y, a, b, c] of px) { const w = dark ? Math.max(0, 1 - y) : y, k = bins[Math.floor((Math.atan2(b, a) / Math.PI + 1) * 6) % 12]; k[0] += c * w; k[1] += a * w; k[2] += b * w; }
  const top = bins.reduce((p, q) => q[0] > p[0] ? q : p), h = Math.atan2(top[2], top[1]) * 180 / Math.PI, C = Math.min(.085, W / n * .8), o = (l, c, hh = h) => `oklch(${l} ${c.toFixed(3)} ${hh.toFixed(1)})`;
  const v = dark ? { bg: o(.32, C), up: o(.4, C), ink: o(.965, .012), soft: o(.83, .035), pin: o(.86, .11, 75) } : { bg: o(.875, C), up: o(.94, C * .6), ink: o(.25, .05), soft: o(.41, .05), pin: o(.45, .15, 35) };
  for (const k in v) document.documentElement.style.setProperty('--' + k, v[k]);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}
$('cover').addEventListener('load', e => tint(e.target));

function mark(btn, on, cls, label) { btn.classList.toggle(cls, on); btn.setAttribute('aria-pressed', on); btn.title = label; btn.setAttribute('aria-label', label); }
function paint() {
  const s = S.song;
  $('dock').dataset.busy = !!S.loading; $('dock').hidden = false;
  if ($('cover').dataset.id !== s.id) { $('cover').dataset.id = s.id; $('cover').src = COVERS.of(s); $('cover').alt = s.title + ' 的封面'; $('mini').firstChild.src = COVERS.of(s); }
  for (const [t, a] of [['title', 'artist'], ['mt', 'ma']]) { $(t).textContent = s.title; $(t).lang = jp(s.title) ? 'ja' : 'zh'; $(a).textContent = s.artist; }
  document.title = S.playing ? s.title + '，' + s.artist : '屿';
  $('t1').textContent = mmss(s.duration); $('seek').max = s.duration;
  mark($('like'), !!s.liked, 'on', s.liked ? '取消喜欢' : '喜欢');
  const pinned = S.mix.anchors.includes(s.id); mark($('pin'), pinned, 'on-pin', pinned ? '取消最爱' : '设为最爱');
  $('down').classList.toggle('off', !!tasteOf(s.id));
  $('nope').hidden = !Object.keys(S.tastes || {}).length;
  $$('[data-do=toggle]').forEach(b => { b.innerHTML = S.playing ? I.pause : I.play; b.setAttribute('aria-label', S.playing ? '暂停' : '播放'); });
  if (!$('vol').matches(':active')) { $('vol').value = S.volume; $('vol').style.setProperty('--v', S.volume + '%'); volIcon(S.volume); }
  $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === S.mode));
  $('set').hidden = S.mode !== 'mix';
  $('renew').hidden = S.mode !== 'heart';
  $('renew').disabled = document.querySelector('[data-mode=heart]').disabled = !!S.heartLoading;
  const n = S.queue.findIndex(x => x.anchor), src = S.source.name, { min, max } = S.mix;
  $('say').textContent = S.mode === 'one' ? '一直放这一首' : S.mode !== 'mix' ? '正在放：' + src
    : !S.mix.anchors.length ? '点星标，选一首最爱的歌' : n < 0 ? '正在放：' + src : n === 0 ? `下一首就是《${S.queue[0].song.title}》` : `再过 ${n} 首，《${S.queue[n].song.title}》回来`;
  if (scene === 'tram' && S.mode === 'mix' && n >= 0) $('say').textContent = n === 0 ? `下一站，《${S.queue[0].song.title}》` : `再过 ${n} 站，《${S.queue[n].song.title}》到站`;
  if (S.mode === 'heart') $('say').textContent = '心动模式 · 红心与推荐交替播放';
  if (S.heartLoading) $('say').textContent = '正在挑选心动歌曲…';
  if (S.loading) $('say').textContent = '正在获取播放地址…';
  const key = S.mode + S.queue.map(x => x.song.id).join();
  if ($('ribbon').dataset.k !== key) {
    $('ribbon').dataset.k = key;
    $('ribbon').innerHTML = S.mode === 'one' ? '' : S.queue.slice(0, 24).map((x, i) => `<li class="${x.anchor ? 'a' : ''}"><button data-q="${i}" aria-label="跳到 ${esc(x.song.title)}"><img src="${esc(COVERS.of(x.song))}" alt="" loading="lazy"><span class="cut"${jp(x.song.title)}>${esc(x.song.title)}</span></button></li>`).join('');
    $('ribbon').scrollLeft = 0;
  }
  if (lyricFor !== s.id) loadLyrics(s.id);
  if (view === 'lists' && $('songs').dataset.current !== rowKey()) paintSongs();
  const qs = S.qualities || [], qn = id => qs.find(q => q.id === id)?.name || '';
  $('qualbox').hidden = !qs.length;
  if (qs.length) {
    const low = S.actual && S.actual !== S.quality; $('qn').textContent = qn(low ? S.actual : S.quality);
    const h = qs.map(q => `<button data-ql="${esc(q.id)}" aria-pressed="${q.id === S.quality}">${esc(q.name)}</button>`).join('') + (low ? `<small>这首没有${esc(qn(S.quality))}，正在放${esc(qn(S.actual))}</small>` : '');
    if ($('qualpop').dataset.h !== h) { $('qualpop').dataset.h = h; $('qualpop').innerHTML = h; }
  }
  if ($('mixdlg').open) paintMix();
  if (restored) store.set('player', { mode: S.mode, volume: S.volume, mix: S.mix, quality: S.quality });
}
function tick() {
  if (S) {
    const p = pos(), v = (dragging ? +$('seek').value : p) / S.song.duration * 100 + '%';
    if (!dragging) $('seek').value = p;
    $('t0').textContent = mmss(dragging ? $('seek').value : p); $('seek').style.setProperty('--v', v);
    let i = lines.length - 1; while (i >= 0 && lines[i].t > p) i--;
    if (i !== cur) { cur = i; $$('#lines li').forEach((l, k) => l.classList.toggle('cur', k === i)); follow(); }
    if (floatApi || deskOpen) {
      const { id, title, artist, cover, duration } = S.song;
      const frame = { song: { id, title, artist, cover, duration }, playing: S.playing, position: p,
        until: FloatLyrics.endTime(lines[cur], lines[cur + 1], duration),
        line: lines[cur], next: lines[cur + 1], scene, kana: store.get('kana', true), tr: store.get('tr', true) };
      if (deskOpen) desktop.sendLyrics(frame);
      floatApi?.set(frame);
    }
  }
  setTimeout(tick, deskOpen || floatApi ? 80 : 150);
}

/* 歌词 */
let lyricRequest = 0;
const loadLyrics = guard(async id => {
  const request = ++lyricRequest;
  lyricFor = id; lines = []; cur = -2; $('lines').innerHTML = ''; $('nolyr').hidden = true;
  const l = await api.get('/songs/' + encodeURIComponent(id) + '/lyrics'); if (request !== lyricRequest) return;
  lines = l; $('nolyr').hidden = !!l.length; $('lines').hidden = !l.length;
  const k = l.some(x => x.parts.some(p => p[1])), t = l.some(x => x.tr);
  $('kana').hidden = $('fix').hidden = !k; $('tr').hidden = !t; if (!k) setFix(false);
  $('lines').innerHTML = l.map((x, i) => `<li data-i="${i}" class="${k ? 'k' : ''}"><p${k ? ' lang="ja"' : ''}>${x.parts.map((p, j) => p[1] ? `<ruby data-j="${j}">${esc(p[0])}<rt>${esc(p[1])}</rt></ruby>` : esc(p[0])).join('')}</p>${x.tr ? `<p class="tr">${esc(x.tr)}</p>` : ''}</li>`).join('');
  $('lines').scrollTop = 0;
});
function follow() {
  if (Date.now() < held || view !== 'play') return;
  const b = $('lines'), l = b.children[Math.max(cur, 0)]; if (!l) return;
  b.scrollTo({ top: l.offsetTop - b.offsetTop - b.clientHeight / 2 + l.offsetHeight / 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
for (const e of ['wheel', 'touchmove']) $('lines').addEventListener(e, () => held = Date.now() + 4000, { passive: true });
const fixing = () => $('play').classList.contains('fix');
function setFix(on) { $('play').classList.toggle('fix', on); $('fix').setAttribute('aria-pressed', on); }
$('lines').addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li || e.target.matches('input')) return;
  const r = e.target.closest('ruby');
  if (!fixing()) { held = 0; post('/player/seek', { position: lines[li.dataset.i].t }); return; }
  if (!r) return;
  const rt = r.querySelector('rt'), i = +li.dataset.i, j = +r.dataset.j, target = lines[i], old = target.parts[j][1], songId = S.song.id;
  rt.innerHTML = '<input aria-label="假名" style="width:6em;font-size:16px;border:0;border-radius:4px;background:var(--ink);color:var(--bg);text-align:center">';
  const inp = rt.firstChild; inp.value = old; inp.select(); held = Date.now() + 6e4; let done = false;
  const end = async save => { if (done) return; done = true; held = 0; const v = inp.value.trim(); rt.textContent = save && v ? v : old;
    if (save && v && v !== old) { if (await post(`/songs/${encodeURIComponent(songId)}/kana`, { line: i, part: j, kana: v })) { target.parts[j][1] = v; toast('假名已改'); } else rt.textContent = old; } };
  inp.onblur = () => end(true); inp.onkeydown = k => { k.stopPropagation(); if (k.key === 'Enter' && !k.isComposing) end(true); if (k.key === 'Escape') end(false); };
});
const pref = (id, cls) => { const set = on => { $(id).setAttribute('aria-pressed', on); $('play').classList.toggle(cls, !on); store.set(id, on); }; set(store.get(id, true)); $(id).onclick = () => { set($(id).getAttribute('aria-pressed') !== 'true'); held = 0; follow(); }; };
pref('kana', 'nokana'); pref('tr', 'notr');
$('fix').onclick = () => { setFix(!fixing()); if (fixing()) { if ($('kana').getAttribute('aria-pressed') !== 'true') $('kana').click(); toast('点带虚线的字，改它的假名'); } };

/* 歌单 */
const tasteOf = id => S?.tastes?.[id] || null, rowKey = () => S ? [S.song.id, ...S.mix.anchors].join() + JSON.stringify(S.tastes || {}) : '';
const row = s => { const t = tasteOf(s.id); const c = S?.song.id === s.id, a = S?.mix.anchors.includes(s.id), no = s.playable === false;
  return `<li data-id="${esc(s.id)}" class="${c ? 'cur' : ''} ${no || t === 'block' ? 'no' : ''}"><img src="${esc(COVERS.of(s))}" alt="" loading="lazy"><button class="t" data-a="play"${no ? ' disabled' : ''}><span class="cut"${jp(s.title)}>${esc(s.title)}</span><span class="soft cut">${esc(s.artist)}${no ? '（' + esc(s.reason || '暂时无法播放') + '）' : t ? (t === 'block' ? '（不再播放）' : '（少放）') : ''}</span></button>
  <div class="acts"><button class="q" data-a="queue" title="下一首播放" aria-label="下一首播放"${no ? ' disabled' : ''}>${I.add}</button><button data-a="like" class="${s.liked ? 'on' : ''}" title="喜欢" aria-label="喜欢" aria-pressed="${!!s.liked}">${I.heart}</button><button data-a="pin" class="${a ? 'on-pin' : ''}" title="设为最爱" aria-label="设为最爱" aria-pressed="${a}"${no ? ' disabled' : ''}>${I.pin}</button><button data-a="down" class="${t ? 'off' : ''}" title="不太想听" aria-label="不太想听" aria-haspopup="menu">${I.down}</button></div><time>${mmss(s.duration)}</time></li>`; };
function paintSongs() {
  if (list?.id === 'collections') return;
  $('songs').dataset.current = rowKey();
  $('songs').innerHTML = listSongs.map(row).join('') || '<li style="display:block" class="soft">这里暂时没有歌曲</li>';
  $('playall').hidden = list?.id === 'taste' || !listSongs.some(s => s.playable !== false);
}
function selectSide(id) {
  $$('#side [data-l],#side [data-m]').forEach(b => (b.dataset.l || b.dataset.m) === id ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
}
const openCollections = async () => {
  const current = list = { id: 'collections', name: '每日推荐歌单' };
  listSongs = [];
  selectSide(current.id);
  $('lname').textContent = current.name;
  $('lnote').textContent = '正在读取今日歌单…';
  $('playall').hidden = $('backRec').hidden = $('retryRec').hidden = $('songs').hidden = true;
  const grid = $('collections');
  grid.hidden = false;
  grid.replaceChildren();
  try {
    const rows = await api.get('/recommendations');
    if (list !== current) return;
    if (!rows.length) throw Error('今天暂时没有推荐歌单');
    $('lnote').textContent = new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' }) + ' · ' + rows.length + ' 张歌单';
    grid.innerHTML = rows.map((l, i) => `<li><button class="collection" data-index="${i}" title="${esc(l.name)}"><img src="${esc(COVERS.of(l))}" loading="lazy" alt=""><span>${esc(l.name)}</span><small class="soft">${Number.isFinite(l.count) ? l.count + ' 首' : '查看歌单'}</small></button></li>`).join('');
    grid.onclick = e => {
      const button = e.target.closest('[data-index]');
      if (!button) return;
      const l = rows[button.dataset.index];
      openList(l, '/playlists/' + encodeURIComponent(l.id) + '/songs');
    };
  } catch (error) {
    if (list !== current) return;
    $('lnote').textContent = error.message;
    $('retryRec').hidden = false;
  }
};
$('backRec').onclick = $('retryRec').onclick = openCollections;
const openList = guard(async (l, path, note) => {
  list = l;
  $('collections').hidden = $('retryRec').hidden = true;
  $('songs').hidden = false;
  $('backRec').hidden = l.kind !== 'collection';
  selectSide(l.kind === 'collection' ? 'collections' : l.id);
  $('lname').textContent = l.name;
  $('lnote').textContent = '正在读取歌曲…';
  listSongs = [];
  $('songs').replaceChildren();
  $('playall').hidden = true;
  let rows;
  try { rows = await api.get(path); }
  catch (error) {
    if (list === l) {
      $('lnote').textContent = error.message;
      if (!S) welcome(error.message, '重试', () => openList(l, path, note));
    }
    throw error;
  }
  if (list !== l) return;
  listSongs = rows;
  listReady = true;
  restore();
  if (!S && !rows.length) { ready(); show('lists'); }
  $('lname').textContent = l.name; $('lnote').textContent = note || `${listSongs.length} 首，约 ${Math.round(listSongs.reduce((a, s) => a + s.duration, 0) / 60)} 分钟`;
  paintSongs(); $('songs').scrollTop = 0;
});
const loadSide = guard(async () => {
  let ls;
  try { ls = await api.get('/playlists'); }
  catch (error) {
    if (!S) welcome(error.message, '重新加载歌单', loadSide);
    throw error;
  }
  $('moods').innerHTML = MOODS.map(([k, n]) => `<button data-m="${k}">${n}</button>`).join('');
  for (const [el, kind] of [['mine', 'mine'], ['rec', 'recommend']]) $(el).innerHTML = ls.filter(l => l.kind === kind).map((l, i) => `<li><button data-l="${esc(l.id)}"><img src="${esc(COVERS.list(l, i === 0))}" alt=""><span class="cut">${esc(l.name)}</span></button></li>`).join('');
  $('rec').insertAdjacentHTML('beforeend', `<li><button data-l="collections"><i id="recIcon">${I.collection}</i><span class="cut">每日推荐歌单</span></button></li>`);
  $('side').onclick = e => { const b = e.target.closest('button'); if (!b) return; $('q').value = '';
    if (b.dataset.l === 'collections') return openCollections();
    if (b.dataset.l === 'taste') return openList({ id: 'taste', name: '不想听的' }, '/taste', '点右边的按钮可以恢复');
    if (b.dataset.l) openList(ls.find(l => l.id === b.dataset.l), '/playlists/' + encodeURIComponent(b.dataset.l) + '/songs');
    else { const m = MOODS.find(x => x[0] === b.dataset.m); openList({ id: m[0], name: m[1] }, '/mood/' + m[0], '从你的歌里按场景挑的，再点一次换一批'); } };
  if (ls[0] && !list) await openList(ls[0], '/playlists/' + encodeURIComponent(ls[0].id) + '/songs');
});
/* 搜出来的歌只插播这一首，不换掉正在放的歌单 */
const start = id => list.id === 'search' || list.id === 'taste' ? post('/player/play', { songId: id || listSongs.find(s => s.playable !== false).id }) : post('/player/play', { songIds: listSongs.map(s => s.id), startId: id, source: { id: list.id, name: list.name } });
$('playall').onclick = () => start();
const like = async s => {
  const liked = !s.liked;
  if (!await post(`/songs/${encodeURIComponent(s.id)}/like`, { liked })) return;
  s.liked = liked;
  listSongs.forEach(x => { if (x.id === s.id) x.liked = liked; });
  if (S?.song.id === s.id) S.song.liked = liked;
  if (S) paint();
  if (view === 'lists') paintSongs();
};
const pin = s => { const a = S.mix.anchors; if (a.includes(s.id)) return post('/player/mix', { anchors: a.filter(x => x !== s.id) }); if (a.length > 2) return toast('最爱最多三首，先取消一首'); names[s.id] = s; post('/player/mix', { anchors: [...a, s.id] }); toast(`《${s.title}》会每隔几首回来一次`); };
$('songs').onclick = async e => { const b = e.target.closest('[data-a]'); if (!b) return; const s = listSongs.find(x => x.id === b.closest('li').dataset.id), a = b.dataset.a;
  if (a === 'play') start(s.id); if (a === 'like') like(s); if (a === 'pin') pin(s); if (a === 'down') tasteMenu(b, s); if (a === 'queue' && await post('/player/queue', { songId: s.id })) toast(`下一首放《${s.title}》`); };
let qt; $('q').oninput = () => { clearTimeout(qt); qt = setTimeout(() => { const q = $('q').value.trim(); if (q) { show('lists'); openList({ id: 'search', name: '搜“' + q + '”' }, '/search?q=' + encodeURIComponent(q)); } }, 350); };
$('find').onsubmit = e => { e.preventDefault(); $('q').oninput(); };

/* 不想听：少放一点，或不再播放。都能撤销 */
const setTaste = async (s, level, quiet) => {
  const before = tasteOf(s.id), pinned = S.mix.anchors.includes(s.id);
  if (!await post(`/songs/${encodeURIComponent(s.id)}/taste`, { level })) return;
  if (list?.id === 'taste' && view === 'lists') { listSongs = await api.get('/taste').catch(() => listSongs); $('lnote').textContent = listSongs.length + ' 首'; paintSongs(); }
  if (quiet) return;
  toast(level === 'block' ? `不再播放《${s.title}》` : level ? `《${s.title}》以后少放` : `《${s.title}》恢复正常`, '撤销', async () => { await setTaste(s, before, true); if (pinned) post('/player/mix', { anchors: [...S.mix.anchors, s.id].slice(0, 3) }); });
};
const closeTaste = () => { $('tmenu').hidden = true; };
function tasteMenu(btn, s) {
  const now = tasteOf(s.id), opt = (k, i, t, d) => `<button role="menuitem" data-t="${k}">${I[i]}<span>${t}</span><small>${d}</small></button>`;
  $('tmenu').innerHTML = (now !== 'less' ? opt('less', 'less', '少放一点', '偶尔还会出现') : '') + (now !== 'block' ? opt('block', 'block', '不再播放', '自动排歌时跳过它') : '') + (now ? opt('', 'undo', '恢复正常', '和其他歌一样排') : '');
  $('tmenu').hidden = false;
  const r = btn.getBoundingClientRect(), m = $('tmenu').getBoundingClientRect();
  $('tmenu').style.left = Math.max(8, Math.min(innerWidth - m.width - 8, r.right - m.width)) + 'px';
  $('tmenu').style.top = (r.top - m.height - 6 > 8 ? r.top - m.height - 6 : Math.min(innerHeight - m.height - 8, r.bottom + 6)) + 'px';
  $('tmenu').onclick = e => { const b = e.target.closest('[data-t]'); if (b) { closeTaste(); btn.focus?.(); setTaste(s, b.dataset.t || null); } };
  $('tmenu').querySelector('button').focus({ preventScroll: true });
}
$('down').onclick = () => tasteMenu($('down'), S.song);
addEventListener('pointerdown', e => { if (!e.target.closest('#tmenu')) closeTaste(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeTaste(); });
$('songs').addEventListener('scroll', closeTaste, { passive: true });

/* 记录 */
const loadLog = guard(async () => {
  const d = await api.get('/stats?days=7'), sum = d.days.reduce((a, x) => a + x.minutes, 0), mx = Math.max(1, ...d.days.map(x => x.minutes)), hm = Math.max(1, ...d.hours), hi = d.hours.indexOf(hm), t = d.top[0];
  $('sum').textContent = !sum ? '这七天还没听歌' : `七天听了 ${Math.floor(sum / 60)} 小时 ${sum % 60} 分钟` + (t ? `，《${t.song.title}》放了 ${t.plays} 遍` : '');
  $('days').innerHTML = d.days.map((x, i) => `<li class="${x.minutes === mx ? 'm' : ''}"><span>${i === d.days.length - 1 ? '今天' : '周' + '日一二三四五六'[new Date(x.date + 'T00:00').getDay()]}</span><i style="width:${x.minutes / mx * 100}%"></i><span>${x.minutes} 分钟</span></li>`).join('');
  $('top').innerHTML = d.top.map(x => `<li><img src="${esc(COVERS.of(x.song))}" alt=""><div><div class="cut"${jp(x.song.title)}>${esc(x.song.title)}</div><div class="soft cut">${esc(x.song.artist)}</div></div><span>${+x.plays} 遍</span></li>`).join('');
  $('htitle').textContent = sum ? `${hi} 点到 ${hi + 1} 点听得最多` : '听歌时段';
  $('hours').innerHTML = d.hours.map((v, h) => `<i class="${v === hm ? 'm' : ''}" style="height:${v / hm * 100}%" title="${h} 点，${+v} 分钟"></i>`).join('');
});

/* 穿插设置 */
const names = {};
function paintMix() {
  $('nmin').textContent = S.mix.min; $('nmax').textContent = S.mix.max;
  [S, ...S.queue].forEach(x => names[x.song.id] = x.song); listSongs.forEach(s => names[s.id] = s);
  $('anchors').innerHTML = S.mix.anchors.map(id => names[id]).filter(Boolean).map(s => `<li><img src="${esc(COVERS.of(s))}" alt=""><span class="cut"${jp(s.title)}>${esc(s.title)}</span><button data-x="${esc(s.id)}">移除</button></li>`).join('') || '<li class="soft">还没选。在歌单里点歌曲旁的星标。</li>';
}
$('set').onclick = () => { paintMix(); $('mixdlg').showModal(); };
$('mixdlg').onclick = e => {
  const n = e.target.closest('[data-n]'), x = e.target.closest('[data-x]');
  if (e.target === $('mixdlg') || e.target.closest('[data-close]')) return $('mixdlg').close();
  if (x) post('/player/mix', { anchors: S.mix.anchors.filter(i => i !== x.dataset.x) });
  if (n) { let [k, d] = n.dataset.n.split(','), { min, max } = S.mix; if (k === 'min') { min = Math.min(12, Math.max(1, min + +d)); max = Math.max(max, min); } else { max = Math.min(12, Math.max(1, max + +d)); min = Math.min(min, max); } post('/player/mix', { min, max }); }
};

/* 风景只铺到操作栏上沿，底边对齐 */
const align = () => $('scene').firstElementChild?.setAttribute('viewBox', { sea: '0 0 1600 772', tram: '0 0 1600 700', garden: '0 0 1600 776' }[scene]);
function setScene(v) {
  scene = v; store.set('scene', v); const r = document.documentElement; r.dataset.scene = v; r.removeAttribute('style');
  $('scene').innerHTML = (SCENES.view[v] || SCENES.art[v])?.() || ''; align(); if (v !== 'cover') r.style.colorScheme = 'light'; else if ($('cover').complete && $('cover').naturalWidth) tint($('cover'));
  $$('#scs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === v)); if (S) { paint(); held = 0; follow(); }
}
$('scs').onclick = e => { const b = e.target.closest('[data-s]'); if (b) setScene(b.dataset.s); };
$('pick').onclick = () => { if (!$('scs').children.length) { $('scs').innerHTML = SCENES.list.map(([k, n]) => `<button data-s="${k}" aria-pressed="${k === scene}"><i>${SCENES.art[k]?.() || ''}</i>${n}</button>`).join(''); } $('scdlg').showModal(); };
$('scdlg').onclick = e => { if (e.target === $('scdlg') || e.target.closest('[data-close]')) $('scdlg').close(); };

/* 桌面歌词：桌面软件里开真正的悬浮窗；电脑版 Chrome 或 Edge 用置顶小窗；都没有就在页面里预览 */
let floatApi = null, pip = null;
let deskOpen = false;
const deskOn = on => $('desk').setAttribute('aria-pressed', on);
window.desktop?.onLyricState?.(({ open, locked }) => {
  deskOpen = open;
  deskOn(open);
  $('desk').querySelector('span').textContent = locked ? '解锁桌面歌词' : '桌面歌词';
});
/* 两种桌面歌词各自保存外观。设置面板复用实际歌词组件作预览。 */
let styleMode, sample;
const controls = { font: $('styleFont'), width: $('styleWidth'), opacity: $('styleOpacity') };
const face = $('styleFace'), styleDlg = $('styleDlg');
for (const [key, title] of Object.entries(FloatLyrics.fonts)) face.add(new Option(title, key));

function showStyle(value) {
  const ranges = FloatLyrics.limits[styleMode];
  face.value = value.family;
  for (const [key, el] of Object.entries(controls)) {
    if (ranges[key]) [el.min, el.max] = ranges[key];
    el.value = value[key];
    el.nextElementSibling.textContent = value[key] + (key === 'opacity' ? '%' : ' px');
    el.style.setProperty('--v', (value[key] - el.min) * 100 / (el.max - el.min) + '%');
  }
  const [width, height] = FloatLyrics.sizeOf(styleMode, value);
  const demo = $('styleDemo'), node = $('styleSample');
  const scale = styleMode === 'card' ? Math.min((demo.clientWidth - 20) / width, (demo.clientHeight - 18) / height)
    : Math.min(1, (demo.clientWidth - 16) / (4 * value.font + 20));
  node.style.width = width + 'px';
  node.style.height = height + 'px';
  node.style.transform = 'scale(' + scale + ')';
  sample.refresh(value);
}
function selectStyle(mode) {
  styleMode = mode;
  const card = mode === 'card', theme = scene === 'cover' ? 'sea' : scene;
  $$('[data-style]').forEach(b => b.setAttribute('aria-pressed', b.dataset.style === mode));
  $('styleDemo').dataset.mode = mode;
  $('styleDemo').querySelector('.art').innerHTML = SCENES.art[theme]();
  $('styleNote').textContent = card ? '小窗高度随宽度和字号调整。拖动右下角也能缩放。' : '字号保持不变，长句自动滚动。拖动右下角也能调整宽度。';
  if (!sample) sample = FloatLyrics.mount($('styleSample'), { preview: mode });
  else sample.changeMode(mode);
  sample.set({ song: { id: 'sample', title: '海边的风', artist: '屿音乐' }, position: 0, until: 10, scene: theme,
    line: { t: 0, parts: [[card ? '风吹过海面' : '海边的风']] }, next: { parts: [['远处的帆慢慢靠岸']] } });
  showStyle(FloatLyrics.settings(mode));
}
function openStyle() {
  closePops();
  if (!styleDlg.open) styleDlg.showModal();
  selectStyle(FloatLyrics.currentMode());
}
function applyStyle(value) {
  const saved = FloatLyrics.save(styleMode, value);
  if (floatApi?.mode() === styleMode) floatApi.refresh(saved);
  showStyle(saved);
}
$('styleTabs').onclick = e => { if (e.target.dataset.style) selectStyle(e.target.dataset.style); };
styleDlg.oninput = () => applyStyle({
  family: face.value, font: +controls.font.value, width: +controls.width.value, opacity: +controls.opacity.value
});
$('styleReset').onclick = () => applyStyle({});
$('styleDone').onclick = () => styleDlg.close();
$('lyricStyle').onclick = openStyle;
window.desktop?.onSettings?.(openStyle);
addEventListener('storage', e => {
  if (styleDlg.open && e.key === 'gjs.f.' + styleMode) showStyle(FloatLyrics.settings(styleMode));
});
addEventListener('resize', () => { if (styleDlg.open) showStyle(FloatLyrics.settings(styleMode)); });
function closeFloat() { floatApi = null; $('float').hidden = true; const p = pip; pip = null; p?.close(); deskOn(false); }
$('desk').onclick = async () => {
  if (window.desktop) return deskOn(await desktop.toggle());
  if (floatApi) return closeFloat();
  const cmd = c => post('/player/' + c);
  if (window.documentPictureInPicture && window.top === window) try {
    const [width, height] = FloatLyrics.sizeOf(FloatLyrics.currentMode());
    pip = await documentPictureInPicture.requestWindow({ width, height });
    const h = pip.document.createElement('div'); h.style.cssText = 'position:fixed;inset:0'; pip.document.body.style.cssText = 'margin:0;background:' + SCENES.ink[scene][1]; pip.document.title = '桌面歌词'; pip.document.body.append(h);
    floatApi = FloatLyrics.mount(h, { cmd, onClose: closeFloat, onSettings: openStyle,
      onSize: (w, h) => { try { pip?.resizeTo(w, h); } catch {} } }); pip.addEventListener('pagehide', closeFloat); return deskOn(true);
  } catch { pip = null; }
  const h = $('float'); h.hidden = false; h.style.cssText = '';
  const shadow = $('float').shadowRoot; if (shadow) { const n = h.cloneNode(false); h.replaceWith(n); }
  const box = $('float');
  floatApi = FloatLyrics.mount(box, { cmd, onClose: closeFloat, onSettings: openStyle,
    onSize: (w, y) => { box.style.width = Math.min(w, innerWidth - 24) + 'px'; box.style.height = y + 'px'; const b = box.getBoundingClientRect(); if (b.bottom > innerHeight) box.style.top = Math.max(0, innerHeight - y) + 'px'; if (b.left < 0 || b.right > innerWidth) { box.style.right = 'auto'; box.style.left = Math.max(12, innerWidth - b.width - 28) + 'px'; } },
    onDrag: (x, y) => { const b = box.getBoundingClientRect(); box.style.right = 'auto'; box.style.left = Math.max(0, Math.min(innerWidth - b.width, b.left + x)) + 'px'; box.style.top = Math.max(0, Math.min(innerHeight - b.height, b.top + y)) + 'px'; } });
  deskOn(true); toast('这是预览，可以拖。桌面版里它会浮在所有窗口上面');
};

/* 登录：扫码，账号密码不经过这个页面 */
let logRun = 0;
function welcome(message, label, action) {
  document.querySelector('nav').inert = $('find').inert = true;
  document.querySelector('main').hidden = true;
  $('dock').hidden = true;
  $('welcome').hidden = false;
  $('notice').textContent = message;
  $('retry').hidden = !action;
  $('retry').textContent = label;
  $('retry').onclick = action;
}
function ready() {
  document.querySelector('nav').inert = $('find').inert = false;
  $('welcome').hidden = true;
  document.querySelector('main').hidden = false;
  $('dock').hidden = false;
}
$('logout').onclick = guard(async () => {
  await api.post('/logout');
  location.reload();
});
async function login() {
  $('logout').hidden = true;
  if (window.desktop?.startup) updateStartup();
  const run = ++logRun; $('qr').hidden = true; $('logbtn').textContent = '关闭'; $('logbtn').onclick = () => $('logdlg').close();
  if (!$('logdlg').open) $('logdlg').showModal();
  if (!api || api.needPair) {
    $('logh').textContent = '网易云账号';
    $('logmsg').textContent = '播放器尚未连接，连接后再打开账号面板。';
    return;
  }
  if (api.mock) { $('logmsg').textContent = '接上后端后，这里会出现二维码。用网易云 App 扫一下，就能读到你的歌单和红心。'; return; }
  try {
    const st = await api.get('/status');
    if (run !== logRun) return;
    if (st.loggedIn) {
      $('logh').textContent = st.user?.name || '网易云音乐';
      $('logmsg').textContent = '已连接网易云音乐';
      if (api.engine === 'netease') {
        const status = { pending: '正在同步听歌记录', ok: '上次听歌记录已提交', failed: '上次听歌记录未确认同步' };
        $('logmsg').textContent += ' · ' + (status[S?.sync?.status] || '听歌记录自动同步');
      }
      $('logout').hidden = api.engine !== 'netease';
      return;
    }
    $('logh').textContent = '登录网易云';
    $('logmsg').textContent = '打开手机上的网易云，扫这个码'; const q = await api.post('/login/qr'); if (run !== logRun) return;
    $('qr').src = q.image; $('qr').hidden = false;
    while (run === logRun && $('logdlg').open) {
      await new Promise(r => setTimeout(r, 2000));
      if (run !== logRun) return;
      const r = await api.get('/login/qr/' + encodeURIComponent(q.key));
      if (run !== logRun) return;
      if (r.state === 'scanned') $('logmsg').textContent = '扫到了，在手机上点确认';
      if (r.state === 'done') {
        $('logdlg').close();
        $('acct').classList.add('connected');
        welcome('正在读取你的网易云歌单…');
        list = null;
        await loadSide();
        return;
      }
      if (r.state === 'expired') { $('logmsg').textContent = '二维码过期了'; $('qr').hidden = true; $('logbtn').textContent = '换一个'; $('logbtn').onclick = login; return; }
    }
  } catch (e) {
    if (run !== logRun) return;
    $('qr').hidden = true;
    $('logmsg').textContent = e.message;
    $('logbtn').textContent = '重新获取二维码';
    $('logbtn').onclick = login;
  }
}
async function updateStartup(on) {
  const button = $('boot');
  if (button.disabled) return;
  button.hidden = false;
  button.disabled = true;
  $('bootError').hidden = true;
  try {
    const enabled = await window.desktop.startup(on);
    button.setAttribute('aria-pressed', String(enabled));
  } catch {
    $('bootError').textContent = on === undefined
      ? '读取开机启动状态失败，请重新打开账号面板。'
      : '开机启动设置未保存，请检查 Windows 的启动应用设置。';
    $('bootError').hidden = false;
  } finally {
    button.disabled = false;
  }
}
$('boot').onclick = () => updateStartup($('boot').getAttribute('aria-pressed') !== 'true');
$('acct').onclick = login; $('logdlg').addEventListener('close', () => logRun++);

/* 控制 */
function show(v) { view = v; for (const s of ['play', 'lists', 'log']) $(s).hidden = s !== v; document.body.dataset.v = v; $('mini').hidden = v === 'play'; document.querySelector('#dock .modes').hidden = document.querySelector('.next').hidden = v !== 'play'; $('scene').classList.toggle('dim', v !== 'play');
  $$('[data-view]').forEach(b => b.dataset.view === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (v === 'log') loadLog(); if (v === 'lists') paintSongs(); if (v === 'play') { held = 0; follow(); } }
$$('[data-view]').forEach(b => b.onclick = () => show(b.dataset.view)); $('mini').onclick = () => show('play');
$$('[data-do]').forEach(b => { if (I[b.dataset.do]) b.innerHTML = I[b.dataset.do]; b.onclick = () => { held = 0; post('/player/' + b.dataset.do); }; });
$$('[data-mode]').forEach(b => b.onclick = () => post('/player/mode', { mode: b.dataset.mode }));
$('renew').onclick = () => post('/player/mode', { mode: 'heart' });
$('ribbon').onclick = e => { const b = e.target.closest('[data-q]'); if (b) post('/player/play', { queueIndex: +b.dataset.q }); };
$('ribbon').addEventListener('wheel', e => { if (!e.deltaX) { $('ribbon').scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
$('like').innerHTML = I.heart; $('pin').innerHTML = I.pin; $('like').onclick = () => like(S.song); $('pin').onclick = () => pin(S.song);
$('seek').oninput = () => dragging = true; $('seek').onchange = async () => { await post('/player/seek', { position: +$('seek').value }); dragging = false; };
const volIcon = v => { const k = v < 1 ? 'vol0' : v < 50 ? 'vol1' : 'vol2'; if ($('vi').dataset.k !== k) { $('vi').dataset.k = k; $('vi').innerHTML = I[k]; } };
let vt; $('vol').oninput = () => { volIcon(+$('vol').value); $('vol').style.setProperty('--v', $('vol').value + '%'); clearTimeout(vt); vt = setTimeout(() => post('/player/volume', { volume: +$('vol').value }), 120); };
addEventListener('keydown', e => { if (e.target.closest('input,dialog') || e.ctrlKey || e.metaKey || e.altKey || !S) return;
  if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); post('/player/toggle'); } if (e.key === 'ArrowRight') post('/player/next'); if (e.key === 'ArrowLeft') post('/player/prev'); });
addEventListener('resize', () => { align(); held = 0; follow(); });

/* 上次的最爱、间隔、播放顺序、音量和音质，打开时恢复 */
let listReady = false, restoring = false, restored = false;
async function restore() {
  // 歌单和播放状态通过不同连接返回，等两边都到齐再恢复，避免默认值覆盖上次设置。
  if (!listReady || !S || restoring || restored) return;
  restoring = true;
  const p = store.get('player', null);
  if (p && !S.revision) {
    const has = id => listSongs.some(s => s.id === id && s.playable !== false), quiet = (a, b) => api.post('/player/' + a, b).catch(() => {});
    if (Number.isFinite(p.volume)) await quiet('volume', { volume: p.volume });
    if (p.mix && Array.isArray(p.mix.anchors)) await quiet('mix', { anchors: p.mix.anchors.filter(has), min: p.mix.min, max: p.mix.max });
    if (p.mode) await quiet('mode', { mode: p.mode });
    if (p.quality && S.qualities?.some(q => q.id === p.quality)) await quiet('quality', { quality: p.quality });
  }
  restoring = false;
  restored = true;
}
/* 小菜单 */
const closePops = () => $$('[data-pop]').forEach(b => { $(b.dataset.pop).hidden = true; b.setAttribute('aria-expanded', false); });
$$('[data-pop]').forEach(b => b.onclick = e => { e.stopPropagation(); const open = $(b.dataset.pop).hidden; closePops(); $(b.dataset.pop).hidden = !open; b.setAttribute('aria-expanded', open); });
addEventListener('click', e => { if (!e.target.closest('.pop')) closePops(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closePops(); });
$('qualpop').onclick = async e => { const b = e.target.closest('[data-ql]'); if (!b) return; closePops(); await post('/player/quality', { quality: b.dataset.ql, position: pos() }); };
let ticking = false, reconnectTimer, reconnectAttempts = 0;
setScene(scene);
async function boot() {
  clearTimeout(reconnectTimer);
  removeEventListener('online', boot);
  $('retry').hidden = true;
  $('retry').onclick = null;
  try { api = await connect(); }
  catch (error) {
    welcome(error.message, '重新连接', boot);
    // 开机时桌面可能先于网络就绪，保留手动重连并在联网后自动恢复。
    if (window.desktop) {
      addEventListener('online', boot, { once: true });
      if (reconnectAttempts < 3) reconnectTimer = setTimeout(boot, 4000 * ++reconnectAttempts);
    }
    return;
  }
  if (api.needPair) { $('pairdlg').showModal(); $('pairf').onsubmit = async e => { e.preventDefault(); try { await httpApi.post('/pair', { code: $('paircode').value }); $('pairdlg').close(); boot(); } catch (x) { toast(x.status === 401 ? '配对码不对，再看一眼电脑端' : x.message); } }; return; }
  $('demo').hidden = !api.mock;
  if (api.engine === 'netease') {
    $('moods').hidden = $('moods').previousElementSibling.hidden = true;
    $('q').placeholder = '搜索网易云音乐';
    welcome('正在连接网易云音乐…');
  }
  api.on(s => {
    if (!S) ready();
    if (s.sync?.status === 'failed' && S?.sync?.status !== 'failed') toast('网易云未确认本次听歌记录，已保留本地记录');
    if (s.unavailable && s.unavailable.id !== S?.unavailable?.id) {
      const track = listSongs.find(item => item.id === s.unavailable.id);
      if (track) {
        track.playable = false;
        track.reason = s.unavailable.reason;
        if (view === 'lists') paintSongs();
      }
    }
    S = s;
    restore();
    got = performance.now();
    paint();
  });
  if (!ticking) { ticking = true; tick(); }
  if (!api.mock) {
    const status = api.status;
    if (!status.loggedIn) {
      welcome('登录网易云音乐，读取红心和歌单', '扫码登录', login);
      return login();
    }
    $('acct').classList.add('connected');
    $('acct').title = status.user?.name || '网易云账号';
  }
  await loadSide();
}
boot();
}
