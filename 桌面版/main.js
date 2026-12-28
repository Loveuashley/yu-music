/* 桌面外壳：一个主窗口，一个透明置顶的歌词窗。 */
const { app, BrowserWindow, ipcMain, screen, shell, safeStorage, dialog } = require('electron');
const fs = require('node:fs');
const path = require('path');
const { createSetup, ID } = require('./setup');
const URL0 = 'http://127.0.0.1:8765';
let main, lyric, locked = false, setup;
let quiet = process.argv.includes('--startup');   // 开机自启时最小化打开，不抢屏幕
const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false };

async function backend() {
  const file = path.join(app.getPath('userData'), 'netease.session');
  const storage = {
    load() {
      if (!safeStorage.isEncryptionAvailable() || !fs.existsSync(file)) return '';
      try { return safeStorage.decryptString(fs.readFileSync(file)); }
      catch { return ''; }
    },
    save(value) {
      if (!safeStorage.isEncryptionAvailable()) return;
      fs.writeFileSync(file + '.tmp', safeStorage.encryptString(value));
      fs.renameSync(file + '.tmp', file);
    },
    clear() { fs.rmSync(file, { force: true }); }
  };
  const server = require('../server').createServer({ storage });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(8765, '127.0.0.1', resolve);
  });
  // 正常退出时给末曲一次提交机会。网络异常时不让退出一直卡住。
  let closing = false;
  function beforeQuit(event) {
    event.preventDefault();
    if (closing) return;
    closing = true;
    const timeout = new Promise(resolve => setTimeout(resolve, 4000));
    Promise.race([server.finishListening(), timeout]).finally(() => {
      app.removeListener('before-quit', beforeQuit);
      server.close();
      app.quit();
    });
  }
  app.on('before-quit', beforeQuit);
}
function guard(w) {
  w.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (new URL(url).origin !== URL0) e.preventDefault(); });
}
function notifyLyric() {
  if (main && !main.isDestroyed() && !main.webContents.isDestroyed())
    main.webContents.send('lyric:state', { open: !!lyric, locked });
}
function fitLyric(bounds, area = screen.getDisplayMatching(bounds).workArea) {
  const width = Math.min(bounds.width, area.width), height = Math.min(bounds.height, area.height);
  const x = Math.max(area.x, Math.min(area.x + area.width - width, Math.round(bounds.x)));
  const y = Math.max(area.y, Math.min(area.y + area.height - height, Math.round(bounds.y)));
  return { x, y, width, height };
}
function keepVisible() {
  if (!lyric) return;
  const b = lyric.getBounds(), fit = fitLyric(b);
  if (Object.keys(fit).some(k => fit[k] !== b[k])) lyric.setBounds(fit);
}
function openLyric() {
  const a = screen.getPrimaryDisplay().workArea;
  const win = lyric = new BrowserWindow({ width: 420, height: 236, x: a.x + a.width - 460, y: a.y + a.height - 276, show: false, frame: false, transparent: true, resizable: false, maximizable: false, skipTaskbar: true, hasShadow: false, alwaysOnTop: true, webPreferences: web });
  win.setAlwaysOnTop(true, 'screen-saver');
  guard(win);
  // Windows 的透明像素和系统拖动区不保证派发鼠标事件，按窗口范围判断工具栏显隐。
  let hover, timer;
  function checkHover() {
    if (win !== lyric || win.isDestroyed()) return;
    const p = screen.getCursorScreenPoint(), b = win.getBounds();
    const inside = !locked && p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
    if (inside !== hover) win.webContents.send('lyric:hover', hover = inside);
  }
  win.webContents.on('did-finish-load', () => {
    hover = undefined;
    checkHover();
    timer ??= setInterval(checkHover, 80);
    notifyLyric();
    win.showInactive();
  });
  win.on('moved', keepVisible);
  screen.on('display-removed', keepVisible);
  screen.on('display-metrics-changed', keepVisible);
  win.on('closed', () => {
    clearInterval(timer);
    screen.removeListener('display-removed', keepVisible);
    screen.removeListener('display-metrics-changed', keepVisible);
    if (lyric === win) { lyric = null; locked = false; notifyLyric(); }
  });
  win.loadURL(URL0 + '/float.html').catch(() => { if (!win.isDestroyed()) win.close(); });
}
const fromLyric = f => (e, ...a) => { if (lyric && e.sender === lyric.webContents) f(...a.map(Number)); };
ipcMain.handle('lyric:toggle', e => {
  if (e.sender !== main?.webContents) return false;
  if (lyric && locked) {
    locked = false;
    lyric.setIgnoreMouseEvents(false);
    notifyLyric();
    return true;
  }
  if (lyric) { lyric.close(); return false; }
  openLyric(); return true;
});
ipcMain.on('lyric:frame', (e, frame) => {
  if (lyric && !lyric.isDestroyed() && main && !main.isDestroyed() && e.sender === main.webContents)
    lyric.webContents.send('lyric:frame', frame);
});
ipcMain.on('lyric:close', fromLyric(() => lyric.close()));
ipcMain.on('lyric:settings', fromLyric(() => {
  if (!main || main.isDestroyed()) return;
  if (main.isMinimized()) main.restore();
  main.show();
  main.focus();
  main.webContents.send('lyric:settings');
}));
// 不进入 Windows 标题栏拖动流程，避免贴到屏幕上沿触发最大化。
ipcMain.on('lyric:move', fromLyric((x, y) => {
  if (locked || !Number.isFinite(x) || !Number.isFinite(y)) return;
  const b = lyric.getBounds();
  const pos = fitLyric({ ...b, x: Math.round(x), y: Math.round(y) });
  if (pos.x !== b.x || pos.y !== b.y) lyric.setPosition(pos.x, pos.y);
}));
ipcMain.on('lyric:lock', fromLyric(() => {
  locked = true;
  lyric.setIgnoreMouseEvents(true);
  notifyLyric();
}));
ipcMain.on('lyric:size', fromLyric((width, height, grip, line) => {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || width > 2000 || height < 1 || height > 1000) return;
  const b = lyric.getBounds(), a = screen.getDisplayMatching(b).workArea;
  const x = !lyric.isVisible() && line ? a.x + (a.width - width) / 2 : b.x + (b.width - width) / 2;
  lyric.setBounds(fitLyric({ width, height, x: grip ? b.x : x, y: grip ? b.y : b.y + b.height - height }, a));
}));
const only = app.requestSingleInstanceLock();
if (!only) app.quit();
app.setAppUserModelId(ID);
ipcMain.handle('app:startup', (e, on) => main && e.sender === main.webContents ? setup.startup(on) : false);
app.on('second-instance', (_event, argv) => {
  if (argv.includes('--startup')) return;
  quiet = false;
  if (main?.isMinimized()) main.restore();
  if (main && !main.isVisible()) main.show();
  main?.focus();
});
app.whenReady().then(async () => {
  if (!only) return;
  setup = createSetup({ app, shell, fs, dir: __dirname, exe: process.execPath });
  try { await backend(); }
  catch (error) {
    dialog.showErrorBox('屿', error.code === 'EADDRINUSE' ? '8765 端口已被占用，请先关闭其他播放器服务。' : '启动失败，请检查项目依赖。');
    return app.quit();
  }
  main = new BrowserWindow({ width: 1280, height: 820, minWidth: 380, minHeight: 640, autoHideMenuBar: true, backgroundColor: '#cdebf8', title: '屿', icon: path.join(__dirname, 'yu.ico'), webPreferences: web, show: false });
  if (quiet) main.minimize(); else main.show();
  guard(main);
  main.webContents.on('did-finish-load', notifyLyric);
  main.webContents.on('did-start-loading', () => lyric?.webContents.send('lyric:frame', null));
  main.on('closed', () => { main = null; app.quit(); });
  try { setup.first(); } catch (error) { console.error('快捷方式或开机自启没有登记上：' + error.message); }
  try { await main.loadURL(URL0); }
  catch {
    if (main) {
      dialog.showErrorBox('屿', '播放器页面加载失败，请重新打开。');
      app.quit();
    }
  }
});
app.on('window-all-closed', () => app.quit());
