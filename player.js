const { createMixer, shuffle, heartQueue } = require('./queue');

function createPlayer(source, emit, log, taste = { level: () => null, levels: () => ({}), set() {} }, clock = () => performance.now()) {
  const state = {
    song: null, anchor: false, playing: false, position: 0, volume: 60,
    source: { id: 'liked', name: '我喜欢的' }, mode: 'mix',
    mix: { anchors: [], min: 3, max: 5 }, queue: [],
    revision: 0, seekId: 0, loading: false, unavailable: null, heartLoading: false,
    // 音源提供 qualities 时才有音质可选
    quality: source.defaultQuality || source.qualities?.[0]?.id || null, actual: null
  };
  let pool = [], history = [], mixer, media, request = 0;
  // 一次播放跨越暂停、切音质和拖动进度，但不跨越单曲循环的两遍。
  let listen, syncSerial = 0;
  const pending = new Set();
  function stopClock() {
    if (listen?.since != null) {
      listen.elapsed += (clock() - listen.since) / 1000;
      listen.since = null;
    }
  }
  function finishListen() {
    stopClock();
    const play = listen;
    listen = null;
    if (!play || !source.scrobble) return;
    // 取实际播放进度与运行时间的较小值，不能把快进、卡顿或暂停算进去。
    const seconds = Math.floor(Math.min(play.seconds, play.elapsed, play.song.duration));
    if (!Number.isFinite(seconds) || seconds < 1) return;
    const serial = ++syncSerial;
    state.sync = { serial, status: 'pending' };
    const job = async () => {
      let status;
      try {
        await source.scrobble(play.song, play.sourceId, seconds);
        status = 'ok';
      } catch {
        // 请求超时也可能已经送达，不自动重发。
        status = 'failed';
      }
      if (serial === syncSerial) {
        state.sync = { serial, status };
        emit();
      }
    };
    const p = job();
    pending.add(p);
    p.then(() => pending.delete(p), () => pending.delete(p));
  }
  function finish() {
    pause();
    finishListen();
    return Promise.allSettled([...pending]);
  }
  let heartRun = 0;
  const song = id => source.songs.get(String(id));
  const playable = s => s && s.playable !== false;
  const item = s => ({ song: s, anchor: state.mode === 'mix' && state.mix.anchors.includes(s.id) });
  /* 不想听的歌：排到时换一首别的，间隔不变。少放的有四分之一机会留下 */
  const wanted = s => playable(s) && !taste.level(s.id);
  const skip = id => { const l = taste.level(id); return l === 'block' || (l === 'less' && Math.random() >= .25); };
  function cancelHeart() {
    heartRun++;
    state.heartLoading = false;
  }
  async function loadHeart(append = false) {
    if (!state.song || !source.heartbeat) throw Error('请先选择一首歌');
    const run = ++heartRun;
    const liked = [...source.songs.values()].filter(s => s.liked && wanted(s));
    const renew = state.mode === 'heart';
    const seed = renew && state.queue.length && liked.length ? liked[Math.floor(Math.random() * liked.length)] : state.song;
    state.heartLoading = true;
    emit();
    try {
      const tracks = await source.heartbeat(seed);
      if (run !== heartRun) return false;
      const exclude = [state.song.id, ...history.slice(-30).map(x => x.song.id)];
      if (renew) exclude.push(...state.queue.map(x => x.song.id));
      const batch = heartQueue(tracks, liked, exclude, s => !skip(s.id));
      if (!batch.length) throw Error('暂时没有新的心动推荐，请稍后再试');
      state.mode = 'heart';
      state.anchor = false;
      if (!append) state.queue = [];
      state.queue.push(...batch.map(item));
      return true;
    } catch (error) {
      if (run !== heartRun) return false;
      throw error;
    } finally {
      if (run === heartRun) { state.heartLoading = false; emit(); }
    }
  }
  function replenish() {
    if (state.mode === 'heart' && state.queue.length < 6 && !state.heartLoading) {
      // 预取失败时不打断当前播放，下一次切歌时重试。
      loadHeart(true).catch(() => {});
    }
  }
  function other(taken) {
    const options = pool.filter(s => wanted(s) && !taken.has(s.id) && !state.mix.anchors.includes(s.id) && s.id !== state.song?.id);
    return options[Math.floor(Math.random() * options.length)];
  }
  function fill(count) {
    const taken = new Set(state.queue.map(x => x.song.id)), out = [];
    for (const entry of mixer.take(count)) {
      let s = song(entry.id);
      if (!entry.anchor && skip(s.id)) s = other(taken) || (taste.level(s.id) === 'block' ? null : s);
      if (s) { taken.add(s.id); out.push(item(s)); }
    }
    return out;
  }
  function rebuild(skipped = false) {
    if (state.mode === 'heart') return;
    const current = state.song?.id;
    const songs = pool.filter(playable);
    state.anchor = state.mode === 'mix' && state.mix.anchors.includes(current);
    if (state.mode === 'mix') {
      mixer = createMixer({ pool: songs, anchors: state.mix.anchors.map(song).filter(playable),
        min: state.mix.min, max: state.mix.max, lastId: current });
      if (skipped) mixer.skippedAnchor();
      state.queue = [];
      state.queue = fill(24);
    } else if (state.mode === 'shuffle') {
      const others = songs.filter(s => s.id !== current && !skip(s.id));
      state.queue = shuffle(others.length ? others : songs.filter(s => taste.level(s.id) !== 'block'), Math.random).map(item);
    } else {
      const i = songs.findIndex(s => s.id === current);
      state.queue = [...songs.slice(i + 1), ...songs.slice(0, i + 1)].filter(s => !skip(s.id)).map(item);
    }
  }
  function snapshot() {
    return { ...state, tastes: taste.levels(), qualities: source.qualities || [], queue: state.queue.slice(0, 24) };
  }
  function init(songs) {
    if (state.song || !songs.length) return;
    pool = songs;
    state.song = songs.find(wanted) || songs.find(playable) || songs[0];
    rebuild();
    emit();
  }
  function pause() {
    request++;
    stopClock();
    state.loading = state.playing = false;
    log?.flush();
    emit();
  }
  async function begin(target, commit = () => {}, position = 0, keep = false) {
    if (!playable(target)) throw Error(target?.reason || '这首歌暂时无法播放');
    const ticket = ++request;
    state.loading = true;
    emit();
    try {
      const got = await source.audio(target, state.quality);
      const url = got?.url ?? got;
      if (ticket !== request) return;
      commit();
      if (!keep) {
        finishListen();
        listen = { song: target, sourceId: state.source.id, elapsed: 0, since: clock(), seconds: 0 };
      }
      media = url;
      state.actual = got?.quality || null;
      state.song = target;
      state.anchor = item(target).anchor;
      state.revision++;
      state.position = position;
      state.playing = true;
      if (!keep) log?.start(target);
      log?.at(position);
      if (state.mode === 'heart') replenish();
      else if (!state.queue.length) rebuild();
      else if (state.mode === 'mix' && state.queue.length < 12) state.queue.push(...fill(12));
    } catch (error) {
      if (ticket !== request) return;
      if (!playable(target)) {
        state.unavailable = { id: target.id, reason: target.reason };
        state.mix.anchors = state.mix.anchors.filter(id => id !== target.id);
        state.queue = state.queue.filter(x => x.song.id !== target.id);
        if (state.mode === 'mix') rebuild();
      }
      throw error;
    } finally {
      if (ticket === request) {
        state.loading = false;
        emit();
      }
    }
  }
  function remember() {
    if (state.song && playable(state.song)) history.push(item(state.song));
    if (history.length > 100) history.shift();
  }
  async function next(auto) {
    if (auto && state.mode === 'one') return begin(state.song);
    if (state.anchor && !auto) rebuild(true);
    if (!state.queue.length && state.mode === 'heart') {
      const before = request;
      if (!await loadHeart(true) || request !== before) return;
    }
    if (!state.queue.length) rebuild();
    // 连续遇到试听曲目时限制重试次数，网络故障直接提示。
    for (let attempt = 0; attempt < 5; attempt++) {
      const target = state.queue[0];
      if (!target) return pause();
      try {
        return await begin(target.song, () => {
          remember();
          state.queue.shift();
        });
      } catch (error) {
        if (playable(target.song) || !state.queue.length || attempt === 4) throw error;
      }
    }
  }
  async function control(action, b) {
    switch (action) {
      case 'play': {
        if (b.queueIndex != null) {
          if (!Number.isInteger(b.queueIndex) || !state.queue[b.queueIndex]) throw Error('队列已更新');
          return begin(state.queue[b.queueIndex].song, () => {
            remember();
            state.queue.splice(0, b.queueIndex + 1);
          });
        }
        if (b.songId) return begin(song(b.songId), remember);
        if (!Array.isArray(b.songIds)) throw Error('请先选歌');
        const selection = [...new Set(b.songIds)].map(song).filter(playable);
        const first = b.startId ? selection.find(s => s.id === b.startId)
          : (state.mode === 'mix' && state.mix.anchors.map(song).find(s => selection.includes(s))) || selection.find(wanted) || selection[0];
        return begin(first, () => {
          remember();
          cancelHeart();
          pool = selection;
          state.source = { id: String(b.source?.id || ''), name: String(b.source?.name || '当前歌单') };
          state.queue = [];
        });
      }
      case 'toggle':
        if (state.loading || state.playing) return pause();
        if (!media) return begin(state.song, undefined, state.position);
        if (listen) listen.since = clock();
        state.playing = true;
        break;
      case 'next': return next(false);
      case 'prev':
        if (state.position > 4 || !history.length) {
          state.position = 0;
          log?.at(0);
          state.seekId++;
          break;
        }
        return begin(history.at(-1).song, () => {
          history.pop();
          state.queue.unshift(item(state.song));
        });
      case 'seek':
        if (!state.song || !Number.isFinite(b.position)) throw Error('请选择有效进度');
        state.position = Math.max(0, Math.min(state.song.duration, b.position));
        log?.at(state.position);
        state.seekId++;
        break;
      case 'quality': {
        if (!source.qualities?.some(q => q.id === b.quality)) throw Error('没有这个音质');
        if (b.quality === state.quality) return;
        const before = state.quality, wasPlaying = state.playing;
        state.quality = b.quality;
        if (!media || state.loading) break;
        try { await begin(state.song, undefined, Number.isFinite(b.position) ? b.position : state.position, true); }
        catch (error) { state.quality = before; emit(); throw error; }
        if (!wasPlaying) pause();
        return;
      }
      case 'volume':
        if (!Number.isFinite(b.volume)) throw Error('音量无效');
        state.volume = Math.min(100, Math.max(0, b.volume));
        break;
      case 'mode':
        if (b.mode === 'heart') return loadHeart();
        if (!['mix', 'order', 'one', 'shuffle'].includes(b.mode)) throw Error('播放模式无效');
        cancelHeart();
        state.mode = b.mode;
        rebuild();
        break;
      case 'mix': {
        const { anchors, min, max } = { ...state.mix, ...b };
        if (!Array.isArray(anchors) || anchors.length > 3 || !anchors.every(id => playable(song(id))) ||
          !Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 12 || min > max) throw Error('穿插设置无效');
        anchors.forEach(id => { if (!state.mix.anchors.includes(id)) taste.set(song(id), null); });   // 设成最爱就不再算不想听
        state.mix = { anchors, min, max };
        rebuild();
        break;
      }
      case 'queue':
        if (!playable(song(b.songId))) throw Error('这首歌暂时无法播放');
        state.queue.unshift(item(song(b.songId)));
        break;
      default: throw Error('没有这个播放操作');
    }
    emit();
  }
  async function setTaste(id, level) {
    const s = song(id) || taste.list?.().find(x => x.id === id);
    if (!s) throw Error('没有找到这首歌');
    taste.set(s, level);
    if (level) {
      if (state.mix.anchors.includes(id)) { state.mix.anchors = state.mix.anchors.filter(x => x !== id); rebuild(); }
      const taken = new Set(state.queue.map(x => x.song.id));
      state.queue = state.queue.flatMap(x => {
        if (x.song.id !== id) return [x];
        const s = state.mode === 'mix' && other(taken);
        if (s) taken.add(s.id);
        return s ? [item(s)] : [];
      });
      if (level === 'block' && state.song?.id === id) {
        if (!state.queue.length) rebuild();
        if (state.playing || state.loading) return next(false);
        const x = state.queue.shift();
        if (x) { finishListen(); state.song = x.song; state.anchor = x.anchor; state.position = 0; media = null; }
      }
    }
    emit();
  }
  async function report(b) {
    if (b.revision !== state.revision || b.seekId !== state.seekId || !state.song) return;
    if (Number.isFinite(b.position) && state.playing && b.position >= state.position) {
      const pos = Math.max(0, b.position);
      const delta = pos - state.position;
      if (listen && delta > 0 && delta < 12) listen.seconds += delta;
      state.position = pos;
      log?.progress(state.position);
    }
    if (b.event === 'error') {
      finishListen();
      media = null;
      state.position = 0;
      return pause();
    }
    if (b.event === 'ended' && state.playing && !state.loading) {
      finishListen();
      log?.flush();
      state.playing = false;
      state.position = 0;
      media = null;
      return next(true);
    }
    if (b.event === 'paused' && !state.loading) { stopClock(); state.playing = false; }
    emit();
  }
  return { init, snapshot, control, report, pause, finish, setTaste,
    stream: revision => revision === state.revision ? media : null };
}

module.exports = { createPlayer };
