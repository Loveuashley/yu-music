// 使用模拟音源和时钟，不向任何真实账号提交记录。
const test = require('node:test');
const assert = require('node:assert/strict');
const { createPlayer } = require('./player');
const { createSource } = require('./sources/netease');

async function setup() {
  const tracks = ['1', '2'].map(id => ({ id, duration: 60, playable: true }));
  let now = 0;
  const sent = [];
  const source = {
    songs: new Map(tracks.map(s => [s.id, s])),
    qualities: [{ id: 'standard' }, { id: 'hires' }],
    async audio() { return { url: 'test' }; },
    async scrobble(song, list, seconds) { sent.push([song.id, list, seconds]); }
  };
  const p = createPlayer(source, () => {}, null, undefined, () => now);
  p.init(tracks);
  await p.control('mode', { mode: 'order' });
  await p.control('play', { songIds: ['1','2'], source: { id:'42' } });
  const step = async (delta, event = 'progress') => {
    now += delta * 1000;
    const { revision, seekId, position } = p.snapshot();
    await p.report({ revision, seekId, event, position: position + delta });
  };
  return { p, source, sent, step, wait: s => { now += s * 1000; } };
}

test('暂停、拖动、换音质保持一次收听，结束和退出不重复提交', async () => {
  const { p, step, wait, sent } = await setup();
  await step(6);
  p.pause();
  wait(120);
  await p.control('toggle');
  await p.control('seek', { position: 51 });
  await step(3);
  await p.control('quality', { quality: 'hires', position: 54 });
  assert.equal(sent.length, 0);
  const { revision, seekId } = p.snapshot();
  await step(6, 'ended');
  await p.report({ revision, seekId, event: 'ended', position: 60 });
  await p.finish();
  assert.deepEqual(sent, [['1','42',15]]);
});

test('单曲循环逐遍提交，主动切歌和关窗分别结算', async () => {
  const { p, step, sent } = await setup();
  await p.control('mode', { mode: 'one' });
  for (let i=0; i<5; i++) await step(10);
  await step(10, 'ended');
  await step(7);
  await p.control('next');
  await step(4);
  p.pause();
  await p.finish();
  await p.finish();
  assert.deepEqual(sent, [['1','42',60],['1','42',7],['2','42',4]]);
});

test('跳进度、未播放或过期的进度不产生虚假记录', async () => {
  const { p, sent } = await setup();
  const { revision, seekId } = p.snapshot();
  await p.control('seek', { position: 59 });
  await p.report({ revision, seekId, event: 'progress', position: 10 });
  await p.finish();
  assert.deepEqual(sent, []);
});

test('同步失败不中断下一首，不重发', async () => {
  const { p, source, step } = await setup();
  let calls = 0;
  source.scrobble = async () => { calls++; throw Error('断网'); };
  await step(5);
  await p.control('next');
  assert.equal(p.snapshot().song.id,'2');
  assert.ok(p.snapshot().playing);
  await p.finish();
  assert.equal(p.snapshot().sync.status, 'failed');
  assert.equal(calls,1);
});

test('网易云同时确认最近播放和统计，退出后不能交给其他账号', async () => {
  let submitted, partial = false;
  const src = createSource(async (method, args) => {
    if (method === 'scrobble') {
      submitted = [args.id, args.sourceid, args.time];
      return {body:{code:200,details:{startplay:{code:200}, play:{code:partial?500:200}}}};
    }
    return { body: ({
      login_status:{profile:{userId:7}},
      user_playlist:{playlist:[{id:42,userId:7,specialType:5}]},
      playlist_detail:{playlist:{trackIds:[{id:1}]}},
      song_detail:{songs:[{id:1,name:'测试',dt:60000}]}
    })[method] };
  }, {load:()=> 'mock', clear() {}});
  await src.status();
  const [track] = await src.playlistSongs('42');
  await src.scrobble(track,'liked',15);
  assert.deepEqual(submitted,['1','42',15]);
  partial = true;
  await assert.rejects(src.scrobble(track,'42',8),/完整同步/);
  src.logout();
  await assert.rejects(src.scrobble(track,'42',5),/账号/);
});
