/* Новый вид уровней (дизайн-проба): мир острова за примером, герой, панель инструментов как в меню.
 * Только оформление: логика режимов не меняется. Убрать — удалить строку skin.js из index.html. */
(() => {
  'use strict';
  const MG = window.MG;
  const top = document.querySelector('.top');
  if (!top) return;

  /* мир уровня = остров, на котором стоит режим */
  const WORLD = {};
  const put = (w, ids) => ids.split(' ').forEach((id) => { WORLD[id] = w; });
  put('mount', 'cancel ext factor'); put('plant', 'common borrow mixed br');
  put('castle', 'mul div whole mixmd'); put('space', 'prop shift decprop decshift');
  put('build', 'decadd decmul dec10'); put('sky', 'decfr frdec frdiv'); put('diner', 'decdiv decdivfr');

  const S = (fill, d, sw = 0, st = '') => `<path d="${d}" fill="${fill}"${sw ? ` stroke="${st}" stroke-width="${sw}" stroke-linejoin="round"` : ''}/>`;
  const pine = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-4" y="-8" width="8" height="16" fill="#7a5433"/><path d="M0 -70 L-20 -34 H-11 L-26 -4 H26 L11 -34 H20Z" fill="${c}"/><path d="M0 -70 L20 -34 H11 L26 -4 H6Z" fill="#0b3b3a" opacity=".14"/></g>`;
  /* далёкий план: светлые силуэты, чтобы цифры оставались самым заметным на экране. Поле 390×300, низ — трава */
  const FAR = {
    mount: (c) => S(c[0], 'M-20 210 L70 70 L112 128 L168 40 L250 160 L296 104 L420 220 V300 H-20Z') + S('#fff', 'M168 40 L143 80 L156 76 L168 90 L181 76 L196 82Z M70 70 L52 98 L66 94 L78 104 L88 95Z M296 104 L278 126 L292 122 L304 130 L314 122Z'),
    plant: (c) => S(c[0], 'M20 300 V120 H44 V170 H60 V92 H84 V170 H150 V140 L190 112 V140 L230 112 V140 L270 112 V300Z M296 300 V150 H372 V300Z M318 150 V100 H338 V150Z') + `<g fill="#fff" opacity=".75"><circle cx="34" cy="98" r="13"/><circle cx="50" cy="80" r="10"/><circle cx="74" cy="68" r="14"/><circle cx="94" cy="50" r="10"/><circle cx="330" cy="78" r="13"/><circle cx="348" cy="60" r="9"/></g><g fill="#fff" opacity=".45"><path d="M160 164 h18 v18 h-18z M196 164 h18 v18 h-18z M232 164 h18 v18 h-18z M312 172 h16 v16 h-16z M340 172 h16 v16 h-16z"/></g>`,
    castle: (c) => S(c[0], 'M250 300 V120 H242 V104 H252 V112 H262 V104 H272 V112 H282 V104 H292 V120 H284 V150 H314 V90 H306 V74 H316 V82 H328 V74 H340 V82 H352 V74 H362 V90 H354 V300Z M316 70 L334 28 L352 70Z M252 100 L267 62 L282 100Z M-20 300 L30 130 L70 180 L104 140 L170 300Z') + `<path d="M334 28 V14 L350 20 L334 25" fill="#ff8a5c"/><path d="M325 118 q9 -14 18 0 v18 h-18z M260 140 q7 -11 14 0 v14 h-14z" fill="#fff" opacity=".55"/>`,
    space: (c) => `<circle cx="312" cy="84" r="46" fill="${c[0]}"/><ellipse cx="312" cy="84" rx="76" ry="15" transform="rotate(-18 312 84)" fill="none" stroke="#fff" stroke-width="7" opacity=".7"/><circle cx="58" cy="106" r="22" fill="${c[1]}"/><circle cx="51" cy="100" r="5" fill="#fff" opacity=".5"/><circle cx="66" cy="113" r="3.500" fill="#fff" opacity=".5"/>` + S(c[0], 'M-20 300 V220 L60 178 L130 214 L210 170 L300 212 L420 176 V300Z'),
    build: (c) => S(c[0], 'M62 300 V70 H76 V300Z M20 62 H220 V74 H20Z M69 30 L76 62 H62Z M204 74 H208 V122 H204Z M188 122 H224 V146 H188Z M22 74 H48 V94 H22Z M250 300 V150 H370 V300Z') + `<g fill="#fff" opacity=".45"><path d="M264 166 h22 v20 h-22z M299 166 h22 v20 h-22z M334 166 h22 v20 h-22z M264 200 h22 v20 h-22z M299 200 h22 v20 h-22z M334 200 h22 v20 h-22z"/></g>`,
    sky: (c) => `<g fill="none" stroke-width="13"><path d="M30 260 A165 165 0 0 1 360 260" stroke="#ff9f8f"/><path d="M43 260 A152 152 0 0 1 347 260" stroke="#ffd76a"/><path d="M56 260 A139 139 0 0 1 334 260" stroke="#8fdca0"/><path d="M69 260 A126 126 0 0 1 321 260" stroke="#8fc0ff"/></g>` + S(c[0], 'M-20 300 V214 Q60 160 150 204 Q250 150 420 208 V300Z'),
    diner: (c) => S(c[0], 'M40 300 V160 H210 V300Z M30 160 L48 128 H202 L220 160Z M270 300 V110 H284 V300Z') + `<path d="M30 160 h27 v12 q-13.500 13 -27 0z M84 160 h27 v12 q-13.500 13 -27 0z M138 160 h27 v12 q-13.500 13 -27 0z M192 160 h28 v12 q-14 13 -28 0z" fill="#fff" opacity=".7"/><g transform="translate(277 84) scale(1.250)"><path d="M-30 0 Q-28 -26 0 -26 Q28 -26 30 0Z" fill="#f2b36a"/><rect x="-32" y="0" width="64" height="7" rx="3.500" fill="#8bcf6b"/><rect x="-30" y="7" width="60" height="8" rx="4" fill="#a9674a"/><path d="M-30 15 H30 Q30 26 18 26 H-18 Q-30 26 -30 15Z" fill="#f2b36a"/></g>`,
  };
  /* небо сверху вниз, дальний план, холм, трава, тёмный низ травы */
  const PAL = {
    mount: { sky: '#7cc8ff,#c5e9ff 45%,#fff6da', far: ['#b9cdf0', '#d4e0f7'], hill: '#9edc8a', grass: '#5fc258', deep: '#3fa048', deco: 'pine' },
    plant: { sky: '#ffb88a,#ffdcb8 45%,#fff5dc', far: ['#f3c3a6', '#fbdcc6'], hill: '#b9d98a', grass: '#7cba58', deep: '#559a46', deco: 'pine' },
    castle: { sky: '#b3a2ff,#dcd2ff 45%,#ffeef2', far: ['#c9b9f2', '#ddd0fa'], hill: '#a5dcb0', grass: '#5fbd86', deep: '#3d9a6d', deco: 'pine' },
    space: { sky: '#8f9bff,#c9ccff 45%,#fde9ff', far: ['#c2b6f7', '#ffcf9e'], hill: '#d3b9f5', grass: '#a583e6', deep: '#7f5fc9', deco: 'rock' },
    build: { sky: '#7fd3f2,#c9f0fb 45%,#fff4d2', far: ['#a9d5de', '#cde9ee'], hill: '#f3d798', grass: '#eab755', deep: '#cd9138', deco: 'cone' },
    sky: { sky: '#86b8ff,#cfe3ff 45%,#fffbe8', far: ['#ffffff', '#ffffff'], hill: '#b5e6a0', grass: '#6cc962', deep: '#46a54e', deco: 'pine' },
    diner: { sky: '#ff9fae,#ffd3cf 45%,#fff4dc', far: ['#f7b9b4', '#fcd6d0'], hill: '#ffd894', grass: '#8ccc66', deep: '#5fa84c', deco: 'pine' },
  };
  const DECO = {
    pine: (g, d) => pine(352, 236, 0.95, d) + pine(322, 244, 0.68, g) + pine(376, 246, 0.6, g),
    rock: () => '<ellipse cx="346" cy="236" rx="30" ry="9" fill="#7f5fc9"/><ellipse cx="346" cy="233" rx="19" ry="4.500" fill="#5f43a3"/><path d="M308 238 l9 -28 l11 6 l5 22z" fill="#ffd1f0"/><path d="M308 238 l9 -28 l3 28z" fill="#fff" opacity=".5"/>',
    cone: () => '<g transform="translate(346 238)"><path d="M-9 -42 H9 L20 0 H-20Z" fill="#ff7a2f"/><path d="M-13 -26 H13 L16.500 -13 H-16.500Z" fill="#fff"/><rect x="-27" y="-2" width="54" height="9" rx="4" fill="#d95a17"/></g>',
  };

  /* ---------- герой: растёт вместе с уровнем (обезьянка → мальчик → профессор → робот) ---------- */
  const BODY = [
    { suit: '#8a5a35', belly: '#e8b98a', leg: '#6f4526', tail: 1 }, { suit: '#3f7df0', belly: '#ffd23f', leg: '#2c4fa8' },
    { suit: '#5b4bb5', belly: '#fff', leg: '#2d3748' }, { suit: '#c3cddd', belly: '#4aa8ff', leg: '#8793a8' },
  ];
  /* головы 72×72: большие глаза с бликом и улыбка, чтобы герой был добрым и на маленьком экране */
  const eyes = (l, r, y) => [l, r].map((x) => `<g class="sk-eye" style="transform-origin:${x}px ${y}px"><ellipse cx="${x}" cy="${y}" rx="4.400" ry="5.600" fill="#2b2150" stroke="none"/><circle cx="${x + 1.500}" cy="${y - 2}" r="1.700" fill="#fff" stroke="none"/></g>`).join('');
  const cheeks = (l, r, y) => `<ellipse cx="${l}" cy="${y}" rx="4.500" ry="2.800" fill="#ff8d8d" opacity=".6" stroke="none"/><ellipse cx="${r}" cy="${y}" rx="4.500" ry="2.800" fill="#ff8d8d" opacity=".6" stroke="none"/>`;
  const smile = (y) => `<path d="M29 ${y} Q36 ${y + 11} 43 ${y} Z" fill="#a3323f" stroke-width="2.600"/>`;
  const HEAD = [
    `<circle cx="9" cy="37" r="8.500" fill="#8a5a35"/><circle cx="63" cy="37" r="8.500" fill="#8a5a35"/><circle cx="9" cy="37" r="3.800" fill="#f0c79a" stroke="none"/><circle cx="63" cy="37" r="3.800" fill="#f0c79a" stroke="none"/><path d="M31 9 Q30 1 38 2 M37 9 Q40 3 45 6" fill="none"/><circle cx="36" cy="36" r="27" fill="#8a5a35"/><path d="M36 24 C31 15 15 19 16 33 C16 39 18 41 17 46 C18 58 54 58 55 46 C54 41 56 39 56 33 C57 19 41 15 36 24Z" fill="#f5d0a5" stroke="none"/>${eyes(27, 45, 34)}<path d="M34 42 h4" stroke-width="3"/>${cheeks(20, 52, 44)}${smile(47)}`,
    `<circle cx="10" cy="40" r="5.500" fill="#ffd9b0"/><circle cx="62" cy="40" r="5.500" fill="#ffd9b0"/><circle cx="36" cy="38" r="26" fill="#ffd9b0"/><path d="M9 36 C6 12 24 5 38 7 C56 6 67 18 63 36 C56 32 50 27 47 20 C40 28 24 32 9 36Z" fill="#f6b935"/>${eyes(27, 45, 40)}${cheeks(19, 53, 49)}${smile(50)}`,
    `<path d="M12 34 Q4 54 14 62 H58 Q68 54 60 34Z" fill="#7a4a1e"/><circle cx="36" cy="40" r="24" fill="#ffd9b0"/>${eyes(27, 45, 41)}<circle cx="27" cy="41" r="9" fill="#fff" fill-opacity=".25" stroke-width="2.600"/><circle cx="45" cy="41" r="9" fill="#fff" fill-opacity=".25" stroke-width="2.600"/>${smile(53)}<path d="M15 20 V29 Q36 20 57 29 V20Z" fill="#2f3a5c"/><path d="M0 16 L36 2 L72 16 L36 29Z" fill="#3d4a75"/><path d="M66 18 V33" stroke="#ffd23f" fill="none"/><circle cx="66" cy="35" r="3" fill="#ffd23f"/>`,
    `<path d="M36 14 V5" fill="none"/><circle cx="36" cy="4" r="4.500" fill="#ff5f5f"/><rect x="1" y="30" width="9" height="18" rx="4" fill="#ffc933"/><rect x="62" y="30" width="9" height="18" rx="4" fill="#ffc933"/><rect x="8" y="13" width="56" height="50" rx="15" fill="#d5deec"/><rect x="15" y="22" width="42" height="32" rx="11" fill="#27304a"/><g fill="#7ff0ff" stroke="none"><g class="sk-eye" style="transform-origin:27px 35px"><ellipse cx="27" cy="35" rx="4.500" ry="6"/></g><g class="sk-eye" style="transform-origin:45px 35px"><ellipse cx="45" cy="35" rx="4.500" ry="6"/></g></g><path d="M29 45 Q36 51 43 45" fill="none" stroke="#7ff0ff" stroke-width="3"/>`,
  ];
  const hero = (z) => { const b = BODY[z]; return `<svg viewBox="0 0 100 130" stroke="#33264d" stroke-width="3.400" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    ${b.tail ? '<path d="M66 104 Q92 106 88 84 Q84 72 77 82" fill="none" stroke="#33264d" stroke-width="10"/><path d="M66 104 Q92 106 88 84 Q84 72 77 82" fill="none" stroke="#8a5a35" stroke-width="4"/>' : ''}
    <rect x="35" y="104" width="12" height="20" rx="5" fill="${b.leg}"/><rect x="53" y="104" width="12" height="20" rx="5" fill="${b.leg}"/>
    <g class="sk-al"><path d="M34 78 Q18 84 20 98" fill="none" stroke-width="13"/><path d="M34 78 Q18 84 20 98" fill="none" stroke="${b.suit}" stroke-width="6.500"/></g>
    <g class="sk-ar"><path d="M66 78 Q82 84 80 98" fill="none" stroke-width="13"/><path d="M66 78 Q82 84 80 98" fill="none" stroke="${b.suit}" stroke-width="6.500"/></g>
    <path d="M32 82 Q32 68 50 68 Q68 68 68 82 V102 Q68 112 50 112 Q32 112 32 102Z" fill="${b.suit}"/><ellipse cx="50" cy="93" rx="10.500" ry="12" fill="${b.belly}" stroke="none"/>
    <g class="sk-hd"><svg x="14" y="4" width="72" height="72" viewBox="0 0 72 72" overflow="visible">${HEAD[z]}</svg></g></svg>`; };

  const css = document.createElement('style');
  css.textContent = `
    body:not(.is-home) { --ink: #2b2150; --muted: #6f6790; background: #cfeaff; }
    .sk { position: fixed; inset: 0; z-index: -1; overflow: hidden; pointer-events: none; background: linear-gradient(var(--sky)); }
    body.is-home .sk { display: none; }
    .sk::before { content: ''; position: absolute; left: -10%; right: -10%; top: 17%; height: 46%; background: radial-gradient(closest-side, rgba(255,255,255,.72), rgba(255,255,255,0)); }
    .sk > svg.land { position: absolute; left: 50%; bottom: calc(var(--dock, 120px) - 40px); width: max(100%, 390px); height: auto; transform: translateX(-50%); display: block; }
    .sk .cl { position: absolute; width: 104px; opacity: .92; animation: skCl 44s linear infinite; will-change: transform; }
    .sk .cl.b { width: 70px; opacity: .7; animation-duration: 66s; animation-delay: -30s; }
    @keyframes skCl { from { transform: translateX(-130px); } to { transform: translateX(calc(100vw + 40px)); } }
    .sk-hero { position: absolute; left: max(14px, calc(50% - 178px)); bottom: calc(var(--dock, 120px) + 8px); width: 88px; transform-origin: 50% 100%; animation: skIdle 2.600s ease-in-out infinite; }
    .sk-hero svg { display: block; width: 100%; overflow: visible; }
    .sk-sh { position: absolute; left: 50%; bottom: 2px; width: 62px; height: 11px; margin-left: -31px; border-radius: 50%; background: rgba(20,50,40,.22); }
    .sk-hd { transform-origin: 50px 74px; animation: skHd 5.200s ease-in-out infinite; }
    .sk-al { transform-origin: 34px 78px; } .sk-ar { transform-origin: 66px 78px; }
    .sk-hero.joy { animation: skJoy .62s cubic-bezier(.3,.6,.4,1) 3; }
    .sk-hero.joy .sk-al { animation: skAl .31s ease-in-out 6 alternate both; } .sk-hero.joy .sk-ar { animation: skAr .31s ease-in-out 6 alternate both; }
    .sk-hero.won .sk-al { transform: rotate(128deg); } .sk-hero.won .sk-ar { transform: rotate(-128deg); }
    .sk-eye { animation: skBlink 4.200s linear infinite; }
    @keyframes skBlink { 0%, 94%, 100% { transform: scaleY(1); } 97% { transform: scaleY(.1); } }
    @keyframes skIdle { 50% { transform: scale(1.020, .975); } }
    @keyframes skHd { 0%, 58%, 100% { transform: rotate(0); } 68%, 80% { transform: rotate(6deg); } }
    @keyframes skJoy { 0%, 100% { transform: scale(1.080, .90); } 45% { transform: translateY(-38px) scale(.95, 1.070); } }
    @keyframes skAl { from { transform: rotate(108deg); } to { transform: rotate(146deg); } }
    @keyframes skAr { from { transform: rotate(-108deg); } to { transform: rotate(-146deg); } }

    /* шапка: одна строка кнопок + полоска, без служебных надписей */
    .home-btn, .snd-ctl .snd-btn { background: #fff3d6 !important; color: #5a3512 !important; border: 3px solid #5a3512 !important; box-shadow: 0 4px 0 #5a3512 !important; }
    body:not(.is-home) .stats { flex: none !important; }
    .stats > span, .lvl-up { display: none !important; }
    .pg-track { height: 30px; border-color: #5a3512; border-radius: 99px; background: #fff3d6; box-shadow: 0 4px 0 #5a3512; }
    .pg-scene { clip-path: inset(0 100% 0 0 round 99px); }
    .pg-track::before { border-radius: 99px; }
    .pg-goal { display: none; }
    .sk-cnt { position: absolute; inset: 0; z-index: 5; display: grid; place-items: center; font-weight: 900; font-size: .9rem; color: #5a3512; text-shadow: 0 0 3px #fff3d6, 0 0 3px #fff3d6, 0 0 5px #fff3d6; pointer-events: none; }
    .pgbar #skip, .pg-lamp { background: #fff3d6; border: 3px solid #5a3512; border-radius: 50%; color: #5a3512; box-shadow: 0 3px 0 #5a3512; }
    .pgbar #skip svg, .pg-lamp svg { width: 22px; height: 22px; }

    /* панель инструментов: то же дерево и те же круглые плитки, что в меню */
    @media (max-width: 900px) {
      .toolbar { left: 0; right: 0; bottom: 0; translate: none; max-width: none; justify-content: center; flex-wrap: wrap; gap: 8px 10px; padding: 14px 10px max(14px, env(safe-area-inset-bottom)); border: 0; border-top: 4px solid #5b2a10; border-radius: 0; background: linear-gradient(#b5602a, #8a4119); box-shadow: inset 0 4px 0 rgba(255,214,150,.4); backdrop-filter: none; }
      .toolbar .tool, .toolbar.df9 .tool { width: 62px; padding: 0; gap: 5px; color: #ffe9c4; font-size: .66rem; background: none; box-shadow: none; }
      .toolbar .tool svg, .toolbar.df9 .tool svg { box-sizing: border-box; width: 58px; height: 58px; padding: 10px; border-radius: 50%; background: radial-gradient(circle at 50% 32%, #fffaf0, #ffe3a8); box-shadow: 0 0 0 3px #5b2a10, 0 5px 0 3px #4a210c; transition: transform .16s cubic-bezier(.3,1.700,.5,1), box-shadow .16s; }
      .toolbar .tool.on svg { transform: translateY(-7px) scale(1.080); background: radial-gradient(circle at 50% 32%, #fff, #ffd23f); box-shadow: 0 0 0 4px #fff, 0 0 22px 6px rgba(255,220,90,.75), 0 8px 0 3px #4a210c; }
      .toolbar .tool span, .toolbar.df9 .tool span { font-size: .66rem; margin-top: 3px; }
      .toolbar.sk5 .tool { width: 56px; } .toolbar.sk5 .tool svg { width: 52px; height: 52px; padding: 9px; }
      .toolbar.skn { padding-top: 12px; } .toolbar.skn .tool { width: 56px; } .toolbar.skn .tool svg { width: 48px; height: 48px; padding: 8px; }
      .toolbar.skn .tool span { display: none; }
      .toolbar.skn { gap: 11px 12px; }
      .toolbar.sk4 { padding-left: calc(50% - 142px); padding-right: calc(50% - 142px); }
      body.co-lift .toolbar { transform: none; padding-bottom: 74px; }
      .stage { padding-bottom: 215px; }
    }
    @media (max-width: 900px) and (max-height: 720px) { .stage { padding-bottom: calc(var(--dock, 120px) + 4px); } .sk-hero { width: 70px; } .after { gap: 9px; min-height: 6.2rem; } }

    .btn { background: linear-gradient(#ffd84a, #ffb01f); color: #5a3512; border: 3px solid #5a3512; box-shadow: 0 5px 0 #5a3512; padding: 11px 26px; }
    .btn:hover { background: linear-gradient(#ffe06a, #ffba35); box-shadow: 0 5px 0 #5a3512; transform: none; }
    .btn:active { transform: translateY(4px); box-shadow: 0 1px 0 #5a3512; }
    .after.show .btn { animation: skBtn 1.300s ease-in-out .7s infinite; }
    @keyframes skBtn { 50% { scale: 1.050; } }
    .result { font-size: 1.7rem; font-weight: 900; color: #15803d; text-shadow: 0 2px 0 #fff; }
    .bar { background: var(--ink); height: .1em; }
    @media (prefers-reduced-motion: reduce) { .sk *, .after.show .btn { animation: none !important; } }
  `;
  document.head.append(css);

  const CLOUD = '<svg viewBox="0 0 120 60"><path d="M22 56 Q2 56 5 40 Q8 26 24 30 Q28 8 52 12 Q68 -4 86 14 Q108 12 108 32 Q120 36 116 47 Q113 56 100 56Z" fill="#fff"/></svg>';
  const sk = document.createElement('div');
  sk.className = 'sk';
  sk.innerHTML = `<div class="cl" style="top:15%">${CLOUD}</div><div class="cl b" style="top:49%">${CLOUD}</div><svg class="land" viewBox="0 0 390 300" preserveAspectRatio="xMidYMax meet" aria-hidden="true"></svg><div class="sk-hero"><i class="sk-sh"></i><span></span></div>`;
  document.body.prepend(sk);
  const land = sk.querySelector('.land'), hr = sk.querySelector('.sk-hero'), body = hr.querySelector('span');

  let world = '';
  function paint(id) {
    const w = WORLD[id] || 'mount';
    if (w === world) return;
    world = w;
    const p = PAL[w];
    sk.style.setProperty('--sky', p.sky);
    land.innerHTML = `<g opacity=".8">${FAR[w](p.far)}</g>${S(p.hill, 'M-10 300 V214 Q80 176 190 206 Q300 232 400 190 V300Z')}${S(p.grass, 'M-10 300 V240 Q110 212 230 236 Q320 250 400 232 V300Z')}${S(p.deep, 'M-10 300 V276 Q120 256 240 274 Q330 284 400 270 V300Z')}${DECO[p.deco](p.hill === '#9edc8a' ? '#3fae5d' : p.grass, p.deep)}`;
  }

  /* счётчик на полоске и стадия героя берутся из готовой полоски прогресса */
  const cnt = document.createElement('span');
  cnt.className = 'sk-cnt';
  const track = document.querySelector('.pg-track'), solved = document.getElementById('solved');
  if (track) track.append(cnt);
  let zone = -1;
  function stats() {
    const n = parseInt(solved.textContent, 10) || 0, all = MG.stepsNow ? MG.stepsNow() : 8;
    cnt.textContent = `${Math.min(n, all)} / ${all}`;
    const z = Math.min(3, Math.floor(n * 4 / all));
    if (z !== zone) { zone = z; body.innerHTML = hero(z); }
  }
  new MutationObserver(stats).observe(solved, { childList: true, characterData: true, subtree: true });

  const bar = document.querySelector('.toolbar');
  const fit = () => { if (!bar) return; const n = bar.querySelectorAll('.tool').length; bar.classList.toggle('sk5', n === 5 || n === 6); bar.classList.toggle('skn', n > 6); bar.classList.toggle('sk4', n === 7 || n === 8); };
  if (bar) new MutationObserver(fit).observe(bar, { childList: true });

  /* земля всегда стоит на верхнем крае панели */
  if (bar && window.ResizeObserver) new ResizeObserver(() => { const r = bar.getBoundingClientRect(); if (r.height && r.width >= innerWidth - 2) document.body.style.setProperty('--dock', `${Math.round(r.height)}px`); }).observe(bar, { box: 'border-box' });

  /* радость героя: общий признак «решено» во всех режимах — .after.show */
  const mo = new MutationObserver((l) => l.forEach(({ target: t }) => {
    if (t.closest('[hidden]')) return;
    const on = t.classList.contains('show');
    if (on === hr.classList.contains('won')) return;
    hr.classList.toggle('won', on); hr.classList.toggle('joy', on);
  }));
  document.querySelectorAll('.after').forEach((a) => mo.observe(a, { attributes: true, attributeFilter: ['class'] }));

  const go = MG.go;
  const enter = (id) => { hr.classList.remove('won', 'joy'); paint(id); stats(); fit(); };
  MG.go = (id) => { go(id); enter(id); };
  enter(location.hash.slice(1));
})();
