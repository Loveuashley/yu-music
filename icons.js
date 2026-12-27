/* 整套图标。圆头线条 1.8，加一层浅色填充 .s；.f 是实心。改图标只改这里。 */
window.ICONS = (() => {
  const s = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
  const I = {
    pulse: s('<path class="s" d="M12 21 3.7 12A5 5 0 0 1 12 6a5 5 0 0 1 8.3 6Z"/><path d="M2.3 10A5.1 5.1 0 0 1 12 6.6 5.1 5.1 0 0 1 21.7 10M5.6 15l6.4 6 6.4-6M1 12.5h6.5L10 9l3.2 7 2.8-5 1.6 1.5H23"/>'),
    collection: s('<rect class="s" x="3" y="7" width="18" height="14" rx="3"/><path d="M6 3.5h12"/><rect x="3" y="7" width="18" height="14" rx="3"/><path class="f" stroke="none" d="m10 10 6 4-6 4z"/>'),
    refresh: s('<path d="M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6"/>'),
    disc: s('<circle class="s" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><circle class="f" cx="12" cy="12" r="2.200" stroke="none"/><path d="M12 6.200a5.800 5.800 0 0 1 5.800 5.800"/>'),
    lists: s('<rect class="s" x="3" y="4" width="8.500" height="8.500" rx="2.200"/><rect x="3" y="4" width="8.500" height="8.500" rx="2.200"/><path d="M15 6h6M15 10.500h4M3.500 16.500h17.500M3.500 20.500h12"/>'),
    log: s('<path class="s" d="M4 20v-6a2 2 0 0 1 4 0v6zM16 20V9a2 2 0 0 1 4 0v11z"/><path d="M4 20v-6a2 2 0 0 1 4 0v6M10 20V6a2 2 0 0 1 4 0v14M16 20V9a2 2 0 0 1 4 0v11M2.500 20.500h19"/>'),
    search: s('<circle class="s" cx="10.500" cy="10.500" r="6.500"/><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.400 15.400l5 5M7.400 10.500a3.100 3.100 0 0 1 3.100-3.100"/>'),
    scene: s('<path class="s" d="M3 16l4.500-4.500 4 4 3.500-3 6 5V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z"/><rect x="3" y="4" width="18" height="16" rx="3.500"/><circle class="f" cx="15.800" cy="8.800" r="1.700" stroke="none"/><path d="M3.200 16.200l4.300-4.500 4 4 3.500-3 5.800 5"/>'),
    acct: s('<path class="s" d="M4.500 20.500c0-4.200 3.200-6.500 7.500-6.500s7.500 2.300 7.500 6.500z"/><circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c0-4.200 3.200-6.500 7.500-6.500s7.500 2.300 7.500 6.500"/>'),
    prev: s('<path class="f" d="M18.500 6.800v10.400a1 1 0 0 1-1.600.8L9.700 12.800a1 1 0 0 1 0-1.600L16.900 6a1 1 0 0 1 1.600.8z"/><path d="M6 6.200v11.600" stroke-width="2.400"/>'),
    next: s('<path class="f" d="M5.500 6.800v10.400a1 1 0 0 0 1.600.8l7.200-5.200a1 1 0 0 0 0-1.600L7.100 6a1 1 0 0 0-1.600.8z"/><path d="M18 6.200v11.600" stroke-width="2.400"/>'),
    play: s('<path class="f" d="M8 5.900v12.200a1.200 1.200 0 0 0 1.800 1l9.600-6.100a1.200 1.200 0 0 0 0-2L9.800 4.900a1.200 1.200 0 0 0-1.800 1z"/>'),
    pause: s('<path d="M8.700 6.500v11M15.300 6.500v11" stroke-width="4"/>'),
    heart: s('<path class="heart" d="M12 20.200C6.200 16.300 3 13 3 9.200A4.700 4.700 0 0 1 12 7a4.700 4.700 0 0 1 9 2.200c0 3.800-3.200 7.100-9 11z"/><path d="M6.300 9.300a2 2 0 0 1 1.700-2" class="hi"/>'),
    pin: s('<path class="pin" d="M11.100 4.100a1 1 0 0 1 1.800 0l2 4.200 4.600.6a1 1 0 0 1 .6 1.700l-3.400 3.200.9 4.600a1 1 0 0 1-1.500 1.100L12 17.300l-4.100 2.200a1 1 0 0 1-1.500-1.100l.9-4.600-3.400-3.200a1 1 0 0 1 .6-1.700l4.600-.6z"/>'),
    add: s('<path d="M4 6.500h11M4 11.500h7M4 16.500h5"/><circle class="s" cx="16.500" cy="15.500" r="5"/><path d="M16.500 12.800v5.400M13.800 15.500h5.400"/>'),
    mix: s('<path d="M2.800 12h18.400" opacity=".45"/><circle class="f" cx="5" cy="12" r="3.300" stroke="none"/><circle class="f" cx="10.200" cy="12" r="1.500" stroke="none"/><circle class="f" cx="13.900" cy="12" r="1.500" stroke="none"/><circle class="f" cx="19" cy="12" r="3.300" stroke="none"/>'),
    order: s('<path d="M4 6.500h9M4 12h9M4 17.500h6M18 5.500v13M14.800 15.300l3.200 3.200 3.200-3.200"/>'),
    shuffle: s('<path d="M3 7h3.200c5.400 0 5.400 10 10.800 10H21M3 17h3.200c1.700 0 2.900-1 3.800-2.400M13.600 9.500C14.400 8 15.500 7 17 7h4M18.500 4.300L21.200 7l-2.700 2.700M18.500 14.300l2.700 2.700-2.700 2.700"/>'),
    one: s('<path d="M7 5.500h8.500a4.500 4.500 0 0 1 4.500 4.500v1M17 18.500H8.500A4.500 4.500 0 0 1 4 14v-1M9.300 3L6.800 5.500 9.300 8M14.700 16l2.500 2.500-2.500 2.500"/><path d="M11 10.600l1.500-.9v4.800" stroke-width="2"/>'),
    lyric: s('<path class="s" d="M4 5h16v11.500H11L6.500 20v-3.500H4z"/><path d="M6.200 4.500h11.600a2.700 2.700 0 0 1 2.700 2.700v6.600a2.700 2.700 0 0 1-2.700 2.700H11.500L7 20v-3.500h-.8a2.700 2.700 0 0 1-2.700-2.700V7.200a2.700 2.700 0 0 1 2.700-2.700zM8 8.800h8M8 12.300h5"/>'),
    desk: s('<path class="s" d="M3 13h18v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><rect x="3" y="4" width="18" height="13" rx="2.500"/><path d="M7 13h10M12 17v3.500M8.500 20.500h7"/>'),
    tr: s('<path d="M3.500 6h9M8 3.800V6M11 6c-.8 3.800-3.300 6.600-7 8M5.500 8.500c1 2.300 3 4 5.700 5M12.500 20.500l4-9.500 4 9.500M14 17.200h5"/>'),
    kana: s('<path d="M5 7.200c4 .5 9 .2 13-.7M10.500 4c-.6 5-.6 9.800.7 14.500M15.500 9.500c-1.200 5-4.300 8.700-7.500 8.700-2.200 0-3-1.300-3-2.800 0-3 3.600-5 8-5 4 0 6.500 1.900 6.500 4.800 0 2.500-1.800 4.300-5 5"/>'),
    edit: s('<path class="s" d="M5 15.500L15.500 5l3.500 3.500L8.500 19 4 20z"/><path d="M15 5.500l3.500 3.500M4 20l1-4.500L15.300 5.200a1.800 1.800 0 0 1 2.500 0l1 1a1.800 1.800 0 0 1 0 2.500L8.500 19z"/>'),
    wave: s('<path d="M4 10.500v3M8 7.500v9M12 4.500v15M16 8v8M20 10.500v3" stroke-width="2.200"/>'),
    tune: s('<path d="M4 8h7M17 8h3M4 16h3M13 16h7"/><circle class="s" cx="14" cy="8" r="2.700"/><circle cx="14" cy="8" r="2.700"/><circle class="s" cx="10" cy="16" r="2.700"/><circle cx="10" cy="16" r="2.700"/>'),
    vol0: s('<path class="s" d="M3.500 9.500v5h3.200l5 4V5.500l-5 4z"/><path d="M4.500 9.500h2.200l5-4v13l-5-4H4.500a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM16 9.800l4.400 4.400M20.400 9.800L16 14.200"/>'),
    vol1: s('<path class="s" d="M3.500 9.500v5h3.200l5 4V5.500l-5 4z"/><path d="M4.500 9.500h2.200l5-4v13l-5-4H4.500a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM15.500 9.300a4 4 0 0 1 0 5.400"/>'),
    vol2: s('<path class="s" d="M3.500 9.500v5h3.200l5 4V5.500l-5 4z"/><path d="M4.500 9.500h2.200l5-4v13l-5-4H4.500a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1zM15.500 9.300a4 4 0 0 1 0 5.400M18.300 6.500a8 8 0 0 1 0 11"/>'),
    down: s('<path class="s" d="M8 4.500h8.300a2 2 0 0 1 2 1.600l1.200 6a2 2 0 0 1-2 2.400H13.500l.7 3.800a1.900 1.900 0 0 1-3.500 1.200L8 14.500z"/><path d="M8 4.500h8.300a2 2 0 0 1 2 1.600l1.200 6a2 2 0 0 1-2 2.400H13.500l.7 3.800a1.900 1.900 0 0 1-3.500 1.200L8 14.500zM4.500 4.500v10"/>'),
    less: s('<path d="M5 19V5M10 19V9.500M15 19v-5.500M20 19v-2" stroke-width="2.400"/>'),
    block: s('<circle class="s" cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="8.500"/><path d="M6.200 6.200l11.600 11.600"/>'),
    undo: s('<path d="M8.500 5L4.500 9l4 4M5 9h9a5.500 5.500 0 0 1 0 11H9"/>'),
    close: s('<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>'),
    lock: s('<rect class="s" x="5" y="10.500" width="14" height="10" rx="2.500"/><rect x="5" y="10.500" width="14" height="10" rx="2.500"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500M12 14.500v2"/>')
  };
  document.querySelectorAll('[data-i]').forEach(e => { e.outerHTML = I[e.dataset.i]; });
  return I;
})();

