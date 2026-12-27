/* 桌面快捷方式和开机自启。第一次打开时各登记一次；之后删掉快捷方式或关掉自启，不会再自己加回来。只在 Windows 上生效。 */
const path = require('node:path');
const NAME = '屿', ID = 'yu.player';

function createSetup({ app, shell, fs, dir, exe, platform = process.platform }) {
  const win = platform === 'win32', file = path.join(app.getPath('userData'), 'setup.json');
  // Electron 自己转义每个参数。快捷方式的 args 则是整条参数字符串。
  const args = [dir, '--startup'];
  let done = {};
  try { done = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  const mark = k => { done[k] = 1; try { fs.writeFileSync(file, JSON.stringify(done)); } catch {} };
  function loginItem() {
    // openAtLogin 按 AppUserModelId 查询，和这里使用的自定义启动项名称不同。
    const { launchItems } = app.getLoginItemSettings({ path: `"${exe}"` });
    return launchItems.find(item => item.scope === 'user' && item.name === NAME);
  }
  function startup(on) {
    if (!win) return false;
    if (typeof on === 'boolean') {
      app.setLoginItemSettings({ openAtLogin: on, name: NAME, path: exe, args });
    }
    const item = loginItem();
    const enabled = !!item?.enabled && item.args[0] === dir;
    if (typeof on === 'boolean') {
      if (enabled !== on || (!on && item)) throw Error('Windows 未保存开机启动设置');
      if (!done.startup) mark('startup');
    }
    return enabled;
  }
  function first() {
    if (!win) return;
    const item = loginItem();
    if (item?.args[0] === `"${dir}"`) {
      // 老版本把引号写进了目录参数。迁移时保留用户在 Windows 中的禁用状态。
      app.setLoginItemSettings({ openAtLogin: true, enabled: item.enabled, name: NAME, path: exe, args });
    }
    if (!done.startup) {
      if (item) mark('startup');
      else startup(true);
    }
    if (!done.shortcut && shell.writeShortcutLink(path.join(app.getPath('desktop'), NAME + '.lnk'), 'create', {
      target: exe, args: `"${dir}"`, cwd: dir, description: '屿，自己的音乐播放器', icon: path.join(dir, 'yu.ico'), iconIndex: 0, appUserModelId: ID })) mark('shortcut');
  }
  return { first, startup };
}
module.exports = { createSetup, ID };
