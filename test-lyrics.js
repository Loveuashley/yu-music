const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { createSource } = require('./sources/netease');
const context = { window: {} };
vm.runInNewContext(readFileSync(require.resolve('./float'), 'utf8'), context);
const { endTime } = context.window.FloatLyrics;

function lyrics(lrc, yrc = '', tr = '') {
  return createSource(async () => ({ body: {
    lrc: { lyric: lrc }, yrc: { lyric: yrc }, tlyric: { lyric: tr }
  } })).lyrics('test');
}

test('空时间戳结束上一句，不改变注音下标或翻译', async () => {
  const lines = await lyrics('[00:03]一\n[00:06]\n[00:20]二', '', '[00:20]two');
  assert.equal(lines.length, 2);
  assert.equal(lines[1].tr, 'two');
  assert.equal(endTime(lines[0], lines[1]), 6);
});
test('有逐字时长时尊重长音，忽略错配的句子', async () => {
  const lines = await lyrics('[00:02]啊\n[00:24]再见', '[2000,14500](2000,14500,0)啊\n[24000,500](24000,500,0)错');
  assert.equal(endTime(lines[0], lines[1]), 16.5);
  assert.equal(lines[1].end, undefined);
  assert.equal(endTime(lines[1], null, 26), 26);
});
test('录屏时间轴，长间奏和尾奏不滞留旧词，正常短句保持到下一句', async () => {
  const lines = await lyrics('[01:28.56]一二三四五六七八九十甲乙丙\n[01:48.63]下一句\n[01:50.43]尾句');
  const end = endTime(lines[0], lines[1]);
  assert.ok(end > 90 && end < 98);
  assert.equal(endTime(lines[1], lines[2]), lines[2].t);
  assert.ok(endTime(lines[2], null, 150) < 123);
  assert.equal(endTime(null, lines[0]), 0);
});
test('播放进度服从媒体时钟，缓冲不前跑，跳转期间用目标位置', () => {
  const audio = { currentTime: 6, readyState: 2, paused: false };
  const testContext = { Audio: function () { return audio } };
  vm.runInNewContext(readFileSync(require.resolve('./api'), 'utf8') +
    '\nthis.applyState = attachAudio("test"); this.pos = httpApi.playbackPosition;', testContext);
  const state = { song: {}, revision: 1, playing: true, output: true, position: 12, volume: 50 };
  testContext.applyState(state);
  audio.currentTime = 12.25;
  assert.equal(testContext.pos(state), 12.25);
  audio.seeking = true;
  assert.equal(testContext.pos(state), 12);
  assert.equal(testContext.pos({ ...state, revision: 2 }), null);
});
