/* 连接后端。页面由后端打开时走真接口，否则用 mock.js 的示例数据。 */
const httpApi = {
  mock: false,
  async call(method, path, body) {
    const r = await fetch('/api' + path, { method, credentials: 'same-origin', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(j.message || '后端没有响应，看看它是不是关掉了'), { status: r.status });
    return j;
  },
  get(p) { return this.call('GET', p); },
  post(p, b = {}) { return this.call('POST', p, b); },
  on(f) {
    const output = this.engine === 'netease' && document.getElementById('play') ? crypto.randomUUID() : '';
    const apply = output && attachAudio(output);
    const es = new EventSource('/api/events' + (output ? '?output=' + output : ''));
    es.onmessage = e => {
      const state = JSON.parse(e.data);
      if (apply) apply(state);
      if (state.song) f(state);
    };
    es.onerror = () => window.toast?.('和后端断开了，正在重连');
  }
};
async function connect() {
  const h = location.hostname;
  const local = /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
  if (!local) return mockApi;
  try {
    httpApi.status = await httpApi.get('/status');
    httpApi.engine = httpApi.status.engine;
    return httpApi;
  }
  catch (e) { if (e.status === 401) return { needPair: true }; throw e; }
}

// 主窗口负责解码，悬浮歌词窗只接收进度。多开时由服务端指定发声窗口。
function attachAudio(output) {
  const audio = new Audio();
  let current, lastReport = 0, starting = false;
  // 缓冲或暂停时媒体时钟自然停止。远程控制页继续使用服务端进度。
  httpApi.playbackPosition = state => {
    if (state !== current || !current.output || !current.revision) return null;
    return audio.seeking || !audio.readyState ? state.position : audio.currentTime;
  };
  function report(event) {
    if (!current?.output || !current.song) return;
    const { revision, seekId } = current;
    httpApi.post('/player/report', { output, revision, seekId, event, position: audio.currentTime })
      .catch(error => window.toast?.(error.message));
  }
  audio.onended = () => report('ended');
  audio.ontimeupdate = () => {
    if (!audio.paused && !audio.seeking && performance.now() - lastReport > 1000) {
      lastReport = performance.now();
      report('progress');
    }
  };
  audio.onplaying = () => report('progress');
  audio.onseeked = () => report('progress');
  audio.onerror = () => {
    if (!current?.playing || !audio.getAttribute('src')) return;
    window.toast?.('音频加载失败，请重新播放或换一首');
    report('error');
  };
  return state => {
    const old = current;
    current = state;
    if (!state.output || !state.song || !state.revision) {
      if (audio.hasAttribute('src')) {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      }
      return;
    }
    const change = !old?.output || state.revision !== old.revision;
    audio.volume = state.volume / 100;
    if (change) {
      audio.src = '/api/audio/' + state.revision;
      starting = false;
    }
    if (change || old.seekId !== state.seekId) audio.currentTime = state.position;
    if (!state.playing) {
      audio.pause();
      starting = false;
    } else if (audio.paused && !starting && !audio.ended) {
      starting = true;
      audio.play().catch(error => {
        if (state.revision !== current.revision || error.name === 'AbortError' || audio.error) return;
        window.toast?.('请在播放窗口点一下播放');
        report('paused');
      }).finally(() => { if (state.revision === current.revision) starting = false; });
    }
  };
}
