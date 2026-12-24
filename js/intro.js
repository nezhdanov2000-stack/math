/* Заставка при запуске игры. Полная (один раз, на первом запуске): ящик с инструментами срывается с крюка, разбивается об остров, инструменты
 * вылетают и собирают карту: гарпун притягивает левый остров, кувалда забивает правый, поршни сжимают
 * всё вместе, луч превращает ночь в день — и камера останавливается ровно на настоящем меню.
 * Короткая (все следующие запуски, около 2 с, сама, без касания): ночь, луч, рассвет, инструменты
 * ныряют в ящик. В ней видны только те острова, которые ребёнок уже присоединил.
 * Касание во время заставки её пропускает.
 *   MG.intro.launch()     — при запуске: сама выбирает полную или короткую (зовёт index.html)
 *   MG.intro.play(short)  — показать (полная ждёт касания: на iPhone без него нет звука)
 *   MG.intro.draw(t)   — нарисовать кадр t секунд после касания (для проверок)
 * Картинки берутся из самого меню (острова) и из MG.tools.icon (инструменты): отдельной графики,
 * кроме ящика, нет. Рисуем на canvas: острова один раз превращаются в картинки, дальше двигаем их.
 * Времена привязаны к долям «Титанов» (105 ударов в минуту): музыка вступает в момент удара ящика.
 */
