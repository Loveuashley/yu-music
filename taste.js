/* 不想听的歌：less 少放一点，block 不再自动播放。存在 data/taste.json，不影响网易云的红心。 */
const fs = require('node:fs');
const path = require('node:path');

function createTaste(dir) {
  const file = path.join(dir, 'taste.json');
  let all = {};
  try { all = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  return {
    level: id => all[id]?.level || null,
    levels: () => Object.fromEntries(Object.entries(all).map(([id, x]) => [id, x.level])),
    list: () => Object.values(all).sort((a, b) => b.at - a.at).map(x => x.song),
    set(song, level) {
      if (![null, 'less', 'block'].includes(level)) throw Error('没有这个选项');
      if (level) all[song.id] = { level, at: Date.now(), song: { id: song.id, title: song.title, artist: song.artist, duration: song.duration, cover: song.cover } };
      else if (all[song.id]) delete all[song.id]; else return;
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify(all)); fs.renameSync(file + '.tmp', file);
    }
  };
}
module.exports = { createTaste };
