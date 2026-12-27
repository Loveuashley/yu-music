/* 三套风景，全部是代码画的矢量图。主界面背景和歌词小窗共用。 */
window.SCENES = (() => {
  const wrap = (s, css = '') => `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><style>
    @keyframes sc-drift{to{transform:translateX(-60px)}}@keyframes sc-pass{to{transform:translateX(-1600px)}}@keyframes sc-sway{to{transform:rotate(1.6deg)}}@keyframes sc-wave{to{transform:translateX(26px)}}
    .sc-cloud{animation:sc-drift 70s ease-in-out infinite alternate}.sc-town{animation:sc-pass 90s linear infinite}.sc-isle{animation:sc-pass 420s linear infinite}
    .sc-sway{animation:sc-sway 6s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 0}.sc-bam{animation:sc-sway 8s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:50% 100%}.sc-wave{animation:sc-wave 7s ease-in-out infinite alternate}
    ${css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}</style>${s}</svg>`;
  const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const map = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');

  const cumulus = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">` +
    [[0, 0, 70], [80, -50, 90], [190, -120, 120], [300, -60, 100], [390, -10, 74], [120, 0, 90], [250, 0, 110]].map(a => c(...a, '#fff')).join('') +
    [[60, 24, 52], [170, 10, 74], [290, 22, 66], [380, 30, 44]].map(a => c(...a, '#dff1fa')).join('') + `<rect x="-70" y="30" width="540" height="60" fill="#dff1fa"/></g>`;

  // 铁路道口。两分钟过一趟车：先闪灯、放杆，车过去再抬起来
  const RAIL = `@keyframes sc-train{0%,90%{transform:translateX(-820px)}99%,to{transform:translateX(1700px)}}
    @keyframes sc-arm{0%,86.5%{transform:rotate(-80deg)}88.5%,98.8%{transform:rotate(-2deg)}to{transform:rotate(-80deg)}}
    @keyframes sc-on{0%,86%{opacity:0}86.1%,99%{opacity:1}99.1%,to{opacity:0}}@keyframes sc-blink{50%{opacity:0}}
    .sc-train{animation:sc-train 120s linear infinite -88s;transform:translateX(-820px)}.sc-arm{animation:sc-arm 120s ease-in-out infinite -88s;transform-origin:0 0;transform:rotate(-80deg)}
    .sc-on{animation:sc-on 120s linear infinite -88s;opacity:0}.sc-l{animation:sc-blink 1s steps(1) infinite}.sc-l+.sc-l{animation-delay:.5s}`;
  const crossing = (x, d) => `<g transform="translate(${x} 0) scale(${d} 1)">
    <rect x="-7" y="474" width="14" height="296" fill="#3b4b57"/><path d="M0 640V766" stroke="#f2c230" stroke-width="14" stroke-dasharray="20 20"/>
    ${[38, -38].map(a => `<g transform="rotate(${a} 0 490)"><rect x="-66" y="479" width="132" height="22" rx="2" fill="#f2c230"/><path d="M-66 490h30M66 490h-30" stroke="#2c3843" stroke-width="22"/></g>`).join('')}
    <rect x="-50" y="562" width="100" height="10" fill="#3b4b57"/>${[-38, 38].map(a => c(a, 567, 23, '#2c3843') + c(a, 567, 14, '#a33a30')).join('')}
    <g class="sc-on"><g class="sc-l">${c(-38, 567, 16, '#ff5a45')}</g><g class="sc-l">${c(38, 567, 16, '#ff5a45')}</g></g>
    <rect x="24" y="690" width="34" height="78" rx="4" fill="#3b4b57"/><g transform="translate(42 702)"><g class="sc-arm"><path d="M0 0h230" stroke="#f2c230" stroke-width="12"/><path d="M26 0h204" stroke="#2c3843" stroke-width="12" stroke-dasharray="26 34"/></g></g></g>`;
  const train = () => `<g class="sc-train"><g transform="translate(0 -22)">${[0, 400].map(x => `<g transform="translate(${x} 0)"><rect y="668" width="390" height="92" rx="12" fill="#f6edd2"/><rect y="716" width="390" height="36" fill="#74ad92"/><path d="M0 714h390" stroke="#e8a93c" stroke-width="5"/>${[18, 74, 164, 220, 310].map(w => `<rect x="${w}" y="680" width="46" height="28" rx="4" fill="#8fc6dc"/>`).join('')}<rect x="126" y="678" width="30" height="74" rx="3" fill="#e4d9b8"/><rect x="272" y="678" width="30" height="74" rx="3" fill="#e4d9b8"/>${[60, 110, 280, 330].map(w => c(w, 764, 13, '#6d7b84')).join('')}</g>`).join('')}<path d="M150 668l26-26h-36l26-20" stroke="#37434c" stroke-width="5" fill="none"/></g></g>`;
  const track = `<rect y="748" width="1600" height="252" fill="#f5eedf"/><g fill="#c9b594">${map(46, i => `<rect x="${i * 35}" y="756" width="17" height="11"/>`)}</g><path d="M0 755h1600" stroke="#6d7b84" stroke-width="5"/>`;

  const sea = (main) => wrap(`
    <defs><linearGradient id="sk" x2="0" y2="1"><stop stop-color="#7cc8ee"/><stop offset=".62" stop-color="#cdebf8"/></linearGradient></defs>
    <rect width="1600" height="1000" fill="url(#sk)"/>
    <g class="sc-cloud">${cumulus(1090, 600, 1.15)}${cumulus(-60, 610, .62)}${main ? '' : cumulus(690, 615, .34)}</g>
    <g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"><path transform="translate(330 60)" d="M930 190q14-16 28 0q14-16 28 0M1010 240q10-12 20 0q10-12 20 0M880 260q9-10 18 0q9-10 18 0"/></g>
    <rect y="620" width="1600" height="380" fill="#58b3d8"/>
    <g transform="translate(110 0)"><path d="M1010 622q30-46 86-52q24-34 66-26q44-12 78 26q50 4 80 52z" fill="#4c8f7c"/><path d="M1158 548v-48h12v48z" fill="#f6f3ea"/><rect x="1154" y="490" width="20" height="12" fill="#d2452f"/></g>
    <g class="sc-wave" fill="#a5dcee">${map(26, i => `<rect x="${(i * 211) % 1600}" y="${636 + (i * 37) % 150}" width="${40 + i % 5 * 26}" height="${4 + ((i * 37) % 150) / 40}" rx="3"/>`)}</g>
    <g transform="translate(384 34)"><path d="M806 664l52 0l-10 15h-34zM830 660v-66l28 60zM826 660v-50l-20 44z" fill="#fff"/><path d="M806 664h52l-10 15h-34z" fill="#d2452f"/></g>
    ${main ? '' : `<g stroke="#2d5b76" stroke-width="3" fill="none"><path d="M1524 0V780" stroke-width="13"/><path d="M1470 70h108M1482 112h84" stroke-width="8"/><path d="M1470 66Q1100 170 700-20M1578 66q20 10 40 10M1482 108Q1130 230 640-10"/></g>
    <rect x="1534" y="150" width="26" height="46" rx="5" fill="#8fa9b5"/>`}${track}${train()}${main ? '' : crossing(118, 1)}${crossing(1452, -1)}`, RAIL);

  const houses = dx => `<g transform="translate(${dx} 0)">` + map(9, i => {
    const x = i * 178 + (i % 3) * 14, h = 30 + (i * 31) % 34, w = 112 + (i * 17) % 38, y = 704 - h;
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${['#f7ecd6', '#f3dcc4', '#e3ece6'][i % 3]}"/><path d="M${x - 10} ${y}l22-26h${w - 24}l22 26z" fill="${['#8aa5ad', '#c98d72', '#7d9a8d'][i % 3]}"/><rect x="${x + 18}" y="${y + 10}" width="22" height="16" fill="#a9ccd8"/><rect x="${x + 58}" y="${y + 10}" width="22" height="16" fill="#a9ccd8"/>` + (i % 2 ? `<circle cx="${x + w + 18}" cy="676" r="26" fill="#86b592"/><path d="M${x + w + 18} 680v26" stroke="#7a6650" stroke-width="6"/>` : '');
  }) + '</g>';
  const tram = () => wrap(`
    <defs><clipPath id="wn"><rect x="34" y="128" width="616" height="576" rx="34"/><rect x="690" y="128" width="876" height="576" rx="34"/></clipPath></defs>
    <rect width="1600" height="1000" fill="#f3e9cd"/>
    <g clip-path="url(#wn)"><rect width="1600" height="720" fill="#bfe5f3"/>
      <g class="sc-isle"><g>${cumulus(1180, 560, .7)}${cumulus(180, 570, .5)}${cumulus(2500, 560, .7)}</g></g>
      <rect y="566" width="1600" height="160" fill="#7cc3da"/><g fill="#b5e0ec">${map(16, i => `<rect x="${(i * 173) % 1560}" y="${578 + (i * 23) % 60}" width="${50 + i % 4 * 22}" height="4" rx="2"/>`)}</g>
      <g class="sc-town">${houses(0)}${houses(1600)}</g></g>
    <g fill="none" stroke="#2f6f5a"><rect x="34" y="128" width="616" height="576" rx="34" stroke-width="12"/><rect x="690" y="128" width="876" height="576" rx="34" stroke-width="12"/></g>
    <g fill="none" stroke="#fffaf0" stroke-width="3" opacity=".8"><path d="M1440 142l-120 200M1476 142l-150 250"/></g>
    <rect y="84" width="1600" height="9" fill="#a9b3ae"/>
    ${map(12, i => `<g class="sc-sway" style="animation-delay:-${i * .7}s"><path d="M${72 + i * 132} 84v46" stroke="#c9b78c" stroke-width="10"/><path d="M${72 + i * 132} 128l-23 42h46z" fill="none" stroke="#2f6f5a" stroke-width="8" stroke-linejoin="round"/></g>`)}
    <rect y="746" width="1600" height="254" fill="#e7dbb8"/><path d="M0 746h1600" stroke="#2f6f5a" stroke-width="12"/>`);

  // 主界面用：只画窗外，窗框和拉环由页面来放，免得和文字打架
  const outside = () => wrap(`<rect width="1600" height="1000" fill="#c4e7f4"/>
    <g class="sc-cloud">${cumulus(1060, 566, .95)}${cumulus(-30, 580, .42)}</g>
    <rect y="592" width="1600" height="420" fill="#7cc3da"/><g fill="#b5e0ec">${map(14, i => `<rect x="${(i * 211) % 1560}" y="${600 + (i * 13) % 36}" width="${50 + i % 4 * 22}" height="4" rx="2"/>`)}</g>
    <g class="sc-town"><g transform="translate(0 288) scale(1 .6)">${houses(0)}${houses(1600)}</g></g>
    <g fill="none" stroke="#fff" stroke-width="3" opacity=".55"><path d="M1500 60l-90 150M1548 60l-140 236"/></g>`);

  const leafs = (x, y, k, f, o) => `<g transform="translate(${x} ${y}) scale(${k})" fill="${f}" opacity="${o}"><path d="M0 0q-6-300 26-640" fill="none" stroke="${f}" stroke-width="9"/>` +
    map(13, i => { const yy = -70 - i * 44, s = i % 2 ? 1 : -1, xx = i * i * .16; return `<g transform="translate(${xx} ${yy}) scale(${s} 1)">` + [18, 48, 78].map(a => `<path transform="rotate(${a - 12})" d="M0 0q48-17 112 4q-60 17-112-4z"/>`).join('') + '</g>'; }) + '</g>';
  const garden = () => wrap(`
    <rect width="1600" height="1000" fill="#f4f4ef"/>
    <g class="sc-bam">${leafs(780, 800, 1.05, '#dce3dc', 1)}${leafs(1010, 800, .86, '#e2e8e1', 1)}${leafs(90, 790, .95, '#dfe5de', 1)}</g>
    <defs><clipPath id="oc"><path d="M1354 150h104l72 72v104l-72 72h-104l-72-72V222z"/></clipPath></defs>
    <g transform="translate(0 60)"><g clip-path="url(#oc)"><rect x="1270" y="140" width="280" height="280" fill="#b9d3c2"/>${c(1330, 380, 90, '#7ea78c')}${c(1480, 400, 80, '#5f8f77')}${c(1490, 215, 34, '#f0d9a6')}
      <g stroke="#4a5356" stroke-width="8" fill="none"><path d="M1406 150v68M1406 330v68M1282 274h68M1462 274h68M1350 218h112v112h-112zM1318 186l32 32M1494 186l-32 32M1318 362l32-32M1494 362l-32-32"/><path d="M1406 240l34 34-34 34-34-34z"/></g></g>
    <path d="M1354 150h104l72 72v104l-72 72h-104l-72-72V222z" fill="none" stroke="#5b6568" stroke-width="16"/></g>
    <g class="sc-bam" style="animation-duration:10s">${leafs(1560, 800, .78, '#5f8f77', 1)}${leafs(1498, 800, .58, '#7ea78c', 1)}</g>
    <path d="M1180 780q-8-60 22-84q-14-50 26-70q-2-60 44-74q8-44 48-34q46-6 44 44q38 18 22 62q40 20 26 66q26 30 18 90z" fill="#aab3b1"/><g fill="#f4f4ef"><ellipse cx="1290" cy="596" rx="17" ry="25"/><ellipse cx="1346" cy="654" rx="14" ry="22"/><ellipse cx="1250" cy="690" rx="21" ry="16"/></g><path d="M1222 760q30-50 20-96M1370 756q-34-40-14-80M1318 560q-20 60 6 130" stroke="#8b9694" stroke-width="7" fill="none" stroke-linecap="round"/>
    <path d="M0 776h1600v224H0z" fill="#c3d6cd"/><path d="M0 776h1600" stroke="#7d8886" stroke-width="14"/>
    <g class="sc-wave" stroke="#e4eee8" stroke-width="5" stroke-linecap="round"><path d="M120 830h150M420 866h90M900 836h170M1240 880h120"/></g>`);

  return {
    list: [['sea', '海边'], ['tram', '电车'], ['garden', '园林'], ['cover', '跟着封面']],
    art: { sea, tram, garden },
    view: { sea: () => sea(true), tram: outside },
    // 字色 描边 底色，给桌面歌词用
    ink: { sea: ['#ffffff', '#185a86', '#cdebf8', '#0d2b45'], tram: ['#fffaf0', '#255e4b', '#f7f0dc', '#16332b'], garden: ['#ffffff', '#3d4649', '#f4f4ef', '#262c2d'], cover: ['#ffffff', '#26262c', '#f1eff0', '#25232a'] }
  };
})();
