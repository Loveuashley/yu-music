// 与 Folia 相同的网易云接口库。仅在本机服务内使用本次扫码获得的会话。
const { randomUUID } = require('node:crypto');

const defaultQuality = 'exhigh';
const qualityOptions = [
  { id: 'standard', name: '标准' },
  { id: 'higher', name: '较高' },
  { id: 'exhigh', name: '极高' },
  { id: 'lossless', name: '无损' },
  { id: 'hires', name: 'Hi-Res' },
  { id: 'jyeffect', name: '高清臻音' },
  { id: 'sky', name: '沉浸环绕声' },
  { id: 'vivid', name: '臻音全景声' },
  { id: 'jymaster', name: '超清母带' }
];
const baseQualities = ['standard', 'higher', 'exhigh'];

function actualQuality(track) {
  if (qualityOptions.some(q => q.id === track.level)) return track.level;
  // 旧响应没有 level 时，只按明确的编码和码率判断，避免把请求档位当成实播档位。
  if (track.type === 'flac') return track.sr > 48000 ? 'hires' : 'lossless';
  if (track.br > 0 && track.br <= 320000) {
    if (track.br <= 128000) return 'standard';
    return track.br <= 192000 ? 'higher' : 'exhigh';
  }
  return null;
}

function parseLrc(text = '') {
  const entries = [];
  for (const line of text.split(/\r?\n/)) {
    const times = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const words = line.replace(/\[\d+:\d+(?:\.\d+)?\]/g, '').trim();
    for (const match of times) entries.push([Number(match[1]) * 60 + Number(match[2]), words]);
  }
  return entries.sort((a, b) => a[0] - b[0]);
}

function timedLyrics(data) {
  const translations = new Map(parseLrc(data.tlyric?.lyric));
  const ends = new Map(), lines = [];
  // 有逐字时间时，仅采用对应同一句的持续时间，避免错配不同版本的歌词。
  const normalize = s => s.replace(/\s/g, '');
  for (const row of (data.yrc?.lyric || '').split(/\r?\n/)) {
    const m = row.match(/^\[(\d+),(\d+)\](.+)$/);
    if (!m || !Number(m[2])) continue;
    const words = normalize(m[3].replace(/\(\d+,\d+,\d+\)/g, ''));
    ends.set(Number(m[1]), { words, end: (Number(m[1]) + Number(m[2])) / 1000 });
  }
  for (const [t, text] of parseLrc(data.lrc?.lyric)) {
    if (!text) {
      // 保留原有歌词下标，空行只用于结束上一句。
      const prev = lines.at(-1);
      if (prev && t > prev.t) prev.end = Math.min(t, prev.end ?? Infinity);
      continue;
    }
    const line = { t, parts: [[text]], tr: translations.get(t) || '' };
    const timed = ends.get(Math.round(t * 1000));
    if (timed?.words === normalize(text)) line.end = timed.end;
    lines.push(line);
  }
  return lines;
}

