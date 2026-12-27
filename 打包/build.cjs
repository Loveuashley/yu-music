// 从锁文件对应的本机 npm 缓存离线打包。只取运行文件，不复制开发目录和用户数据。
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const tar = require(require.resolve('tar', { paths: [path.resolve(process.execPath, '../node_modules/npm')] }));
const root = path.resolve(__dirname, '..');
const dest = path.resolve(process.argv[2]);
const cache = path.join(process.env.LOCALAPPDATA, 'npm-cache', '_cacache', 'content-v2');
const app = path.join(dest, 'resources/app');
const electron = path.join(root, '桌面版/node_modules/electron/dist');
const port = 18765;
const files = [
  'index.html', 'float.html', 'api.js', 'icons.js', 'float.js', 'mock.js', 'scenes.js',
  'player.js', 'queue.js', 'history.js', 'kana.js', 'taste.js', 'sources/netease.js'
];
const write = (name, value) => {
  const target = path.resolve(dest, name);
  assert.ok(target.startsWith(dest + path.sep));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, value, { flag: 'wx' });
};
const copy = (src, out) => write(out, fs.readFileSync(path.join(root, src)));
function adapt(src, out, replacements) {
  let value = fs.readFileSync(path.join(root, src), 'utf8');
  for (const [from, to] of replacements) {
    assert.ok(value.includes(from), '请检查新版代码的打包适配 ' + src + ' ' + from);
    value = value.replaceAll(from, to);
  }
  write('resources/app/' + out, value);
}

function bundleDependencies() {
  const lock = require('../package-lock.json');
  for (const [location, info] of Object.entries(lock.packages)) {
    if (!location || info.dev) continue;
    assert.ok(location.startsWith('node_modules/'));
    const [algorithm, base64] = info.integrity.split('-');
    const hex = Buffer.from(base64, 'base64').toString('hex');
    const file = path.join(cache, algorithm, hex.slice(0, 2), hex.slice(2, 4), hex.slice(4));
    const digest = crypto.createHash(algorithm).update(fs.readFileSync(file)).digest('hex');
    assert.equal(digest, hex, location);
    const cwd = path.resolve(app, location);
    assert.ok(cwd.startsWith(app + path.sep));
    fs.mkdirSync(cwd, { recursive: true });
    tar.x({ sync: true, strip: 1, file, cwd, strict: true,
      filter: (name, entry) => ['File', 'OldFile'].includes(entry.type) &&
        !/(^|\/)(\.env.*|\.npmrc|[^/]+\.(key|crt|pem|log|pfx))$/i.test(name) });
    assert.ok(fs.existsSync(path.join(cwd, 'package.json')), location);
  }
}

assert.equal(process.arch, 'x64');
assert.ok(!fs.existsSync(dest), '请使用新的打包目录');
fs.mkdirSync(dest, { recursive: true });
for (const entry of fs.readdirSync(electron)) {
  if (entry === 'resources') continue;
  const target = entry === 'electron.exe' ? '屿音乐.exe' : entry;
  fs.cpSync(path.join(electron, entry), path.join(dest, target), { recursive: true });
}
for (const file of files) copy(file, 'resources/app/' + file);
for (const file of ['yu.ico', 'preload.js']) copy('桌面版/' + file, 'resources/app/desktop/' + file);
for (const file of ['kuromoji.js', 'LICENSE-2.0.txt', 'NOTICE.md']) copy('vendor/kuromoji/' + file, 'resources/app/vendor/kuromoji/' + file);
for (const file of fs.readdirSync(path.join(root, 'vendor/kuromoji/dict'))) {
  if (/^[a-z_]+\.dat\.gz$/.test(file)) copy('vendor/kuromoji/dict/' + file, 'resources/app/vendor/kuromoji/dict/' + file);
}
write('resources/app/package.json', JSON.stringify({
  name: 'yu-music-desktop', version: '1.1.1', main: 'desktop/main.js', private: true
}, null, 2));
// 独立的本机服务和 Electron 配置，避免与开发版共享账号、启动项或本地记录。
adapt('server.js', 'server.js', [['8765', String(port)]]);
// 新电脑首次加载依赖可能耗时，首个请求为启动留出时间。扫码仍只由用户确认。
adapt('sources/requests.js', 'sources/requests.js', [
  ['worker ??= start();', 'const cold = !worker;\n    worker ??= start();'],
  ['}, 25000);', '}, cold ? 90000 : 25000);']
]);
adapt('app.js', 'app.js', [
  ["$('logmsg').textContent = '打开手机上的网易云，扫这个码'; const q = await api.post('/login/qr'); if (run !== logRun) return;",
   "$('logmsg').textContent = '正在获取二维码，首次打开可能需要稍等…';\n" +
   "    let q;\n" +
   "    try { q = await api.post('/login/qr'); }\n" +
   "    catch {\n" +
   "      if (run !== logRun) return;\n" +
   "      $('logmsg').textContent = '暂时没连上网易云，正在重试…';\n" +
   "      q = await api.post('/login/qr');\n" +
   "    }\n" +
   "    if (run !== logRun) return;\n" +
   "    $('logmsg').textContent = '打开手机上的网易云，扫这个码';"]
]);
adapt('桌面版/main.js', 'desktop/main.js', [
  ['8765', String(port)],
  ['const server = require(\'../server\').createServer({ storage });',
   "const dataDir = path.join(app.getPath('userData'), 'data');\n" +
   "  const temp = path.join(app.getPath('userData'), 'temp');\n" +
   "  fs.mkdirSync(temp, { recursive: true });\n" +
   "  process.env.TEMP = process.env.TMP = temp;\n" +
   "  const server = require('../server').createServer({ storage, dataDir });"]
]);
adapt('桌面版/setup.js', 'desktop/setup.js', [
  ["NAME = '屿', ID = 'yu.player'", "NAME = '屿音乐', ID = 'yu.music.desktop'"],
  ["const args = [dir, '--startup'];", "const args = ['--startup'];"],
  ['!!item?.enabled && item.args[0] === dir', '!!item?.enabled'],
  ['target: exe, args: `"${dir}"`, cwd: dir', 'target: exe, args: "", cwd: path.dirname(exe)']
]);
copy('打包/使用说明.txt', '使用说明.txt');
bundleDependencies();
console.log('离线打包完成');
