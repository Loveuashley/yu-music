/* 桌面歌词。同一份代码用在三处：页面里的预览、浏览器置顶小窗、桌面软件的歌词窗。 */
window.FloatLyrics = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt() + ';');
  const I = window.ICONS;
  const SIZE = { line: [920, 128], card: [420, 236] };
  const css = `:host{all:initial}*{box-sizing:border-box;margin:0}
  div.f{position:relative;width:100%;height:100%;font-family:"Yu Gothic UI","Microsoft YaHei UI","PingFang SC","Noto Sans SC",system-ui,sans-serif;color:var(--d);overflow:hidden;cursor:grab;user-select:none;touch-action:none}
  div.f:active{cursor:grabbing}button{font:inherit;font-size:13px;color:inherit;background:none;border:0;min-width:32px;height:32px;padding:0 6px;border-radius:8px;cursor:pointer}button:focus-visible{outline:2px solid currentColor}
  svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;display:block;margin:auto}svg .f{fill:currentColor}svg .s{fill:currentColor;stroke:none;opacity:.2}
  .bt{position:absolute;display:flex;gap:2px;background:var(--b);color:var(--d);border-radius:10px;opacity:0;transition:opacity .15s;padding:2px;z-index:2;pointer-events:none;-webkit-app-region:no-drag}
  .f:not(.native):is(:hover,:focus-within) .bt,.native[data-hover] .bt{opacity:1;pointer-events:auto}
  .bt button:hover{background:color-mix(in srgb,currentColor 14%,transparent)}
  .bt button:active{scale:.93}
  .native{ -webkit-app-region:drag }
  .native .bt *{-webkit-app-region:no-drag}
  @media(hover:none){.f:not(.native) .bt{opacity:1;pointer-events:auto}}
  p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}rt{font-size:.46em;font-weight:500}
  .line{display:grid;align-items:center;padding:39px 15px 5px;border-radius:16px;background:rgba(0,0,0,.008);transition:background .15s}
  .line:is([data-hover],:not(.native):hover){background:rgba(19,24,33,.38)}
  .line .bt{top:3px;left:50%;translate:-50%;background:rgba(22,26,34,.93);color:white;border:1px solid #ffffff28}
  .line .bg,.line .m,.line .t,.line .n{display:none}
  .line .x{min-width:0;overflow:hidden;padding:4px 0}
  .line .c{width:max-content;margin:auto;padding:0 10px;overflow:visible;font-size:38px;font-weight:750;line-height:1.55;color:white;text-shadow:0 2px 5px #000b,0 0 12px #0007;-webkit-text-stroke:2px #161924aa;paint-order:stroke fill}
  .line ruby{line-height:1.75}.line rt{-webkit-text-stroke:1px #161924aa}
  @media(prefers-reduced-motion:no-preference){.line .c{transition:transform 85ms linear}}
  .card{border-radius:14px;background:var(--b)}
  .bg{position:absolute;inset:0}.bg svg{width:100%;height:100%;stroke:none;stroke-width:1;stroke-linecap:butt;stroke-linejoin:miter}.bg svg *{vector-effect:none}.bg img{position:absolute;left:0;top:0;height:100%;width:42%;object-fit:cover}
  .card .x{position:absolute;inset:14px 18px 50px 18px;display:flex;flex-direction:column;justify-content:center;gap:3px}
  .card.p .x{left:calc(42% + 18px)}
  .card .m{font-size:13px;opacity:.85}.card .c{font-size:22px;font-weight:700;line-height:1.4;white-space:normal;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
  .card ruby{line-height:1.8}.card .t{font-size:14px}.card .n{font-size:14px;opacity:.75;margin-top:4px}
  .card.a .x{background:color-mix(in srgb,var(--b) 72%,transparent);inset:14px 14px auto 14px;padding:10px 14px;border-radius:10px;width:fit-content;max-width:calc(100% - 28px)}
  .card .bt{left:10px;bottom:9px}.card.p .bt{left:calc(42% + 6px);gap:0}
  .card.p .bt button{padding:0 3px;min-width:30px}`;
  const line = l => l ? l.parts.map(p => p[1] ? `<ruby>${esc(p[0])}<rt>${esc(p[1])}</rt></ruby>` : esc(p[0])).join('') : '';

  function mount(host, o) {
    const r = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const get = (k, d) => { try { return localStorage['gjs.f.' + k] || d; } catch { return d; } }, put = (k, v) => { try { localStorage['gjs.f.' + k] = v; } catch {} };
    let mode = get('mode', 'card') === 'line' ? 'line' : 'card', pic = get('pic', 'scene');
    let d, key, bgKey, playing, overflow = 0;
    r.innerHTML = `<style>${css}</style><div class="f"><div class="bg"></div><div class="x"><p class="m"></p><p class="c"></p><p class="t"></p><p class="n"></p></div><div class="bt"><button data-c="prev" aria-label="上一首">${I.prev}</button><button data-c="toggle" aria-label="播放或暂停"></button><button data-c="next" aria-label="下一首">${I.next}</button><button data-m></button><button data-p></button>${o.onLock ? `<button data-l title="锁定后鼠标可穿透，从主窗口「歌词」里解锁" aria-label="锁定">${I.lock}</button>` : ''}<button data-x aria-label="关闭桌面歌词">${I.close}</button></div></div>`;
    const q = s => r.querySelector(s), f = q('.f');
    const c = q('.c'), box = q('.x'), toggle = q('[data-c=toggle]');
    function layout() {
      const p = mode === 'card' && (pic === 'cover' || d?.scene === 'cover');
      f.className = 'f ' + mode + (p ? ' p' : ' a') + (o.native ? ' native' : '');
      q('[data-m]').textContent = mode === 'card' ? '一行' : '小窗';
      q('[data-p]').textContent = pic === 'cover' ? '风景' : '封面';
      q('[data-p]').style.display = mode === 'card' && d?.scene !== 'cover' ? '' : 'none';
      if (!d) return;
      const [w, s, b, ink] = SCENES.ink[d.scene];
      for (const [a, v] of [['w', w], ['s', s], ['b', b], ['d', ink]]) f.style.setProperty('--' + a, v);
      const k = JSON.stringify([mode, p, d.scene, p && d.song.id, p && d.song.cover]);
      if (k === bgKey) return;
      bgKey = k;
      q('.bg').innerHTML = mode === 'line' ? '' : p ? `<img draggable="false" src="${esc(COVERS.of(d.song))}" alt="">` : SCENES.art[d.scene]();
    }
    function fit() {
      overflow = 0;
      c.style.cssText = '';
      if (mode !== 'line' || !box.clientWidth) return;
      const ratio = box.clientWidth / Math.max(1, c.offsetWidth);
      if (ratio < 1) c.style.fontSize = Math.max(23, Math.floor(38 * ratio)) + 'px';
      overflow = Math.max(0, c.offsetWidth - box.clientWidth);
      scroll();
    }
    function scroll() {
      if (!overflow || !d?.line) return;
      const progress = (d.position - d.line.t) / Math.max(.1, d.until - d.line.t);
      const x = Math.max(0, Math.min(1, (progress - .12) / .76));
      c.style.transform = 'translateX(' + (-x * overflow) + 'px)';
    }
    new ResizeObserver(fit).observe(f);
    function set(n) {
      if (!n) {
        d = key = bgKey = playing = undefined;
        for (const el of r.querySelectorAll('p,.bg')) el.textContent = '';
        toggle.innerHTML = I.play;
        return;
      }
      const changed = !d || d.scene !== n.scene || d.song.id !== n.song.id || d.song.cover !== n.song.cover;
      d = n;
      if (changed) layout();
      if (playing !== d.playing) {
        playing = d.playing;
        toggle.innerHTML = playing ? I.pause : I.play;
        toggle.title = playing ? '暂停' : '播放';
      }
      const active = d.position < d.until ? d.line : null;
      const nk = JSON.stringify([mode, d.song.id, d.song.title, d.song.artist, active, d.next, d.kana, d.tr]);
      if (nk === key) { scroll(); return; }
      key = nk;
      const L = x => x && !d.kana ? { ...x, parts: x.parts.map(p => [p[0]]) } : x;
      q('.m').textContent = d.song.title + '，' + d.song.artist;
      c.innerHTML = active ? line(L(active)) : esc(d.song.title);
      q('.t').textContent = active ? (d.tr ? active.tr : '') : d.song.artist;
      q('.n').textContent = d.next ? d.next.parts.map(p => p[0]).join('') : '';
      fit();
      if (mode === 'line' && !matchMedia('(prefers-reduced-motion:reduce)').matches)
        c.animate([{ opacity: .35, translate: '0 3px' }, { opacity: 1, translate: '0 0' }], { duration: 140 });
    }
    r.addEventListener('error', e => { const i = e.target; if (i.tagName === 'IMG' && !i.src.startsWith('data:')) { COVERS.failed.add(i.getAttribute('src')); i.src = COVERS.make(i.getAttribute('src')); } }, true);
    const size = () => o.onSize?.(...SIZE[mode]);
    r.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.c) o.cmd(b.dataset.c); else if ('x' in b.dataset) o.onClose?.(); else if ('l' in b.dataset) o.onLock();
      else { if ('m' in b.dataset) put('mode', mode = mode === 'card' ? 'line' : 'card'); else put('pic', pic = pic === 'cover' ? 'scene' : 'cover'); layout(); size(); if (d) set(d); } });
    let at = null;
    f.addEventListener('pointerdown', e => {
      if (!o.onDrag || e.button !== 0 || e.target.closest('.bt')) return;
      at = { id: e.pointerId, x: e.screenX, y: e.screenY };
      f.setPointerCapture(e.pointerId);
    });
    f.addEventListener('pointermove', e => {
      if (at?.id !== e.pointerId) return;
      if (!(e.buttons & 1)) { at = null; return; }
      o.onDrag(e.screenX - at.x, e.screenY - at.y);
      at.x = e.screenX; at.y = e.screenY;
    });
    for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) f.addEventListener(x, () => at = null);
    layout(); size();
    return { set, hover: on => f.toggleAttribute('data-hover', on), size: () => SIZE[mode] };
  }
  // LRC 没有句尾信息时，只对明显长的间奏和尾奏估算停止时间。
  function endTime(line, next, duration) {
    if (!line) return 0;
    const boundary = next?.t ?? duration ?? Infinity;
    if (line.end > line.t) return Math.min(boundary, line.end);
    if (boundary - line.t <= 12) return boundary;
    const length = line.parts.reduce((n, part) => n + part[0].length, 0);
    return line.t + Math.min(12, Math.max(6, length * .55));
  }
  return { mount, SIZE, endTime };
})();
