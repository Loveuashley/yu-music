const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  startup: on => r.invoke('app:startup', on),
  toggle: () => r.invoke('lyric:toggle'),
  close: () => r.send('lyric:close'), lock: () => r.send('lyric:lock'),
  move: (x, y) => r.send('lyric:move', x, y),
  size: (w, h, grip, line) => r.send('lyric:size', w, h, grip, line),
  settings: () => r.send('lyric:settings'),
  onSettings: fn => { r.on('lyric:settings', () => fn()); },
  sendLyrics: frame => r.send('lyric:frame', frame),
  onLyrics: fn => { r.on('lyric:frame', (_, frame) => fn(frame)); },
  onLyricState: fn => { r.on('lyric:state', (_, state) => fn(state)); },
  onLyricHover: fn => { r.on('lyric:hover', (_, hover) => fn(hover)); }
});
