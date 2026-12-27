const { contextBridge, ipcRenderer: r } = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  startup: on => r.invoke('app:startup', on),
  toggle: () => r.invoke('lyric:toggle'),
  close: () => r.send('lyric:close'), lock: () => r.send('lyric:lock'),
  size: (w, h) => r.send('lyric:size', w, h),
  sendLyrics: frame => r.send('lyric:frame', frame),
  onLyrics: fn => { r.on('lyric:frame', (_, frame) => fn(frame)); },
  onLyricState: fn => { r.on('lyric:state', (_, state) => fn(state)); },
  onLyricHover: fn => { r.on('lyric:hover', (_, hover) => fn(hover)); }
});
