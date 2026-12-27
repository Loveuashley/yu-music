const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { createSource } = require('./sources/netease');
const { createPlayer } = require('./player');
const { createRequests } = require('./sources/requests');
const { createKana } = require('./kana');
const { createHistory } = require('./history');
const { createTaste } = require('./taste');

const address = '127.0.0.1:8765';
const assets = new Set(['index.html', 'queue.js', 'mock.js', 'api.js', 'app.js', 'scenes.js', 'icons.js', 'float.html', 'float.js']);

function json(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  let body = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 512 * 1024) throw Error('请求过大');
  }
  try {
    const input = JSON.parse(body);
    if (input && typeof input === 'object' && !Array.isArray(input)) return input;
  } catch {}
  throw Error('请求格式不正确');
}

async function streamMedia(req, res, url, audio) {
  const cancel = new AbortController();
  res.on('close', () => cancel.abort());
  const headers = {};
  if (audio && /^bytes=\d*-\d*$/.test(req.headers.range)) headers.Range = req.headers.range;
  try {
    for (let step = 0; step < 4; step++) {
      const dest = new URL(url);
      if (!['http:', 'https:'].includes(dest.protocol) || dest.port || dest.username || dest.password ||
          !/\.(music\.126\.net|music\.163\.com|music\.127\.net|music\.126\.com)$/.test(dest.hostname)) break;
      dest.protocol = 'https:';
      if (!audio) dest.searchParams.set('param', '500y500');   // 只取显示需要的大小，歌单滚动更快
      const response = await fetch(dest, { headers, redirect: 'manual', signal: cancel.signal });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        url = new URL(response.headers.get('location'), dest);
        continue;
      }
      const type = response.headers.get('content-type') || '';
      if (!response.ok || !(audio ? /^(audio\/|application\/octet-stream)/i : /^image\/(jpe?g|webp|png|gif|avif)(?:;|$)/i).test(type)) {
        await response.body?.cancel();
        break;
      }
      for (const name of ['content-length', 'content-range', 'accept-ranges', 'content-type']) {
        if (response.headers.has(name)) res.setHeader(name, response.headers.get(name));
      }
      if (!audio) {
        // 网易云的图片写的是 image/jpg，统一成浏览器的标准写法
        res.setHeader('content-type', type.replace(/^image\/jpg/i, 'image/jpeg'));
        res.setHeader('Cache-Control', 'private, max-age=86400');
      }
      res.writeHead(response.status);
      await pipeline(Readable.fromWeb(response.body), res);
      return;
    }
  } catch {
    if (res.headersSent || res.destroyed) return res.destroy();
  }
  if (audio) return json(res, 502, { message: '音频暂时无法加载' });
  json(res, 404, { message: '没有封面' });   // 前端会配一张插画
}

function createServer({ requests = createRequests(), storage, dataDir = path.join(__dirname, 'data') } = {}) {
  const kana = createKana(dataDir), history = createHistory(dataDir), taste = createTaste(dataDir);
  const source = createSource(requests.request, storage);
  const clients = new Map();
  let player = createPlayer(source, emit, history, taste);
  let owner;
  function emit() {
    const view = player.snapshot();
    for (const [res, id] of clients) {
      res.write('data: ' + JSON.stringify({ ...view, output: !!id && id === owner }) + '\n\n');
    }
  }
  function subscribe(req, res, id) {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    clients.set(res, id);
    if (!owner && id) owner = id;
    emit();
    res.on('close', () => {
      clients.delete(res);
      if (owner && id === owner && ![...clients.values()].includes(owner)) {
        owner = [...clients.values()].find(Boolean);
        player.pause();
      }
    });
  }
  async function route(req, res) {
    const origin = 'http://' + address;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    if (req.headers.host !== address || (req.headers.origin && req.headers.origin !== origin) ||
        req.headers['sec-fetch-site'] === 'cross-site') return json(res, 403, { message: '请从本机播放器访问' });
    const post = req.method === 'POST';
    if (post && (req.headers.origin !== origin || !/^application\/json(?:;|$)/i.test(req.headers['content-type'] || ''))) {
      return json(res, 403, { message: '请从播放器页面操作' });
    }
    if (!post && req.method !== 'GET') return json(res, 405, { message: '请求方式有误' });
    const url = new URL(req.url, origin);
    const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    if (!post && assets.has(file)) {
      res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8');
      return res.end(await fs.promises.readFile(path.join(__dirname, file)));
    }
    const [prefix, resource, id, action, extra] = file.split('/');
    if (prefix !== 'api' || extra !== undefined) return json(res, 404, { message: '没有这个地址' });
    const ok = data => json(res, 200, data ?? { ok: true });
    const body = post ? await readBody(req) : {};
    if (!post && resource === 'events') return subscribe(req, res, url.searchParams.get('output'));
    if (!post && resource === 'status') return ok(await source.status());
    if (post && resource === 'logout') {
      // 在清空账号前启动最后一次同步，不把旧记录交给下一位用户。
      player.finish();
      source.logout();
      player = createPlayer(source, emit, history, taste);
      emit();
      return ok();
    }
    if (resource === 'login' && id === 'qr') {
      if (post && !action) return ok(await source.loginStart());
      if (!post && action) return ok(await source.loginPoll(action));
    }
    if (!(await source.status()).loggedIn) return json(res, 401, { message: '请先扫码登录网易云' });
    if (!post) {
      if (resource === 'playlists' && !id) return ok(await source.playlists());
      if (resource === 'recommendations' && !id) return ok(await source.recommendedPlaylists());
      if (resource === 'playlists' && action === 'songs') {
        const songs = await source.playlistSongs(id);
        player.init(songs);
        return ok(songs);
      }
      if (resource === 'search') return ok(await source.search(url.searchParams.get('q') || ''));
      if (resource === 'songs' && action === 'lyrics' && source.songs.has(id)) return ok(await kana.annotate(id, await source.lyrics(id)));
      if (resource === 'taste') return ok(taste.list().map(s => source.songs.get(s.id) || { ...s, liked: false, playable: true }));
      if (resource === 'stats') return ok(history.stats(Number(url.searchParams.get('days')) || 7));
      if (resource === 'covers') return streamMedia(req, res, source.covers.get(id), false);
      if (resource === 'audio') return streamMedia(req, res, player.stream(Number(id)), true);
    } else if (resource === 'player') {
      if (id === 'report') {
        if (!owner || owner !== body.output) return json(res, 409, { message: '播放窗口已切换' });
        await player.report(body);
      } else await player.control(id, body);
      return ok();
    } else if (resource === 'songs' && action === 'taste') {
      await player.setTaste(id, body.level ?? null);
      return ok();
    } else if (resource === 'songs' && action === 'kana') {
      if (!source.songs.has(id)) throw Error('没有找到这首歌');
      kana.save(id, await kana.annotate(id, await source.lyrics(id)), body);
      return ok();
    } else if (resource === 'songs' && action === 'like') {
      const result = await source.setLiked(id, body.liked);
      emit();
      return ok(result);
    }
    return json(res, 404, { message: '没有这个地址' });
  }
  const server = http.createServer((req, res) => {
    route(req, res).catch(error => {
      if (res.headersSent) return res.destroy();
      const message = /^[\u4e00-\u9fff《]/.test(error.message) ? error.message : '播放器请求失败，请稍后重试';
      json(res, 400, { message });
    });
  });
  server.finishListening = () => player.finish();
  server.on('close', () => { history.flush(); requests.close?.(); });
  return server;
}

if (require.main === module) {
  createServer().listen(8765, '127.0.0.1', () => console.log('打开 http://' + address));
}
module.exports = { createServer };