function createSource(request, storage) {
  const songs = new Map(), covers = new Map(), lyricsCache = new Map();
  const liked = new Set(), lists = new Map();
  let recommendations = [], recommendedAt = 0, dailyAt = 0;
  const fresh = time => Date.now() - time < 3600000 && new Date(time).toDateString() === new Date().toDateString();
  const available = new Set(baseQualities);
  const checked = new Set();
  let account, session = storage?.load() || '', pending, savedLists, generation = 0;
  const expired = () => Object.assign(Error('登录已过期，请在账号里退出后重新扫码'), { code: 301 });

  async function call(method, options = {}, auth = session) {
    const version = generation;
    let result;
    try {
      result = await request(method, { ...options, cookie: auth, randomCNIP: false, timeout: 18000 });
    } catch (error) {
      if (error.body?.code === 301) throw expired();
      throw Error('网易云请求失败，请检查网络后重试');
    }
    if (version !== generation) throw Error('账号已切换，请重试');
    const data = result.body;
    if (data?.code === 301) throw expired();
    if (!data || (data.code != null && ![200, 800, 801, 802, 803].includes(data.code))) {
      throw Error('网易云暂时无法完成这个请求，请稍后再试');
    }
    return data;
  }
  async function profile(auth) {
    const data = await call('login_status', {}, auth);
    const user = data.data?.profile ?? data.profile;
    if (user?.userId) return { id: String(user.userId), name: user.nickname };
  }
  async function status() {
    if (session && !account) {
      try { account = await profile(session); }
      catch (error) {
        if (error.code !== 301) throw error;
      }
      if (!account) logout();
    }
    return { ok: true, engine: 'netease', loggedIn: !!account, user: account && { name: account.name } };
  }
  function logout() {
    generation++;
    session = '';
    account = pending = savedLists = undefined;
    recommendations = [];
    recommendedAt = dailyAt = 0;
    checked.clear();
    available.clear();
    for (const id of baseQualities) available.add(id);
    for (const cache of [songs, covers, liked, lists, lyricsCache]) cache.clear();
    storage?.clear();
  }
  async function loginStart() {
    const key = (await call('login_qr_key', {}, '')).data?.unikey;
    if (!key) throw Error('暂时无法获取二维码，请稍后重试');
    const image = (await call('login_qr_create', { key, qrimg: true }, '')).data?.qrimg;
    if (!image?.startsWith('data:image/png;base64,')) throw Error('二维码生成失败，请重试');
    pending = { key, handle: randomUUID() };
    return { key: pending.handle, image };
  }
  async function loginPoll(handle) {
    const ticket = pending;
    if (!ticket || ticket.handle !== handle) return { state: 'expired' };
    const result = await call('login_qr_check', { key: ticket.key }, '');
    if (result.code === 803) {
      if (!result.cookie) throw Error('授权未完成，请重新扫码');
      const user = await profile(result.cookie);
      if (pending !== ticket) return { state: 'expired' };
      if (!user) throw Error('账号信息获取失败，请重试');
      storage?.save(result.cookie);
      session = result.cookie;
      account = user;
      pending = undefined;
      return { state: 'done' };
    }
    return { state: ({ 800: 'expired', 801: 'waiting', 802: 'scanned' })[result.code] || 'expired' };
  }
  function cover(key, url) {
    if (url) covers.set(key, url);
    return '/api/covers/' + key;
  }
  function normalize(raw, privilege) {
    const id = String(raw.id);
    const existing = songs.get(id);
    if (existing) return existing;
    const unavailable = (privilege ?? raw.privilege)?.st < 0;
    const song = {
      id, originalId: id, title: raw.name,
      artist: (raw.ar || raw.artists || []).map(a => a.name).join('、') || '未知歌手',
      duration: (raw.dt ?? raw.duration ?? 0) / 1000,
      cover: cover(id, raw.al?.picUrl || raw.album?.picUrl),
      liked: liked.has(id), playable: !unavailable,
      reason: unavailable ? '暂时无播放权限' : ''
    };
    songs.set(id, song);
    return song;
  }
  async function playlists() {
    if (savedLists) return savedLists;
    const rows = [];
    do {
      const page = await call('user_playlist', { uid: account.id, offset: rows.length, limit: 100 });
      if (!page.playlist?.length) break;
      rows.push(...page.playlist);
      if (!page.more) break;
    } while (rows.length < 10000);
    const heart = rows.find(row => row.specialType === 5 && String(row.userId) === account.id)
      ?? rows.find(row => row.specialType === 5 && !row.subscribed) ?? rows[0];
    const library = [heart, ...rows.filter(row => row !== heart)].filter(Boolean).map(row => {
      const id = String(row.id);
      return { id, name: row === heart ? '我喜欢的音乐' : row.name, kind: 'mine',
        count: row.trackCount, cover: cover('p' + id, row.coverImgUrl) };
    });
    library.push({ id: 'daily', kind: 'recommend', name: '每日推荐单曲', cover: '/api/covers/daily' });
    savedLists = library;
    return library;
  }
  async function recommendedPlaylists() {
    if (fresh(recommendedAt)) return recommendations;
    const data = await call('recommend_resource');
    const unique = new Map();
    for (const row of data.recommend || []) {
      if (!row.id || !row.name) continue;
      const id = String(row.id);
      unique.set(id, { id, name: row.name, kind: 'collection', count: row.trackCount,
        cover: cover('p' + id, row.picUrl || row.coverImgUrl) });
    }
    for (const row of recommendations) {
      if (!savedLists?.some(l => l.id === row.id)) lists.delete(row.id);
    }
    recommendations = [...unique.values()];
    recommendedAt = recommendations.length ? Date.now() : 0;
    return recommendations;
  }
  async function heartbeat(seed) {
    const library = await playlists();
    const heart = library.find(l => l.kind === 'mine');
    if (!seed) return [];
    // 网易云心动模式返回的条目包含 songInfo，老响应可能只有歌曲 ID。
    if (heart) {
      try {
        const result = await call('playmode_intelligence_list', { id: seed.id, pid: heart.id, count: 24 });
        const rows = result.data || [];
        const missing = rows.filter(r => !r.songInfo && r.id && !songs.has(String(r.id))).map(r => r.id);
        if (missing.length) {
          const details = await call('song_detail', { ids: missing.join(',') });
          for (const track of details.songs || []) normalize(track);
        }
        const tracks = rows.map(r => r.songInfo?.id ? normalize(r.songInfo) : songs.get(String(r.id))).filter(Boolean);
        if (tracks.some(s => s.id !== seed.id && !s.liked && s.playable)) return tracks;
      } catch (error) {
        if (error.code === 301 || !account) throw error;
      }
    }
    // 心动接口没有给出新歌时，使用同一音源的相似歌曲和每日单曲。
    try {
      const result = await call('simi_song', { id: seed.id, limit: 24 });
      const tracks = (result.songs || []).map(s => normalize(s));
      if (tracks.some(s => s.playable && !s.liked && s.id !== seed.id)) return tracks;
    } catch (error) {
      if (error.code === 301 || !account) throw error;
    }
    return playlistSongs('daily');
  }
  async function playlistSongs(id) {
    if (lists.has(id) && (id !== 'daily' || fresh(dailyAt))) return lists.get(id);
    const library = await playlists();
    if (![...library, ...recommendations].some(l => l.id === id)) throw Error('找不到这个歌单');
    let result;
    if (id === 'daily') {
      const daily = await call('recommend_songs');
      result = (daily.data?.dailySongs ?? []).map(s => normalize(s));
      dailyAt = result.length ? Date.now() : 0;
    } else {
      const { playlist } = await call('playlist_detail', { id });
      const ids = (playlist?.trackIds ?? playlist?.tracks ?? []).map(s => String(s.id));
      if (id === library[0].id) {
        liked.clear();
        ids.forEach(key => liked.add(key));
        for (const s of songs.values()) s.liked = liked.has(s.id);
      }
      const missing = ids.filter(key => !songs.has(key));
      const candidates = new Map();
      for (let offset = 0; offset < missing.length; offset += 400) {
        const page = await call('song_detail', { ids: missing.slice(offset, offset + 400).join(',') });
        const privileges = new Map(page.privileges?.map(p => [String(p.id), p]));
        for (const track of page.songs) {
          const rights = privileges.get(String(track.id)) ?? track.privilege;
          normalize(track, rights);
          if (!rights || rights.st < 0 || rights.plLevel === 'none' || rights.pl === 0) continue;
          // plLevel 是账号权限，maxBrLevel、sq、hr 只用于找有对应音源的样本。
          const levels = new Set(Array.isArray(rights.plLevels) ? rights.plLevels : []);
          if (track.sq) levels.add('lossless');
          if (track.hr) levels.add('hires');
          if (rights.maxBrLevel) levels.add(rights.maxBrLevel);
          for (const level of levels) {
            if (!candidates.has(level)) candidates.set(level, track.id);
          }
          if (rights.plLevel) candidates.set(rights.plLevel, track.id);
        }
      }
      await checkQualities(candidates);
      result = ids.map(key => songs.get(key)).filter(Boolean);
    }
    lists.set(id, result);
    return result;
  }
  async function search(keywords) {
    if (!keywords.trim()) return [];
    const data = await call('cloudsearch', { keywords, type: 1, limit: 50 });
    return (data.result?.songs || []).map(s => normalize(s));
  }
  async function getStream(id, level) {
    const data = await call('song_url_v1', { id, level, https: true, crypto: 'weapi' });
    return data.data?.[0];
  }
  async function checkQualities(candidates) {
    const version = generation;
    // 每个会员档位只验证一次。只请求地址，不下载歌曲，也不改变播放状态。
    await Promise.all(qualityOptions.map(async ({ id }) => {
      if (!candidates.has(id) || available.has(id) || checked.has(id)) return;
      checked.add(id);
      try {
        const track = await getStream(candidates.get(id), id);
        if (version !== generation || !track?.url || track.freeTrialInfo) return;
        const actual = actualQuality(track);
        if (actual) available.add(actual);
      } catch {
        if (version === generation) checked.delete(id);
      }
    }));
    if (version !== generation) throw Error('账号已切换，请重试');
  }
  async function audio(song, quality = defaultQuality) {
    if (!qualityOptions.some(q => q.id === quality)) throw Error('没有这个音质');
    let track = await getStream(song.id, quality);
    if (quality !== defaultQuality && (!track?.url || track.freeTrialInfo)) {
      track = await getStream(song.id, defaultQuality);
    }
    if (!track) throw Error('未取得播放地址，请稍后重试');
    if (track.freeTrialInfo || !track.url) {
      song.playable = false;
      song.reason = track.freeTrialInfo ? '只提供试听' : '当前账号暂无播放权限';
      throw Error('《' + song.title + '》' + song.reason);
    }
    const actual = actualQuality(track);
    if (actual) available.add(actual);
    return { url: track.url, quality: actual };
  }
  async function scrobble(song, sourceId, seconds) {
    if (!account || songs.get(song.id) !== song) throw Error('账号已切换');
    if (!Number.isSafeInteger(seconds) || seconds < 1) throw Error('播放时长无效');
    // 只有歌曲确实来自该歌单时才填写歌单编号。搜索和心动推荐可能来自歌单外。
    const id = sourceId === 'liked' && song.liked ? savedLists?.[0]?.id : sourceId;
    const sourceid = /^\d+$/.test(id) && lists.get(id)?.includes(song) ? id : '0';
    const result = await call('scrobble', { id: song.id, sourceid, time: seconds });
    // 外层成功不代表最近播放和听歌统计两个请求都成功。
    if (result.details?.startplay?.code !== 200 || result.details?.play?.code !== 200) {
      throw Error('本次听歌记录未能完整同步');
    }
  }
  async function lyrics(id) {
    if (lyricsCache.has(id)) return lyricsCache.get(id);
    const data = await call('lyric_new', { id });
    const lines = timedLyrics(data);
    lyricsCache.set(id, lines);
    return lines;
  }
  async function setLiked(id, value) {
    const track = songs.get(id);
    if (!track || typeof value !== 'boolean') throw Error('请选择歌曲');
    await call('like', { id, like: String(value) });
    track.liked = value;
    if (value) liked.add(id);
    else liked.delete(id);
    if (savedLists?.length) lists.delete(savedLists[0].id);
    return { liked: value };
  }
  return {
    songs, covers, status, loginStart, loginPoll, logout, playlists, playlistSongs, recommendedPlaylists, heartbeat,
    search, audio, lyrics, setLiked, scrobble,
    defaultQuality,
    get qualities() { return qualityOptions.filter(q => available.has(q.id)); }
  };
}

module.exports = { createSource };
