// 只用模拟数据，运行时不登录、不发网易云请求、不播放声音。
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createPlayer } = require('./player');
const { createSource } = require('./sources/netease');

function fixture() {
  const tracks = Array.from({ length: 100 }, (_, i) => ({
    id: String(i), title: String(i), liked: i < 30, playable: i !== 31, duration: 180
  }));
  let batch = 0;
  const source = {
    songs: new Map(tracks.map(s => [s.id, s])),
    audio: async () => ({ url: 'test' }),
    heartbeat: async () => {
      const start = 30 + 24 * batch++;
      return [tracks[start], ...tracks.slice(start, start + 24)];
    }
  };
  const taste = { level: id => id === '30' ? 'block' : null, levels: () => ({}), set() {} };
  const player = createPlayer(source, () => {}, null, taste);
  player.init(tracks.slice(0, 30));
  return { player, source, tracks };
}

test('心动切换不打断当前歌曲，队列排除重复、屏蔽、不可播的歌，尾部自动补歌', async () => {
  const { player } = fixture();
  await player.control('toggle');
  await player.control('seek', { position: 42 });
  const before = player.snapshot();
  await player.control('mode', { mode: 'heart' });
  const s = player.snapshot();
  assert.equal(s.song, before.song);
  assert.equal(s.revision, before.revision);
  assert.equal(s.position, 42);
  assert.ok(s.playing);
  assert.equal(s.queue.filter(x => x.song.liked).length, 8);
  assert.equal(new Set(s.queue.map(x => x.song.id)).size, 24);
  assert.ok(s.queue.every(x => !['0', '30', '31'].includes(x.song.id)));
  await player.report({ event: 'ended', revision: s.revision, seekId: s.seekId });
  assert.equal(player.snapshot().song, s.queue[0].song);
  await player.control('play', { queueIndex: 20 });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(player.snapshot().queue.length, 24);
  assert.ok(player.snapshot().queue.some(x => Number(x.song.id) >= 54));
});

test('可以换一批，切回顺序播放后迟到的推荐不会覆盖原歌单', async () => {
  const { player, source } = fixture();
  await player.control('mode', { mode: 'heart' });
  const old = new Set(player.snapshot().queue.map(x => x.song.id));
  await player.control('mode', { mode: 'heart' });
  assert.ok(player.snapshot().queue.every(x => !old.has(x.song.id)));
  let finish;
  source.heartbeat = () => new Promise(resolve => { finish = resolve; });
  const pending = player.control('mode', { mode: 'heart' });
  await player.control('mode', { mode: 'order' });
  finish([]);
  await pending;
  assert.equal(player.snapshot().mode, 'order');
  assert.equal(player.snapshot().queue[0].song.id, '1');
  assert.equal(player.snapshot().heartLoading, false);
});

test('推荐失败保留原队列，播放推荐歌单从列表里的歌曲开始', async () => {
  const { player, source } = fixture();
  const old = player.snapshot().queue;
  source.heartbeat = async () => { throw Error('网络中断'); };
  await assert.rejects(player.control('mode', { mode: 'heart' }), /网络中断/);
  assert.deepEqual(player.snapshot().queue, old);
  assert.equal(player.snapshot().heartLoading, false);
  await player.control('mix', { anchors: ['2'] });
  await player.control('play', { songIds: ['50', '51'], source: { id: '10', name: '推荐' } });
  assert.equal(player.snapshot().song.id, '50');
});

test('每日歌单可打开和缓存，心动缺歌时可回退到相似歌曲', async () => {
  const row = { id: 555, name: '推荐' };
  const song = { id: 66, name: '示例', dt: 300000 };
  const responses = {
    login_status: { profile: { userId: 1 } },
    user_playlist: { playlist: [{ id: 12, specialType: 5, userId: 1 }] },
    recommend_resource: { recommend: [row, row] },
    playlist_detail: { playlist: { trackIds: [song] } },
    song_detail: { songs: [song] },
    playmode_intelligence_list: { data: [] },
    simi_song: { songs: [{ ...song, id: 67 }] }
  };
  const calls = [];
  const source = createSource(async method => {
    calls.push(method);
    return { body: responses[method] };
  }, { load: () => 'test' });
  await source.status();
  const lists = await source.recommendedPlaylists();
  assert.equal(lists.length, 1);
  await source.recommendedPlaylists();
  assert.equal(calls.filter(x => x === 'recommend_resource').length, 1);
  const tracks = await source.playlistSongs(lists[0].id);
  assert.equal(tracks[0].id, '66');
  assert.equal((await source.heartbeat(tracks[0]))[0].id, '67');
  await assert.rejects(source.playlistSongs('999'), /找不到/);
});