(() => {
  'use strict';
  const MG = window.MG, home = document.getElementById('home');
  const BEAT = 60 / 105;
  const I = 1.05,                       // ящик разбился
    J1 = I + 4 * BEAT,                  // встал левый остров
    J2 = I + 6 * BEAT,                  // правый
    J3 = I + 8 * BEAT,                  // поршни сжали, луч
    E = J3 + 4 * BEAT;                  // приехали в меню
  const FIRE = J1 - 0.62, HOOK = J1 - 0.44, HIT = J2 - 0.07, RAY = J3 + 0.2;

  const { sin, cos, PI, min, max, abs, exp, hypot, atan2 } = Math;
  const cl = (v, a = 0, b = 1) => min(b, max(a, v));
  const seg = (t, a, b) => cl((t - a) / (b - a));
  const mix = (a, b, p) => a + (b - a) * p;
  const eOut = (p) => 1 - (1 - p) ** 3, eIn = (p) => p * p * p, eIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - ((2 - 2 * p) ** 3) / 2);
  const eBack = (p) => 1 + 2.6 * (p - 1) ** 3 + 1.6 * (p - 1) ** 2;
  const rnd = (i) => { const s = sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- картинки ---------- */
  function raster(svg, w, h, x = 0, y = 0) {      // w, h — в единицах сцены; r — точек на единицу
    return (r) => new Promise((res, rej) => {
      const im = new Image(), W = Math.round(w * r), H = Math.round(h * r);
      const url = URL.createObjectURL(new Blob([svg(W, H)], { type: 'image/svg+xml' }));
      im.onload = () => {
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        c.getContext('2d').drawImage(im, 0, 0, W, H);
        URL.revokeObjectURL(url); res({ c, x, y, w, h });
      };
      im.onerror = rej; im.src = url;
    });
  }
  const XN = 'xmlns="http://www.w3.org/2000/svg"';
  const iconSvg = (id) => raster((W, H) => MG.tools.icon(id).replace('<svg ', `<svg ${XN} width="${W}" height="${H}" `), 48, 48);

  /* слой острова из меню: оставляем только нужные группы рисунка */
  function cssFor(svg) {
    const used = new Set([...svg.querySelectorAll('[class]')].flatMap((e) => [...e.classList]));
    let out = '';
    for (const st of document.querySelectorAll('style')) for (const r of st.sheet.cssRules) {
      if (r.selectorText && !/#|>|sx-|hm-/.test(r.selectorText) && (r.selectorText.match(/\.[\w-]+/g) || []).some((c) => used.has(c.slice(1)))) out += r.cssText;
    }
    return `${out} *{animation:none!important}`;
  }
  function islandLayer(src, css, box, keep) {
    const s = src.cloneNode(true), [x, y, w, h] = box;
    s.querySelectorAll('.sx-fx, .sx-pill, .sx-tap, .sx-glow, .sx-spk, .sx-fog, .sx-crumbs').forEach((e) => e.remove());
    s.querySelectorAll('.sx-part').forEach((e) => { e.removeAttribute('style'); e.classList.remove('hid', 'on'); });
    keep(s);
    s.removeAttribute('class');
    s.setAttribute('viewBox', box.join(' '));
    const st = document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = css; s.prepend(st);
    return raster((W, H) => { s.setAttribute('width', W); s.setAttribute('height', H); return new XMLSerializer().serializeToString(s); }, w, h, x, y);
  }

  /* ящик: целый и по кускам (рисунок 240×190, центр 120,100) */
  const LN = 'stroke="#1d3a66" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"';
  const BODY = `<rect x="18" y="82" width="204" height="96" rx="12" fill="#4e86c8" ${LN}/><path d="M24 154 H216 V166 Q216 172 208 172 H32 Q24 172 24 166Z" fill="#1d3a66" opacity=".28"/><path d="M34 96 V146" stroke="#a9d0ff" stroke-width="7" stroke-linecap="round" opacity=".75"/><g fill="#ffd24a" stroke="#1d3a66" stroke-width="4"><path d="M18 150 V166 Q18 178 30 178 H48Z"/><path d="M222 150 V166 Q222 178 210 178 H192Z"/></g>`;
  const LID = `<path d="M82 46 V32 Q82 14 100 14 H140 Q158 14 158 32 V46" fill="none" stroke="#1d3a66" stroke-width="17" stroke-linecap="round"/><path d="M82 46 V32 Q82 14 100 14 H140 Q158 14 158 32 V46" fill="none" stroke="#ffd24a" stroke-width="7" stroke-linecap="round"/><path d="M12 86 L26 54 Q30 46 40 46 H200 Q210 46 214 54 L228 86Z" fill="#6aa2e4" ${LN}/><path d="M40 57 H150" stroke="#cfe5ff" stroke-width="6" stroke-linecap="round" opacity=".8"/>`;
  const LATCH = `<rect x="101" y="74" width="38" height="36" rx="7" fill="#ffd24a" ${LN}/><circle cx="120" cy="89" r="5" fill="#1d3a66"/><path d="M120 90 V100" stroke="#1d3a66" stroke-width="5" stroke-linecap="round"/>`;
  const cutBody = (d, id) => `<defs><clipPath id="${id}"><path d="${d}"/></clipPath></defs><g clip-path="url(#${id})">${BODY}</g><path d="${d}" fill="none" stroke="#1d3a66" stroke-width="0"/>`;
  const CUTS = ['M0 70 H78 L64 100 L90 122 L70 150 L86 190 H0Z', 'M78 70 H160 L172 104 L146 126 L166 152 L150 190 H86 L70 150 L90 122 L64 100Z', 'M160 70 H240 V190 H150 L166 152 L146 126 L172 104Z'];
  const boxSvg = (inner) => raster((W, H) => `<svg ${XN} width="${W}" height="${H}" viewBox="0 0 240 190">${inner}</svg>`, 240, 190);
  const EDGE = ['M78 82 L64 100 L90 122 L70 150 L80 178', 'M160 82 L172 104 L146 126 L166 152 L155 178'];
  const edge = (...k) => k.map((i) => `<path d="${EDGE[i]}" fill="none" ${LN}/>`).join('');

  const puff = (fill, line) => raster((W, H) => `<svg ${XN} width="${W}" height="${H}" viewBox="-70 -56 140 66"><path d="M-46 0 Q-62 0 -58 -14 Q-54 -26 -40 -22 Q-36 -42 -14 -38 Q-2 -54 18 -40 Q40 -44 42 -22 Q62 -20 58 -4 Q56 4 44 4Z" fill="${fill}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/></svg>`, 140, 66);
  function glow(rgb) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.35, `rgba(${rgb},.45)`); r.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return c;
  }

  /* инструменты: где висят в замедлении (доли экрана), размер (доля ширины), поворот */
  const TOOLS = [
    ['heli', 0.76, 0.07, 0.30, -0.3], ['tnt', 0.45, 0.08, 0.22, 0.7], ['bolt', 0.13, 0.12, 0.27, -0.5], ['rocket', 0.55, 0.25, 0.26, -0.6],
    ['teeth', 0.05, 0.31, 0.17, 0.4], ['fan', 0.93, 0.60, 0.21, 0.5], ['conveyor', 0.72, 0.60, 0.19, -0.4], ['burger', 0.10, 0.62, 0.25, -0.3],
    ['glove', 0.33, 0.62, 0.17, 0.9], ['press', 0.92, 0.23, 0.24, 0.5], ['joker', 0.83, 0.42, 0.34, 0.35], ['axe', 0.24, 0.25, 0.30, -0.9], ['hammer', 0.32, 0.43, 0.64, -0.25],
  ];

  let S = null, loaded = '';                        // все картинки и для чего они загружены
  let short = false, own = [];                      // короткая заставка; own — присоединённые куски карты
  const SEEN = 'mg.intro.seen', S0 = J3 + 0.05, SPEED = 1.2;
  const attached = () => [...home.querySelectorAll('.sx-sec[data-s="0"] .sx-part.on')].map((e) => +e.dataset.k);
  const want = () => (short ? `short ${own}` : 'full');
  async function load() {
    const src = home.querySelector('.sx-sec[data-s="0"] .sx-art'), css = cssFor(src), out = {};
    const parts = (s, k, own) => { s.querySelectorAll('.sx-ground, .sx-base').forEach((e) => e.remove()); s.querySelectorAll('.sx-part').forEach((e) => { if (+e.dataset.k !== k) e.remove(); }); if (!own) s.querySelectorAll('.sx-own').forEach((e) => e.remove()); };
    const ground = (on) => (s) => { s.querySelectorAll('.sx-part, .sx-base').forEach((e) => e.remove()); s.querySelectorAll('.sx-m').forEach((e) => { if (on.includes(+e.dataset.k)) e.style.display = ''; else e.remove(); }); };
    const noBeam = (s) => s.querySelectorAll('g[mask], .bm-pool, .bm-sp').forEach((e) => e.remove());
    const P = [[520, 200, 320, 320], [40, 300, 360, 340], [590, 300, 380, 340]], G = [60, 380, 890, 260];
    const jobs = short ? { g: islandLayer(src, css, G, ground(own)) } : {
      g0: islandLayer(src, css, G, ground([])), g1: islandLayer(src, css, G, ground([1])), g2: islandLayer(src, css, G, ground([1, 2])), g3: islandLayer(src, css, G, ground([0, 1, 2])),
      boxAll: boxSvg(BODY + LID + LATCH), b0: boxSvg(cutBody(CUTS[0], 'a') + edge(0)), b1: boxSvg(cutBody(CUTS[1], 'b') + edge(0, 1)), b2: boxSvg(cutBody(CUTS[2], 'c') + edge(1)), lid: boxSvg(LID), latch: boxSvg(LATCH),
    };
    Object.assign(jobs, {
      base: islandLayer(src, css, [230, 150, 560, 420], (s) => s.querySelectorAll('.sx-ground, .sx-part').forEach((e) => e.remove())),
      beam: islandLayer(src, css, [600, -10, 160, 440], (s) => { parts(s, 0, false); s.querySelectorAll('.sx-part g[transform], .bm-sp').forEach((e) => { if (!e.closest('g[mask]')) e.remove(); }); }),
      cloud: puff('#ffffff', '#c9d6ec'), cloud2: puff('#dfe6f8', '#b9c6e4'),
    });
    [0, 1, 2].forEach((k) => {
      if (short && !own.includes(k)) return;
      if (!short) jobs[`own${k}`] = islandLayer(src, css, P[k], (s) => { parts(s, k, true); noBeam(s); });
      jobs[`art${k}`] = islandLayer(src, css, P[k], (s) => { parts(s, k, false); noBeam(s); });
    });
    const res = min(2, devicePixelRatio || 1);
    await Promise.all(Object.entries(jobs).map(async ([n, f]) => { out[n] = await f(n[0] === 'b' && n !== 'base' && n !== 'beam' || n === 'lid' || n === 'latch' ? 1.4 * res : n.startsWith('cloud') ? 2.2 * res : 0.8 * res); }));
    await Promise.all([...TOOLS.map((q) => q[0]), 'claw', 'harpoon'].map(async (id) => { out[id] = await iconSvg(id)(id === 'hammer' ? 5.5 * res : 3 * res); }));
    out.gold = glow('255,214,110'); out.vio = glow('190,160,255'); out.white = glow('255,255,255'); out.fog = glow('150,165,225');
    S = out; loaded = want();
  }

  /* ---------- сцена ---------- */
  let cv, g, W, H, D, k, cx0, cy0, dockX, dockY, cam = { x: 0, y: 0, z: 1 };
  function measure() {
    D = min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * D; cv.height = H * D;
    const st = home.querySelector('.sx-sec[data-s="0"] .sx-stage').getBoundingClientRect();
    k = st.width / 1000; cx0 = (W / 2 - st.left) / k; cy0 = 50 + (H / 2 - st.top) / k;
    const ic = home.querySelector('.hm-dock [data-tab="tools"]'), dk = home.querySelector('.hm-dock').offsetHeight;
    dockX = ic.offsetLeft + ic.offsetWidth / 2; dockY = H - dk + 24;
  }
  const X = (x) => W / 2 + (x - cam.x) * k * cam.z, Y = (y) => H / 2 + (y - cam.y) * k * cam.z;
  const world = () => { const s = k * cam.z * D; g.setTransform(s, 0, 0, s, (W / 2 - cam.x * k * cam.z) * D, (H / 2 - cam.y * k * cam.z) * D); };
  const screen = () => g.setTransform(D, 0, 0, D, 0, 0);
  const put = (s) => g.drawImage(s.c, s.x, s.y, s.w, s.h);
  function sprite(s, x, y, w, rot = 0, a = 1) {      // по центру, w — ширина
    if (a <= 0) return;
    g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha *= a;
    const h = w * s.h / s.w; g.drawImage(s.c, -w / 2, -h / 2, w, h); g.restore();
  }
  function light(im, x, y, r, a) { if (a <= 0) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = min(1, a); g.drawImage(im, x - r, y - r, 2 * r, 2 * r); g.restore(); }

  /* камера: точки [t, x, y, zoom]; удары трясут её отдельно */
  function camera(t) {
    const boxY = boxAt(t);
    let x = 500, y, z;
    if (t < I) { y = mix(boxY + 45, 420, eIO(seg(t, I - 0.3, I))); z = mix(1.5, 1.42, seg(t, 0.25, I)); }
    else {
      const K = [[I, 500, 420, 1.42], [I + 1.55, 500, 370, 1.6], [J1 - 0.5, 320, 440, 1.42], [J1, 345, 440, 1.5], [J2 - 0.5, 700, 420, 1.36], [J2, 715, 440, 1.5], [J3 - 0.35, 500, 420, 0.86], [J3, 500, 420, 0.92], [J3 + 0.32, 540, 390, 1.2], [E - 0.75, cx0, cy0, 0.94], [E - 0.1, cx0, cy0, 1], [E + 9, cx0, cy0, 1]];
      let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
      const a = K[i], b = K[i + 1], p = eIO(seg(t, a[0], b[0]));
      x = mix(a[1], b[1], p); y = mix(a[2], b[2], p); z = mix(a[3], b[3], p);
    }
    if (!calm) for (const [at, pw] of short ? [[RAY, 16]] : [[I, 34], [J1, 17], [HIT, 26], [J3, 24], [RAY, 16]]) if (t > at && t < at + 0.7) {
      const d = t - at, q = pw * exp(-6.5 * d); x += q * sin(d * 71 + pw); y += q * cos(d * 83);
    }
    cam = { x, y, z };
  }
  const TOP = -620, GROUND = 498;
  function boxAt(t) {
    if (t < 0.26) return TOP;
    return TOP + (GROUND - 62 - TOP) * min(1, ((t - 0.26) / (I - 0.26)) ** 2.1);
  }
  /* остров проседает от каждого удара и пружинит обратно */
  const dip = (t) => (short ? [[RAY, 14]] : [[I, 46], [J1, 9], [HIT, 30], [J3, 14]]).reduce((s, [at, a]) => (t > at ? s + a * exp(-4.2 * (t - at)) * sin(11 * (t - at)) : s), 0);

  function offs(t) {                                 // сдвиги кусков: [x, y, поворот, сжатие по высоте]
    const o = [[0, -760, 0, 1], [-520, 90, 0, 1], [70, -640, 0, 1]];
    /* левый: выплывает из тумана, гарпун дёргает его к берегу */
    if (t >= J1) o[1] = [0, 0, 0, 1 - 0.16 * exp(-7 * (t - J1)) * cos(24 * (t - J1))];
    else { const p = eOut(seg(t, I + 1.2, HOOK)), q = eIn(seg(t, HOOK + 0.03, J1)); o[1] = [mix(mix(-560, -270, p), 0, q), mix(mix(150, 46, p), 0, q), mix(-0.07, 0, q) - 0.05 * sin(PI * seg(t, HOOK, J1)), 1]; }
    /* правый: висит над своим местом, кувалда вбивает его сверху */
    if (t >= HIT) { const d = t - HIT, q = min(1, d / 0.07); o[2] = [mix(26, 0, q), mix(-150, 0, q), 0, 1 - 0.42 * exp(-6 * d) * cos(19 * d)]; }
    else { const p = eOut(seg(t, J1 - 0.35, HIT - 0.2)); o[2] = [mix(210, 26, p), mix(-720, -150, p), 0.12 * sin(t * 5) * (1 - 0.5 * p), 1]; }
    /* задний: опускается сверху, встаёт в момент сжатия */
    if (t >= J3) o[0] = [0, 0, 0, 1 - 0.14 * exp(-7 * (t - J3)) * cos(22 * (t - J3))];
    else { const p = eOut(seg(t, J2 - 0.1, J3 - 0.2)), q = eIn(seg(t, J3 - 0.2, J3)); o[0] = [mix(mix(130, 40, p), 0, q), mix(mix(-820, -170, p), 0, q), mix(0.1, 0, p), 1]; }
    return o;
  }
  const CX = [[680, 404], [226, 524], [778, 518]];   // центры кусков на карте (как в SECTIONS)
  function island(t) {
    if (short) {
      g.save(); g.translate(0, dip(t)); put(S.g); if (own.includes(0)) { put(S.art0); if (t > RAY) beam(t); }
      put(S.base); if (own.includes(1)) put(S.art1); if (own.includes(2)) put(S.art2); g.restore(); return;
    }
    const o = offs(t), n = t >= J3 ? 3 : t >= HIT + 0.07 ? 2 : t >= J1 ? 1 : 0, on = [n > 2, n > 0, n > 1];
    const sq = t > J3 - 0.12 ? (t < J3 ? seg(t, J3 - 0.12, J3) : exp(-5 * (t - J3)) * cos(17 * (t - J3))) : 0;   // сжатие поршнями
    g.save(); g.translate(500, 520 + dip(t)); g.scale(1 - 0.1 * sq, 1 + 0.12 * sq); g.translate(-500, -520);
    const part = (i) => {
      const [x, y, r, s] = o[i], [px, py] = CX[i];
      g.save(); g.translate(px + x, py + y + 60); g.rotate(r); g.scale(1 + (1 - s) * 0.4, s); g.translate(-px, -py - 60);
      put(S[(on[i] ? 'art' : 'own') + i]); g.restore();
    };
    put(S[`g${n}`]); if (t > J2 - 0.2) part(0);
    if (t > RAY) beam(t);
    put(S.base); part(1); if (t > J1 - 0.4) part(2);
    g.restore();
  }
  function beam(t) {
    const p = eOut(seg(t, RAY, RAY + 0.16)), s = S.beam, h = s.h * p;
    g.drawImage(s.c, 0, s.c.height * (1 - p), s.c.width, max(1, s.c.height * p), s.x, s.y + s.h - h, s.w, h);
  }

  function clouds(t, front) {
    const L = front ? [[90, 690, 420, 1.25], [900, 700, 460, 1.3], [470, 760, 520, 1.4], [-60, 560, 330, 1.2], [1070, 540, 340, 1.2]] : [[250, 330, 240, 0.7], [790, 260, 260, 0.75], [60, 470, 300, 0.85], [950, 450, 320, 0.85]];
    const out = eIO(seg(t, J3 + 0.1, J3 + 1.3));
    L.forEach(([x, y, w, d], i) => {
      const side = x < 500 ? -1 : 1, drift = 14 * sin(t * 0.8 + i * 2), a = 1 - seg(out, 0.6, 1);
      const push = (t > I ? 90 * eOut(seg(t, I, I + 0.4)) : 0) + (front ? 700 : 500) * out;
      const px = cam.x + (x - cam.x) * d + side * push + drift, py = cam.y + (y - cam.y) * d;
      sprite(S[i % 2 ? 'cloud2' : 'cloud'], px, py, w, 0, a * (front ? 0.97 : 0.8));
    });
  }
  /* облака, сквозь которые падает ящик */
  const FALL = Array.from({ length: 16 }, (_, i) => [(i % 2 ? 1 : -1) * (120 + 330 * rnd(i)), TOP - 330 + i * 62, 170 + 230 * rnd(i + 40), 0.65 + 1.1 * rnd(i + 80)]);

  /* откуда бьёт луч: с фиолетового острова, а пока его нет — из-за вершины горы */
  const rayAt = () => (short && !own.includes(0) ? [500, 250] : [680, 402]);
  function night(t) {
    const [rx, ry] = rayAt();
    const r = t < RAY ? 0 : eIn(seg(t, RAY, RAY + 1.0) * 0.98 + 0.02) * hypot(W, H) * 1.7 + 40 * seg(t, RAY, RAY + 0.1);
    return { r, x: X(rx), y: Y(ry - 72) };
  }
  function nightFill(n, a, top, bot) {
    if (n.r <= 0) { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, `rgba(${top},${a})`); q.addColorStop(1, `rgba(${bot},${a})`); g.fillStyle = q; } else {
      const q = g.createRadialGradient(n.x, n.y, n.r * 0.72, n.x, n.y, n.r); q.addColorStop(0, `rgba(${bot},0)`); q.addColorStop(1, `rgba(${top},${a})`); g.fillStyle = q;
    }
    g.fillRect(0, 0, W, H);
  }

  function star(x, y, r, rot, fill) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(r / 14, r / 14); g.beginPath();
    [[0, -14], [4, -4], [14, 0], [4, 4], [0, 14], [-4, 4], [-14, 0], [-4, -4]].forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b)));
    g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = '#c98a0a'; g.lineWidth = 2; g.stroke(); g.restore();
  }
  /* удар: вспышка, кольцо, пыль, камни, звёзды */
  function burst(t, at, x, y, pw, stars) {
    const d = t - at; if (d < 0 || d > 1.5) return;
    if (!calm) light(S.gold, x, y, (170 + 260 * eOut(cl(d / 0.4))) * pw, 1.1 * exp(-6 * d));
    if (d < 0.6) { g.save(); g.globalAlpha = (1 - d / 0.6) ** 1.5; g.strokeStyle = '#ffe9a8'; g.lineWidth = 22 * pw * (1 - d / 0.6) + 2; g.beginPath(); g.ellipse(x, y, 420 * pw * eOut(d / 0.6), 135 * pw * eOut(d / 0.6), 0, 0, 7); g.stroke(); g.restore(); }
    for (let i = 0; i < 18; i++) {
      const a = PI * (i / 17), q = eOut(cl(d / (0.8 + 0.5 * rnd(i + at)))), al = 1 - cl(d / (0.8 + 0.5 * rnd(i + at)));
      if (al <= 0) continue;
      g.globalAlpha = al * 0.95; g.fillStyle = i % 2 ? '#efe2c9' : '#d6c19b';
      g.beginPath(); g.arc(x + cos(a) * 300 * pw * q * (0.6 + rnd(i) * 0.6), y - sin(a) * 90 * pw * q * rnd(i + 5) + 6, (14 + 26 * rnd(i + 9)) * pw * (0.5 + q), 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 12; i++) {
      const a = -PI * (0.08 + 0.84 * rnd(i + 20 + at)), v = (520 + 620 * rnd(i + 31)) * pw, px = x + cos(a) * v * d, py = y + sin(a) * v * d + 1500 * d * d;
      const r = (8 + 14 * rnd(i + 44)) * pw; if (d > 1.1) continue;
      g.save(); g.translate(px, py); g.rotate(d * 9 * (rnd(i) - 0.5)); g.beginPath(); g.moveTo(-r, -r * 0.3); g.lineTo(-r * 0.2, -r); g.lineTo(r, -r * 0.5); g.lineTo(r * 0.7, r * 0.8); g.lineTo(-r * 0.6, r * 0.7); g.closePath();
      g.fillStyle = i % 3 ? '#7a6049' : '#78c158'; g.fill(); g.strokeStyle = '#33271d'; g.lineWidth = 3; g.stroke(); g.restore();
    }
    if (stars) for (let i = 0; i < stars; i++) {
      const a = 2 * PI * i / stars + at, q = eOut(cl(d / 1.1)), al = 1 - seg(d, 0.6, 1.1); if (al <= 0) continue;
      g.globalAlpha = al; star(x + cos(a) * (180 + 260 * rnd(i)) * pw * q, y - 40 + sin(a) * (150 + 220 * rnd(i + 3)) * pw * q, 9 + 15 * rnd(i + 7), d * 4, i % 3 ? '#ffe27a' : '#fff'); g.globalAlpha = 1;
    }
  }

  /* взрыв ящика: резкий вылет, замедление (инструменты висят перед камерой), снова резко мимо камеры */
  const fly = (d) => (d < 0.2 ? 0.8 * eOut(d / 0.2) : d < 1.35 ? 0.8 + 0.24 * ((d - 0.2) / 1.15) : 1.04 + 1.9 * eIn(cl((d - 1.35) / 0.42)));
  function debris(t) {
    const d = t - I; if (d < 0 || d > 1.8) return;
    const p = fly(d), bx = X(500), by = Y(GROUND - 60), U = min(W, H * 0.62);
    const B = [['b0', -0.52, -0.02, 0.5, -1.5], ['b1', 0.04, 0.17, 0.42, 0.7], ['b2', 0.55, 0.02, 0.5, 1.7], ['lid', 0.24, -0.86, 0.62, 2.2], ['latch', -0.16, -0.24, 0.6, -3]];
    B.forEach(([n, x, y, w, r]) => sprite(S[n], bx + x * U * p, by + y * U * p, U * w * (0.75 + 0.45 * p), r * p * 0.75));
    TOOLS.forEach(([id, x, y, w, r], i) => {
      const tx = W / 2 + (x - 0.5) * U * 1.02, ty = H * y;
      sprite(S[id], bx + (tx - bx) * p, by + (ty - by) * p, U * w * (0.12 + 0.88 * p ** 1.6), r + (p - 0.9) * (i % 2 ? 2.4 : -2.1));
    });
    for (let i = 0; i < 26; i++) {                   // искры, тоже застывают
      const a = 2 * PI * rnd(i + 3), q = p * (0.35 + 0.75 * rnd(i + 60)) * U;
      star(bx + cos(a) * q, by - 0.35 * U * p + sin(a) * q * 1.1, 3 + 7 * rnd(i + 90), i + p * 3, i % 3 ? '#ffe27a' : '#fff');
    }
  }

  function harpoon(t) {
    const a = eBack(seg(t, I + 1.45, I + 1.72)), out = seg(t, J1 + 0.1, J1 + 0.4); if (t < I + 1.45 || out >= 1) return;
    const kick = t > FIRE ? 46 * exp(-9 * (t - FIRE)) : 0, tug = seg(t, HOOK, J1) * (t < J1 ? 1 : 0);
    const gx = 520 + kick + 20 * tug, gy = 330 + kick * 0.4 + 260 * eIn(out);
    const mx = gx - 118, my = gy - 38, o = offs(t)[1], hx = 226 + o[0] + 80, hy = 524 + o[1] - 8;
    if (t > FIRE && t < J1) {
      const p = seg(t, FIRE, HOOK), ex = mix(mx, hx, p), ey = mix(my, hy, p), sag = 60 * (1 - p) + 26 * sin(PI * p) + (t > HOOK ? 10 * sin((t - HOOK) * 60) * exp(-9 * (t - HOOK)) : 0);
      for (const [w, c] of [[13, '#2b3442'], [6, '#ffd24a']]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo((mx + ex) / 2, (my + ey) / 2 + sag, ex, ey); g.stroke(); }
      g.save(); g.translate(ex, ey); g.rotate(atan2(ey - my, ex - mx)); g.beginPath(); g.moveTo(34, 0); g.lineTo(-10, -22); g.lineTo(-2, 0); g.lineTo(-10, 22); g.closePath(); g.fillStyle = '#e3e9f2'; g.fill(); g.strokeStyle = '#2b3442'; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); g.restore();
      light(S.gold, mx, my, 150, 1.2 * exp(-14 * (t - FIRE)));
    }
    sprite(S.harpoon, gx, gy, 300 * a, -0.12 * tug + kick * 0.004);
  }

  function sledge(t) {
    const a0 = J1 + 0.12; if (t < a0 || t > HIT + 0.75) return;
    const px = 1130, py = 372 + (t > HIT ? 100 * min(1, (t - HIT) / 0.07) : 0), inn = eOut(seg(t, a0, a0 + 0.35)), out = eIn(seg(t, HIT + 0.3, HIT + 0.75));
    /* угол рукояти: 0 — вверх, −90° — головой влево (удар сверху вниз) */
    const up = mix(0.9, 0.42, inn) + 0.22 * eOut(seg(t, HIT - 0.42, HIT - 0.16)), ang = t < HIT ? mix(up, -PI / 2, eIn(seg(t, HIT - 0.16, HIT))) : -PI / 2 + 0.16 * exp(-7 * (t - HIT)) * abs(sin(16 * (t - HIT)));
    const draw = (an, al) => {
      const s = 520 / 48; g.save(); g.globalAlpha = al; g.translate(px + 420 * out + 260 * (1 - inn), py - 160 * out); g.rotate(an); g.scale(s, s); g.translate(-24, -45);
      g.translate(24, 24); g.rotate(-40 * PI / 180); g.translate(-24, -24); g.drawImage(S.hammer.c, 0, 0, 48, 48); g.restore();
    };
    if (t > HIT - 0.16 && t < HIT + 0.03) for (let i = 4; i; i--) draw(mix(up, -PI / 2, eIn(seg(t - i * 0.014, HIT - 0.16, HIT))), 0.1 + 0.05 * (4 - i));
    draw(ang, 1);
  }

  function pistons(t) {
    if (t < J3 - 0.62 || t > J3 + 0.75) return;
    const inn = eOut(seg(t, J3 - 0.62, J3 - 0.2)), push = eIn(seg(t, J3 - 0.12, J3)), back = eIn(seg(t, J3 + 0.12, J3 + 0.6));
    const gap = mix(900, 446, inn) - 42 * push + 700 * back, y = 548, h = 210;
    for (const s of [-1, 1]) {
      g.save(); g.translate(500 + s * gap, y); g.scale(s, 1); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#3b4656';
      const q = g.createLinearGradient(0, -44, 0, 44); q.addColorStop(0, '#8996a8'); q.addColorStop(0.35, '#eef2f7'); q.addColorStop(0.62, '#aab5c4'); q.addColorStop(1, '#6e7a8c');
      g.fillStyle = q; g.fillRect(60, -44, 1200, 88); g.strokeRect(60, -44, 1200, 88);
      g.fillStyle = 'rgba(40,50,66,.3)'; for (let x = 190; x < 1200; x += 150) g.fillRect(x, -41, 12, 82);
      const r = g.createLinearGradient(0, 0, 84, 0); r.addColorStop(0, '#8793a5'); r.addColorStop(0.55, '#d4dbe5'); r.addColorStop(1, '#7b8799');
      g.beginPath(); g.rect(0, -h / 2, 84, h); g.fillStyle = r; g.fill(); g.stroke();
      g.save(); g.beginPath(); g.rect(9, -h / 2 + 12, 26, h - 24); g.fillStyle = '#facc15'; g.fill(); g.clip(); g.fillStyle = '#1d1d1f';
      for (let j = -h; j < h; j += 40) { g.beginPath(); g.moveTo(0, j); g.lineTo(44, j - 36); g.lineTo(44, j - 16); g.lineTo(0, j + 20); g.fill(); }
      g.restore(); g.restore();
    }
  }

  /* финал: инструменты кружат вокруг острова и ныряют в ящик внизу */
  const T0 = J3 + 0.42, plunge = (i) => J3 + 1.2 + i * 0.052, DUR = 0.4;
  function ring(t) {
    if (t < T0) return;
    const U = min(W, H * 0.62);
    TOOLS.forEach(([id, , , w], i) => {
      const p = seg(t, plunge(i), plunge(i) + DUR); if (p >= 1) return;
      const inn = eOut(seg(t, T0 + i * 0.018, T0 + 0.55 + i * 0.018)), a = 2 * PI * i / TOOLS.length + (t - T0) * 1.9;
      const R = mix(2.4, 1, inn), x = W / 2 + cos(a) * U * 0.43 * R, y = H * 0.5 + sin(a) * H * 0.29 * R, sz = U * (0.15 + 0.05 * w) * (1 + 0.16 * sin(a));
      const q = eIn(p) * 0.6 + p * 0.4, mxp = (x + dockX) / 2 + (x < dockX ? -1 : 1) * U * 0.12, myp = min(y, dockY) - H * 0.1;
      const bx = (1 - q) ** 2 * x + 2 * q * (1 - q) * mxp + q * q * dockX, by = (1 - q) ** 2 * y + 2 * q * (1 - q) * myp + q * q * dockY;
      sprite(S[id], bx, by, mix(sz, 20, q), 0.25 * sin(a * 2) + q * 5);
    });
  }

  function draw(t, idle = 0) {
    camera(t);
    screen(); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    const n = night(t), dark = n.r < hypot(W, H) * 1.45;
    if (dark) nightFill({ r: 0 }, 1, '7,10,38', '38,34,92');
    if (dark) for (let i = 0; i < 46; i++) {       // звёзды
      const y = ((rnd(i + 7) * 1.3 * H - cam.y * k * 0.28) % (1.3 * H) + 1.3 * H) % (1.3 * H);
      g.globalAlpha = 0.35 + 0.6 * abs(sin(idle * 1.3 + t + i)); g.fillStyle = '#fff'; const r = 0.7 + 1.1 * rnd(i + 200);
      const v = t < I ? 60 * seg(t, 0.3, I) * (0.4 + rnd(i)) : 0; g.fillRect(rnd(i + 300) * W, y, r * 1.6, r * 1.6 + v);
    }
    g.globalAlpha = 1;
    if (dark && t > I - 0.3) light(S.fog, W / 2, H * 0.72, max(W, H * 0.6), 0.5 * seg(t, I - 0.3, I + 0.5));
    if (dark && n.r > 0) {                             // дыра в ночи: сквозь неё видно настоящее небо меню
      const q = g.createRadialGradient(n.x, n.y, n.r * 0.72, n.x, n.y, n.r); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)');
      g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(0, 0, W, H); g.restore();
    }

    world();
    if (t > I - 0.45) { clouds(t, false); island(t); }
    if (t < I) {
      const y = boxAt(t), shake = t <= 0 ? (() => { const q = idle % 1.7; return q < 0.5 ? 0.055 * sin(q * 46) * (1 - q / 0.5) : 0; })() : 0;
      const sway = t <= 0 ? 0.05 * sin(idle * 1.6) : 0, rise = 700 * eIn(seg(t, 0.12, 0.55));
      light(S.gold, 500, y + 10, 330, t <= 0 ? 0.3 + 0.08 * sin(idle * 3) : 0.3);
      if (t < 0.6) { g.save(); g.translate(500, TOP - 700); g.rotate(sway * 0.35); g.translate(0, 700 - rise); g.strokeStyle = '#1b2333'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, -1000); g.lineTo(0, -235); g.stroke(); sprite(S.claw, 0, -150, 215); g.restore(); }
      if (t > 0.3) { g.save(); g.lineCap = 'round'; g.strokeStyle = '#dbe6ff'; for (let i = 0; i < 9; i++) { g.globalAlpha = 0.5 * seg(t, 0.35, 0.7); g.lineWidth = 3 + 5 * rnd(i); const x = 500 + (i - 4) * 38, L = 520 * seg(t, 0.3, I) * (0.5 + rnd(i + 5)); g.beginPath(); g.moveTo(x, y - 120); g.lineTo(x, y - 120 - L); g.stroke(); } g.restore(); }
      g.save(); g.translate(500, TOP - 700); g.rotate(sway * 0.35); g.translate(0, 700 + y - TOP);
      const st = 1 + 0.16 * seg(t, 0.35, I); g.scale(2 - st, st);
      sprite(S.boxAll, 0, t <= 0 ? -10 * abs(shake) * 18 : 0, 290, shake + (t > 0.26 ? 0.14 * sin((t - 0.26) * 9) : 0)); g.restore();
      FALL.forEach(([x, cy, w, d], i) => { const sy = cam.y + (cy - cam.y) * d; if (abs(sy - cam.y) < 900 / cam.z) sprite(S[i % 3 ? 'cloud2' : 'cloud'], 500 + x * d, sy, w * d, 0, d > 1.2 ? 0.55 : 0.85); });
    }
    if (t > I - 0.45) clouds(t, true);
    screen();
    if (dark) nightFill(n, 0.2, '12,14,60', '22,18,74');

    world();                                         // дальше — то, что светится само и в темноте не тонет
    const [rx, ry] = rayAt();
    if (!short) { burst(t, I, 500, GROUND + 10, 1.35, 0); burst(t, J1, 340, 520, 0.9, 9); burst(t, HIT + 0.05, 745, 545, 1.15, 10); burst(t, J3, 610, 440, 0.8, 0); harpoon(t); sledge(t); pistons(t); }
    burst(t, RAY, rx, ry, 1.1, 22);
    if (t > RAY && t < RAY + 1.1) {                    // залп луча в небо
      const d = t - RAY, w = 330 * exp(-3.4 * d) + 10, a = 1 - seg(d, 0.5, 1.1), up = 2600 * eOut(cl(d / 0.14));
      const q = g.createLinearGradient(rx - w, 0, rx + w, 0); q.addColorStop(0, 'rgba(139,92,246,0)'); q.addColorStop(0.3, 'rgba(167,139,250,.75)'); q.addColorStop(0.5, 'rgba(255,255,255,1)'); q.addColorStop(0.7, 'rgba(167,139,250,.75)'); q.addColorStop(1, 'rgba(139,92,246,0)');
      g.save(); g.globalAlpha = a; g.fillStyle = q; g.fillRect(rx - w, ry - up, 2 * w, up); g.restore();
      light(S.vio, rx, ry - 12, 620 * exp(-1.5 * d) + 100, a);
    }
    screen();
    if (n.r > 0 && dark) { g.globalAlpha = 0.7 * (1 - seg(t, RAY + 0.6, RAY + 1)); g.strokeStyle = '#ffe9b0'; g.lineWidth = 10; g.beginPath(); g.arc(n.x, n.y, n.r * 0.84, 0, 7); g.stroke(); g.globalAlpha = 1; }
    debris(t); ring(t);
    if (!calm) for (const [at, a] of [[I, 0.75], [RAY, 0.6]]) if (t >= at && t < at + 0.3) { g.fillStyle = `rgba(255,248,225,${a * (1 - (t - at) / 0.3) ** 2})`; g.fillRect(0, 0, W, H); }
  }

  /* ---------- звук ---------- */
  const snd = (n, o) => { if (MG.snd) MG.snd.play(n, o); };
  const CUES = [
    [0.02, () => snd('clank', { vol: 0.35 })], [0.28, () => snd('whoosh', { dur: 0.75 })],
    [I, () => { snd('boom'); snd('hammer'); snd('crumble'); if (MG.snd) MG.snd.musicGo(); buzz(60); }], [I + 0.08, () => snd('scatter')], [I + 1.36, () => snd('whoosh', { dur: 0.4 })],
    [FIRE, () => snd('axeswing', { vol: 1.3 })], [HOOK, () => snd('axehit', { vol: 0.8 })], [J1, () => { snd('thud'); snd('crumble'); buzz(30); }],
    [HIT - 0.46, () => snd('swing')], [HIT, () => { snd('hammer'); buzz(50); }],
    [J3 - 0.6, () => snd('hydra')], [J3, () => { snd('clank'); buzz(40); }], [RAY + 0.01, () => { snd('zap'); snd('boom'); }],
    [T0, () => snd('whoosh', { dur: 0.7 })], ...TOOLS.map((_, i) => [plunge(i) + DUR - 0.03, () => { snd(i % 2 ? 'pop' : 'tick'); bump(); }]), [E, () => snd('spark')],
  ];
  const buzz = (ms) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* нет вибрации */ } };
  function bump() {
    const ic = home.querySelector('.hm-dock [data-tab="tools"] svg');
    if (ic && ic.animate) ic.animate([{ transform: 'scale(1.45, 1.15) translateY(-3px)' }, { transform: 'scale(.94, 1.08)' }, { transform: 'none' }], { duration: 240, easing: 'ease-out' });
  }

  /* ---------- показ ---------- */
  const css = document.createElement('style');
  css.textContent = `
    .intro { position: fixed; inset: 0; z-index: 70; cursor: pointer; touch-action: none; -webkit-tap-highlight-color: transparent; -webkit-user-select: none; user-select: none; outline: none; transition: opacity .3s; background: #070a26; }
    .intro.live { background: none; }
    .intro canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .intro .go { position: absolute; left: 50%; top: 68%; padding: 9px 26px 10px; border: 3px solid #5a3512; border-radius: 99px; background: #ffd23f; color: #5a3512; font: 900 1.25rem/1.2 Nunito, system-ui, sans-serif; box-shadow: 0 4px 0 #5a3512; transform: translateX(-50%); animation: introGo .8s ease-in-out infinite alternate; opacity: 0; transition: opacity .25s; }
    .intro .go::before { content: ''; position: absolute; left: 50%; top: -15px; width: 18px; height: 18px; margin-left: -12px; background: #ffd23f; border: solid #5a3512; border-width: 3px 0 0 3px; transform: rotate(45deg); }
    .intro.live .go { opacity: 1; } .intro.run .go { opacity: 0; }
    @keyframes introGo { from { transform: translateX(-50%) translateY(5px); } to { transform: translateX(-50%) translateY(-5px); } }
    body.in-intro .snd-ctl, body.in-intro .sx-toast, body.in-intro .tp { visibility: hidden; }
    body.in-intro #home { overflow: hidden; }
    body.in-intro .sx-col, body.in-intro .hm-stars { opacity: 0 !important; }
    body.in-intro .hm-dock { transform: translateY(110%); }
    body.in-intro.i-dock .hm-dock { transform: none; transition: transform .38s cubic-bezier(.3, 1.5, .5, 1); }
    body.in-intro.i-menu .sx-col, body.in-intro.i-menu .hm-stars { opacity: 1 !important; transition: opacity .35s; }`;
  document.head.append(css);

  let running = false;
  const late = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('late')), ms));
  function launch() {
    let seen = false; try { seen = localStorage.getItem(SEEN) === '1'; } catch (e) { /* нет хранилища */ }
    if (!(seen && calm)) play(seen);
  }
  async function play(brief = false) {
    if (running) return; running = true;
    short = brief; own = brief ? attached() : [];
    const B = document.body.classList;
    home.scrollTop = 0; B.add('in-intro'); B.remove('i-dock', 'i-menu');
    if (MG.snd && !brief) MG.snd.musicHold();
    const el = document.createElement('div');
    el.className = 'intro'; el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', brief ? 'Пропустить заставку' : 'Начать игру');
    el.innerHTML = `<canvas></canvas>${brief ? '' : '<span class="go">Нажми!</span>'}`;
    document.body.append(el); cv = el.firstChild; g = cv.getContext('2d');
    let t0 = 0, raf = 0, cue = 0, done = false;
    const order = [...CUES].sort((a, b) => a[0] - b[0]);
    const finish = () => {
      if (done) return; done = true;
      cancelAnimationFrame(raf); removeEventListener('resize', measure);
      if (MG.snd) MG.snd.musicGo();
      home.querySelectorAll('.sx-art').forEach((s) => s.getAnimations().forEach((a) => { a.currentTime = 0; }));   // картинка и меню совпадают до точки
      B.add('i-dock', 'i-menu'); el.style.opacity = 0; el.style.pointerEvents = 'none';
      setTimeout(() => { el.remove(); B.remove('in-intro', 'i-dock', 'i-menu'); running = false; document.dispatchEvent(new Event('introend')); }, 380);
    };
    const seen = () => { try { localStorage.setItem(SEEN, '1'); } catch (e) { /* нет хранилища */ } };
    const tap = () => {
      const n = performance.now();
      if (brief) finish();
      else if (!el.classList.contains('live')) return;                 // картинки ещё готовятся
      else if (!t0) { t0 = n; el.classList.add('run'); seen(); } else if (n - t0 > 1500) finish();   // двойной тап ребёнка не пропускает
    };
    el.addEventListener('pointerdown', tap);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') tap(); });
    try { if (loaded !== want()) await Promise.race([load(), late(brief ? 2500 : 8000)]); if (done) return; measure(); } catch (e) { finish(); return; }      // заставка не должна мешать игре
    addEventListener('resize', measure);
    el.classList.add('live');
    const born = performance.now();
    if (brief) { t0 = born; while (order[cue][0] < S0) cue++; }
    const frame = (now) => {
      if (done) return;
      raf = requestAnimationFrame(frame);
      try { step(now); } catch (e) { finish(); }                        // сбой рисования — сразу в меню
    };
    const step = (now) => {
      if (!t0) { draw(0, (now - born) / 1000); return; }
      const t = max(0, (now - t0) / 1000) * (brief ? SPEED : 1) + (brief ? S0 : 0);
      while (cue < CUES.length && t >= order[cue][0]) { const c = order[cue++]; if (t - c[0] < 0.25 || c[0] === I) c[1](); }
      if (t > J3 + 0.75) B.add('i-dock');
      if (t > E - 0.4) B.add('i-menu');
      draw(min(t, E));
      if (t > E + 0.08) finish();
    };
    raf = requestAnimationFrame(frame);
  }

  MG.intro = { launch, play, draw, ready: () => !!S, times: { I, J1, J2, J3, E, HIT, RAY, FIRE, HOOK } };
})();
