/* Подсказка-палец (включается лампой, на первой задаче режима — сама):
 * «Сокращение чисел» — показывает, как пользоваться кувалдой и ластиком;
 * «Выделить целое» — показывает пасть и ведёт по планшету (деление уголком или формула);
 * «Вынесение за скобки» и «Общий знаменатель» — режим сам отдаёт следующий шаг (MG.modes.factor.coachStep), палец его показывает. Следит за состоянием на экране
 * и каждый раз показывает ближайший нужный шаг. После первой решённой задачи больше не появляется. */
(() => {
  'use strict';
  let active = false;
  window.addEventListener('mg:hints', (e) => { active = !!e.detail.on; if (!active) hide(); });

  const css = document.createElement('style');
  css.textContent = `
    .coach { position: fixed; z-index: 80; width: 0; height: 0; pointer-events: none; transition: left .55s cubic-bezier(.3,.8,.3,1), top .55s cubic-bezier(.3,.8,.3,1), opacity .3s; opacity: 0; }
    .coach.on { opacity: 1; }
    .coach .co-r { position: absolute; left: -26px; top: -26px; width: 52px; height: 52px; border-radius: 50%; border: 4px solid #f97316; animation: coRing 1.3s ease-out infinite; }
    .coach .fg { position: absolute; left: -3px; top: -3px; width: 42px; height: 56px; transform-origin: 3px 3px; filter: drop-shadow(0 4px 4px rgba(0,0,0,.3)); animation: coTap 1.3s ease-in-out infinite; }
    .coach .fg svg { display: block; width: 100%; height: 100%; }
        .coach .tip { position: fixed; left: 50%; transform: translateX(-50%); width: max-content; max-width: min(78vw, 280px); padding: 8px 14px; border-radius: 16px; background: #1d1d1f; color: #fff; font-weight: 800; font-size: .95rem; text-align: center; line-height: 1.25; box-shadow: 0 6px 16px rgba(0,0,0,.3); }
    @keyframes coTap { 0%, 100% { transform: translate(14px, 18px); } 40% { transform: translate(0, 0); } 52% { transform: scale(.88); } 64% { transform: scale(1); } }
    .toolbar { transition: transform .5s cubic-bezier(.3,.9,.3,1); }
    body.co-lift .toolbar { transform: translateY(-84px); }
    .coach.drag .fg { animation: coDrag 2s ease-in-out infinite; }
    .coach.drag .co-r { animation-duration: 2s; }
    @keyframes coDrag { 0% { transform: translate(14px, 18px); opacity: 0; } 12% { transform: translate(0, 0); opacity: 1; } 20% { transform: scale(.88); } 75% { transform: translate(var(--dx), var(--dy)) scale(.88); opacity: 1; } 88% { transform: translate(var(--dx), var(--dy)) scale(1); opacity: 1; } 100% { transform: translate(var(--dx), var(--dy)); opacity: 0; } }
    @keyframes coRing { 0%, 35% { transform: scale(.4); opacity: 0; } 50% { opacity: 1; } 100% { transform: scale(1.5); opacity: 0; } }
  `;
  document.head.append(css);

  let el = null, lastKey = '';
  const ensure = () => {
    if (el && el.isConnected) return el;
    el = document.createElement('div');
    el.className = 'coach';
    el.innerHTML = '<i class="co-r"></i><span class="fg"><svg viewBox="0 0 24 32" stroke="#000" stroke-width="1.9" stroke-linejoin="round"><path d="M2 2V24L7.800 18.700L12.200 29L16.800 27L12.400 16.800H20.200Z" fill="#fff"/></svg></span><div class="tip"></div>';
    document.body.append(el);
    return el;
  };
  const lift = (on) => document.body.classList.toggle('co-lift', on);
  const hide = () => { if (el) el.classList.remove('on'); lastKey = ''; lift(false); };

  function point(target, text, key, below, to) {
    if (!target) return;
    const c = ensure(), r = target.getBoundingClientRect();
    if (!r.width) { hide(); return; }
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    /* to — «перетащи сюда»: палец ведёт от target к to */
    const tr = to && to.getBoundingClientRect();
    c.classList.toggle('drag', !!tr);
    if (tr) { c.style.setProperty('--dx', `${tr.left + tr.width / 2 - cx}px`); c.style.setProperty('--dy', `${tr.top + tr.height / 2 - cy}px`); }
    const dn = !!target.closest('.toolbar'), inClip = !!target.closest('.clip');
    lift(dn);
    c.style.left = `${Math.max(12, Math.min(innerWidth - 12, cx))}px`;
    c.style.top = `${cy}px`;
    const tip = c.querySelector('.tip'), fr = (below || document.getElementById('fraction')).getBoundingClientRect();
    const board = inClip && target.closest('.clip');
    tip.style.transform = '';
    if (board && board.querySelector('.tabs')) {     // планшет «целое и остаток»: подсказка поверх бледного превью, запись и клавиши видны
      const pv = board.querySelector('.pv1'), eq = board.querySelector('.p3 .eq');
      tip.style.bottom = 'auto';
      if (pv && !pv.hidden) { const pr = pv.getBoundingClientRect(); tip.style.top = `${pr.top + pr.height / 2}px`; tip.style.transform = 'translate(-50%, -50%)'; }
      else if (eq) tip.style.top = `${eq.getBoundingClientRect().bottom + 16}px`;
    } else if (inClip) { tip.style.top = 'auto'; const eq = document.querySelector('.clip .eq'); tip.style.bottom = `${innerHeight - (eq ? eq.getBoundingClientRect().top : r.top) + 8}px`; }
    else if (dn) { tip.style.top = 'auto'; tip.style.bottom = `${innerHeight - r.top + 70}px`; }
    else { tip.style.bottom = 'auto'; tip.style.top = `${Math.max(r.bottom, fr.bottom) + 56}px`; }
    if (key !== lastKey) { c.querySelector('.tip').textContent = text; lastKey = key; }
    c.classList.add('on');
  }

  /* планшет с клавиатурой: показываем, какие цифры нажимать и куда */
  function clipStep(ov) {
    const n = +ov.querySelector('.top .sk').textContent;
    let a = 2; while (n % a) a++;
    { const p = a; let full = p; while (n % (full * p) === 0) full *= p;   // 12 → 4 · 3 (а не 2 · 6): дальше разобьём 4 и ничего лишнего
      if (full < n) a = full; }
    const want = [String(a), String(n / a)];
    const boxes = [...ov.querySelectorAll('.bx')];
    const vals = boxes.map((b) => b.textContent.trim());
    const key = (d) => ov.querySelector(`.k[data-d="${d}"]`);
    const i = vals[0] === want[0] ? (vals[1] === want[1] ? 2 : 1) : 0;
    if (i < 2 && !want[i].startsWith(vals[i])) {     // ошибся — ведём к «стереть» (сначала в клетку с ошибкой)
      if (boxes[i].classList.contains('on')) point(key('x'), 'Не та цифра — сотри её', `cx${i}`); else point(boxes[i], 'Здесь ошибка — нажми на эту клетку', `ce${i}`);
      return;
    }
    if (i === 2) { point(ov.querySelector('.k.go'), 'Готово — нажми галочку', 'cgo'); return; }
    if (i === 1 && !boxes[1].classList.contains('on')) { point(boxes[1], 'Теперь второй множитель — нажми на него', 'cb1'); return; }
    const d = want[i][vals[i].length];
    const txt = i === 0 ? `Впиши первый множитель: ${want[0]}` : `Впиши второй множитель: ${want[1]}`;
    point(key(d), txt, `ck${i}${vals[i].length}${d}`);
  }

  /* ---------- «Выделить целое» ---------- */
  /* те же шаги деления уголком, что и в планшете (clip.js → askDiv) */
  function divSteps(n, d) {
    const digs = String(n).split('').map(Number), L = digs.length;
    let first = 1, cur = digs[0];
    while (cur < d && first < L) { cur = cur * 10 + digs[first]; first++; }
    const cells = [];
    for (let end = first - 1; ; end++) {
      const q = Math.floor(cur / d), prod = q * d, rem = cur - prod;
      cells.push({ exp: String(q), txt: `Сколько раз ${d} помещается в ${cur}? Впиши ${q}` });
      cells.push({ exp: String(prod), txt: `Умножь: ${d} × ${q} = ${prod}. Впиши ${prod}` });
      cells.push({ exp: String(rem), txt: end + 1 < L ? `Вычти: ${cur} − ${prod} = ${rem}. Впиши ${rem}, рядом снесём следующую цифру` : `Вычти: ${cur} − ${prod} = ${rem}. Это остаток — впиши ${rem}` });
      if (end + 1 >= L) break;
      cur = rem * 10 + digs[end + 1];
    }
    return cells;
  }

  function divStep(ov) {
    const info = MG.modes.ext.info && MG.modes.ext.info();      // числа берём из режима: ответ теперь пишется на экране, а не на планшете
    if (!info) { hide(); return; }
    const n = info.n, d = info.d;
    const key = (dg) => ov.querySelector(`.k[data-d="${dg}"]`);
    const pane = ov.querySelector('.pane:not([hidden])');
    if (!pane) { hide(); return; }
    if (pane.classList.contains('p3')) {            // вкладка III: n/d = d × [целое] + [остаток]
      const want = [String(Math.floor(n / d)), String(n % d)];
      const boxes = [...pane.querySelectorAll('.eq .bx')];
      const vals = boxes.map((b) => b.textContent.trim());
      const i = vals[0] === want[0] ? (vals[1] === want[1] ? 2 : 1) : 0;
      if (i === 2) { point(ov.querySelector('.k.go'), 'Готово — нажми галочку', 'dgo'); return; }
      if (i === 1 && !boxes[1].classList.contains('on')) { point(boxes[1], 'Теперь остаток — нажми на вторую клетку', 'db1'); return; }
      if (!boxes[i].classList.contains('on')) { point(boxes[i], 'Нажми на клетку для целого', 'db0'); return; }
      if (!want[i].startsWith(vals[i])) { point(key('x'), 'Не та цифра — сотри её', `dx${i}`); return; }
      const txt = i === 0 ? `Сколько раз ${d} помещается в ${n}? Впиши ${want[0]}` : `Остаток: ${n} − ${d} × ${want[0]} = ${want[1]}. Впиши ${want[1]}`;
      point(key(want[i][vals[i].length]), txt, `d3${i}${vals[i].length}`);
      return;
    }
    /* вкладки I и II: деление уголком, клетки заполняются по очереди */
    const cells = divSteps(n, d);
    const ci = pane.querySelectorAll('.bx.lc.done').length;
    const el = pane.querySelector('.bx.lc.on');
    if (ci >= cells.length || !el) { hide(); return; }
    const c = cells[ci], val = el.textContent.trim();
    if (!c.exp.startsWith(val)) { point(key('x'), 'Не та цифра — сотри её', `dx${ci}`); return; }
    if (val.length >= c.exp.length) return;         // число вписано — планшет сам проверит его через миг
    point(key(c.exp[val.length]), c.txt, `dl${ci}`);
  }

  function tickExt() {
    const after = document.getElementById('ex-after');
    const info = MG.modes.ext && MG.modes.ext.info && MG.modes.ext.info();
    if ((after && after.classList.contains('show')) || !info || info.done) { hide(); return; }
    const ov = document.querySelector('.clip-ov:not(.out)');
    if (ov) { if (ov.querySelector('.tabs')) divStep(ov); else hide(); return; }
    if (info.busy) { hide(); return; }                 // пасть выплёвывает целое — не мешаем
    const toolBtn = document.querySelector('.toolbar .tool[data-id="maw"]');
    if (document.body.dataset.tool !== 'maw' && toolBtn) { point(toolBtn, 'Возьми пасть — она выделяет целую часть', 'eb'); return; }
    const fr = document.getElementById('ex-fraction');
    point(fr, `Нажми пастью на дробь и посчитай, сколько раз ${info.d} помещается в ${info.n}`, 'ef', fr);
  }

  /* ---------- режимы, которые сами говорят следующий шаг: coachStep() → { tool, el, text } ---------- */
  const TOOL_TIP = {
    hammer: 'Возьми кувалду — она разбивает число на множители',
    rocket: 'Возьми ракету — она выносит общий множитель за скобки',
    glove: 'Возьми ластик — он сокращает одинаковые множители',
    axe: 'Возьми топор — сруби единицу в знаменателе',
    joker: 'Возьми джокера — он переносит множитель на другую дробь',
    press: 'Возьми поршни — они сжимают дроби в одну',
    bolt: 'Возьми молнию — она считает',
    rain: 'Возьми облако — оно польёт число дождём',
    projector: 'Возьми прожектор — нули посветят на цифры',
    tnt: 'Возьми динамит — раздели дробь уголком, и она взорвётся',
    burger: 'Возьми гамбургер — он покажет, как записать деление дробью',
    harpoon: 'Возьми гарпун — он сдвинет запятые',
    conveyor: 'Возьми конвейер — он переносит числа через «=»',
    cups: 'Возьми стаканчики — они меняют части местами',
    heli: 'Возьми вертолёт — он переносит слагаемые через «=»',
  };
  function tickStep(id) {
    const mode = document.getElementById(`mode-${id}`), after = mode.querySelector('.after');
    if (after && after.classList.contains('show')) { hide(); return; }
    const ov = document.querySelector('.clip-ov:not(.out)');
    if (ov && !ov.classList.contains('mul')) { if (ov.querySelector('.tabs')) hide(); else clipStep(ov); return; }   // планшет «на что умножаем» (.mul) — шаги даёт сам режим   // планшет кувалды — те же шаги, что в «Сокращении»
    const m = MG.modes[id], s = m && m.coachStep && m.coachStep();
    if (!s || !s.el) { hide(); return; }
    const btn = s.tool && document.querySelector(`.toolbar .tool[data-id="${s.tool}"]`);
    if (btn && document.body.dataset.tool !== s.tool) { point(btn, s.toolText || TOOL_TIP[s.tool] || 'Возьми этот инструмент', `t${s.tool}`); return; }
    point(s.el, s.text, s.text, mode.querySelector('.fraction, .fracs, .sh-eqn'), s.to);
  }

  let fin = 0, finAt = 0;                            // сколько цветных чисел было и когда нажали на второе из пары: пока они стираются, палец не мешает
  document.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('.token') && lastKey.startsWith('g2')) { fin = document.querySelectorAll('#num .token.paired, #den .token.paired').length; finAt = Date.now(); hide(); } }, true);
  const shown = (id) => { const m = document.getElementById(id); return !!m && !m.hidden; };
  function tick() {
    if (active && shown('mode-ext')) { tickExt(); return; }
    if (active && shown('mode-factor')) { tickStep('factor'); return; }
    if (active && shown('mode-common')) { tickStep('common'); return; }
    if (active && shown('mode-decfr')) { tickStep('decfr'); return; }
    if (active && shown('mode-frdec')) { tickStep('frdec'); return; }
    if (active && shown('mode-frdiv')) { tickStep('frdiv'); return; }
    if (active && shown('mode-decdiv')) { tickStep('decdiv'); return; }
    if (active && shown('mode-decdivfr')) { tickStep('decdivfr'); return; }
    for (const id of ['prop', 'shift', 'decprop', 'decshift']) if (active && shown(`mode-${id}`)) { tickStep(id); return; }
    if (!active || !shown('mode-cancel')) { hide(); fin = 0; return; }
    const after = document.getElementById('after');
    if (after && after.classList.contains('show')) { hide(); return; }
    const ov = document.querySelector('.clip-ov:not(.out)');
    if (ov) { clipStep(ov); return; }
    const toks = [...document.querySelectorAll('#num .token, #den .token')].filter((t) => !t.classList.contains('one'));
    const tool = document.body.dataset.tool;
    const toolBtn = (id) => document.querySelector(`.toolbar .tool[data-id="${id}"]`);
    const calc = !!(MG.modes.cancel.info && (MG.modes.cancel.info() || {}).calc);   // всё сокращено: 3·3 → 9 уже не бьём кувалдой
    const big = !calc && toks.find((t) => t.classList.contains('big') && !t.classList.contains('paired'));
    if (big) {
      if (tool !== 'hammer' && toolBtn('hammer')) point(toolBtn('hammer'), 'Начнём с кувалды — нажми на неё', 'hb');
      else if (MG.clip && MG.clip.isManual()) point(big, 'Нажми на число и впиши два множителя', `m${big.textContent}`);
      else point(big, 'Ударь кувалдой по числу — оно разобьётся на множители', `h${big.textContent}`);
      return;
    }
    const paired = toks.filter((t) => t.classList.contains('paired'));
    if (fin && paired.length >= fin && Date.now() - finAt < 3000) { hide(); return; }
    fin = 0;
    if (paired.length) {
      if (tool !== 'glove' && toolBtn('glove')) { point(toolBtn('glove'), 'Теперь возьми ластик — он сокращает одинаковые множители', 'gb'); return; }
      const sel = toks.find((t) => t.classList.contains('sel'));
      if (!sel) {
        const top = paired.find((t) => t.parentElement.id === 'num') || paired[0];
        point(top, 'Ластиком нажми на множитель сверху…', `g1${top.textContent}`);
      } else {
        const other = sel.parentElement.id === 'num' ? 'den' : 'num';
        const mate = paired.find((t) => t.parentElement.id === other && t.textContent === sel.textContent);
        if (mate) point(mate, '…и на такой же снизу — они сократятся', `g2${mate.textContent}`); else hide();
      }
      return;
    }
    const multi = ['num', 'den'].find((id) => toks.filter((t) => t.parentElement.id === id).length > 1);
    if (multi) {                                   // всё сокращено — остаётся перемножить молнией
      if (tool !== 'bolt' && toolBtn('bolt')) { point(toolBtn('bolt'), 'Осталось перемножить множители — возьми молнию', 'bb'); return; }
      const ts = toks.filter((t) => t.parentElement.id === multi), a = ts[0].getBoundingClientRect(), b = ts[1].getBoundingClientRect();
      const dx = (a.right + b.left) / 2, dr = { left: dx - 1, right: dx + 1, top: b.top, bottom: b.bottom, width: 2, height: b.height };
      point({ getBoundingClientRect: () => dr, closest: () => null }, '', `z${multi}`);
      return;
    }
    hide();
  }
  setInterval(tick, 250);
})();
