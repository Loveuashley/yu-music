/* 听歌记录。一行一段，存在 data/plays.jsonl，只在这台电脑上。
   同一次播放暂停几次会有几段，用 p 合并；听满 30 秒或一半才算一遍。 */
const fs = require('node:fs');
const path = require('node:path');

const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function createHistory(dir, now = () => new Date()) {
  const file = path.join(dir, 'plays.jsonl');
  let cur = null, last = 0, since = 0;
  function flush() {
    if (!cur || since < 1) return;
    const row = { p: cur.p, at: now().toISOString(), sec: Math.round(since), song: cur.song };
    since = 0;
    try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(file, JSON.stringify(row) + '\n'); }
    catch (error) { console.error('听歌记录没有写进去：' + error.code); }
  }
  return {
    flush,
    start(s) {
      flush();
      cur = { p: now().getTime().toString(36), song: { id: s.id, title: s.title, artist: s.artist, duration: s.duration, cover: s.cover } };
      last = since = 0;
    },
    at(position) { last = position; },
    progress(position) {
      const step = position - last;
      last = position;
      if (step > 0 && step < 12) since += step;   // 跳进度不算听
      if (since >= 60) flush();
    },
    stats(count) {
      flush();
      const n = Math.min(90, Math.max(1, Math.floor(count))), days = [], hours = Array(24).fill(0), plays = new Map();
      for (let i = n - 1; i >= 0; i--) { const d = now(); d.setDate(d.getDate() - i); days.push({ date: day(d), minutes: 0 }); }
      const byDate = new Map(days.map(d => [d.date, d]));
      let lines = [];
      try { lines = fs.readFileSync(file, 'utf8').split('\n'); } catch {}
      for (const line of lines) {
        let r; try { r = JSON.parse(line); } catch { continue; }
        const at = new Date(r.at), d = byDate.get(day(at));
        if (!d) continue;
        d.minutes += r.sec / 60; hours[at.getHours()] += r.sec / 60;
        const p = plays.get(r.p) || { song: r.song, sec: 0 };
        p.sec += r.sec; plays.set(r.p, p);
      }
      const top = new Map();
      for (const { song, sec } of plays.values()) {
        if (sec < Math.min(30, song.duration / 2)) continue;
        const t = top.get(song.id) || { song, plays: 0 };
        t.plays++; top.set(song.id, t);
      }
      days.forEach(d => { d.minutes = Math.round(d.minutes); });
      return { days, hours: hours.map(Math.round), top: [...top.values()].sort((a, b) => b.plays - a.plays).slice(0, 5) };
    }
  };
}
module.exports = { createHistory };