/* 没有封面的歌，按编号配一张固定的插画；红心和每日推荐用专属封面 */
window.COVERS = (() => {
  const wrap = p => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">${p}</svg>`);
  const failed = new Set();
  const hash = t => { let h = 7; for (const c of String(t)) h = (h * 31 + c.codePointAt()) >>> 0; return h; };
  const liked = wrap('<rect width="400" height="400" fill="#f3b9a5"/><circle cx="318" cy="84" r="34" fill="#fff3dc"/><path d="M0 300q50-26 100 0t100 0 100 0 100 0V400H0z" fill="#d9695a"/><path d="M0 340q50-26 100 0t100 0 100 0 100 0V400H0z" fill="#b94c45"/><path d="M200 304C122 252 80 208 80 158a60 60 0 0 1 120-26 60 60 0 0 1 120 26c0 50-42 94-120 146z" fill="#fffaf0"/><path d="M112 160a30 30 0 0 1 26-32" stroke="#f3b9a5" stroke-width="12" stroke-linecap="round" fill="none"/>');
  const daily = () => wrap(`<rect width="400" height="400" fill="#bfe0ea"/><circle cx="330" cy="330" r="110" fill="#f6d27a"/><rect x="62" y="74" width="276" height="264" rx="30" fill="#fffdf6"/><path d="M62 104a30 30 0 0 1 30-30h216a30 30 0 0 1 30 30v44H62z" fill="#2f6f5a"/><path d="M130 52v48M270 52v48" stroke="#16332b" stroke-width="16" stroke-linecap="round"/><text x="200" y="292" font-family="Segoe UI,Arial,sans-serif" font-size="150" font-weight="700" text-anchor="middle" fill="#16332b">${new Date().getDate()}</text>`);
  const make = key => window.coverArt(hash(key));
  const of = x => failed.has(x.cover) || !x.cover ? make(x.cover || x.id) : x.cover;
  const list = (l, first) => l.id === 'daily' ? daily() : first && l.kind === 'mine' ? liked : of(l);
  document.addEventListener('error', e => { const i = e.target; if (i.tagName !== 'IMG' || i.id === 'qr' || i.src.startsWith('data:')) return; const k = i.getAttribute('src'); failed.add(k); i.src = make(k); }, true);
  return { of, list, make, failed };
})();
