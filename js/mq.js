/* Режим «Смешанные числа: умножение и деление»: зубы съедают целое (смешанное → неправильная дробь),
 * вентилятор переворачивает делитель, мост соединяет дроби, дальше — сокращение.
 * См. замечание в mul.js: четыре режима умножения/деления — почти одинаковые копии.
 */
(() => {
  'use strict';

  const {
    gcd, spf, isPrime, factorize, $, T, sleep, EASE, ri, colorOf, setStats, mf, rowWidth,
    snapshot, play, burst, popIn, indivisible, smash, crumble,
  } = window.MG;

  /* ============================================================
   * DOM
   * ============================================================ */
  const stage = $('#mq-stage');
  const pairEl = $('#mq-pair');
  const dotEl = $('#mq-dot');
  const SIGN = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M-24 0 H24" stroke="currentColor" stroke-width="9" fill="none"/>'
    + '<path class="l1" d="M0 -24 V0" pathLength="1" stroke="currentColor" stroke-width="9" fill="none" stroke-dasharray="1 1" stroke-dashoffset="1"/>'
    + '<path class="l2" d="M0 24 V0" pathLength="1" stroke="currentColor" stroke-width="9" fill="none" stroke-dasharray="1 1" stroke-dashoffset="1"/>'
    + '<circle cx="0" cy="-24" r="4.5" fill="currentColor"/><circle cx="0" cy="24" r="4.5" fill="currentColor"/></svg>';
  const CROSS = '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M-17 17 L17 -17 M17 17 L-17 -17" stroke="currentColor" stroke-width="9" fill="none"/></svg>';
  const fractionEl = $('#mq-fraction');
  const rows = { num: $('#mq-num'), den: $('#mq-den') };
  const bar = $('#mq-bar');
  const hint = $('#mq-hint');
  const after = $('#mq-after');
  const resultText = $('#mq-resultText');
  const nextBtn = $('#mq-next');

  /* ============================================================
   * Состояние
   * ============================================================ */
  let state = null;     // текущий раунд
  let solved = 0;
  let lastPair = '';
  let uid = 0;

  const levelOf = (s) => window.MG.levelOf(s, 6);   // уровень: +1 за каждые 3 задачи, не выше 6

  /* ---------- генерация примера: смешанное число (· или ÷) число ---------- */
  function pickPair() {
    if (solved === 0 && lastPair === '') return { op: 'mul', o: [{ w: 2, b: 1, c: 3 }, { w: 0, b: 1, c: 7 }] };   // как на эскизе
    const lvl = levelOf(solved);
    const maxV = [8, 12, 20, 30, 45, 60][lvl - 1];
    const wMax = [3, 4, 5, 6, 8, 9][lvl - 1];
    const frac = (mixed) => {
      for (;;) {
        const c = ri(2, maxV), b = ri(1, c - 1);
        if (gcd(b, c) === 1) return { w: mixed ? ri(1, wMax) : 0, b, c };
      }
    };
    for (let i = 0; i < 4000; i++) {
      const op = Math.random() < 0.5 ? 'mul' : 'div';
      const o0 = frac(true), o1 = frac(lvl >= 2 && Math.random() < 0.45);
      const [a, b] = [o0.w * o0.c + o0.b, o0.c], [c, d] = [o1.w * o1.c + o1.b, o1.c];
      const n = op === 'mul' ? a * c : a * d, m = op === 'mul' ? b * d : b * c;
      const g = gcd(n, m);
      if (g === 1 || m / g === 1) continue;                      // есть что сокращать, ответ — не целое
      if (factorize(n).length > 6 || factorize(m).length > 6) continue;
      const key = `${op}${o0.w}.${o0.b}/${o0.c}|${o1.w}.${o1.b}/${o1.c}`;
      if (key === lastPair) continue;
      return { op, o: [o0, o1] };
    }
    return { op: 'mul', o: [{ w: 2, b: 1, c: 3 }, { w: 0, b: 1, c: 7 }] };
  }

  /* ============================================================
   * Токены (числа и множители)
   * ============================================================ */
  function makeTok(value, side) {
    const el = document.createElement('div');
    el.className = 'token';
    el.setAttribute('role', 'button');
    el.tabIndex = 0;
    const tok = { id: ++uid, value, side, el, paired: false, gone: false };
    paint(tok);
    el.addEventListener('click', () => onTokenClick(tok));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTokenClick(tok); }
    });
    el.addEventListener('mouseenter', () => peek(tok, true));
    el.addEventListener('mouseleave', () => peek(tok, false));
    return tok;
  }

  function paint(tok) {
    tok.el.textContent = tok.value;
    const composite = tok.value > 1 && !isPrime(tok.value);
    tok.el.classList.toggle('big', composite);
    tok.el.classList.toggle('prime', isPrime(tok.value));
    tok.el.classList.toggle('one', tok.value === 1);
  }

  /* Привести порядок DOM в соответствие с массивом */
  function sync(side) {
    const row = rows[side.key];
    side.toks.forEach((t, i) => {
      if (row.children[i] !== t.el) row.insertBefore(t.el, row.children[i] || null);
    });
    markLead();
    fitBar();
  }

  function markLead() {
    Object.values(rows).forEach((row) =>
      [...row.children].forEach((c, i) => c.classList.toggle('lead', i === 0)));
  }

  /* ---------- ширина дробной черты ---------- */
  function fitBar(instant) {
    const fs = parseFloat(getComputedStyle(fractionEl).fontSize);
    const w = Math.max(rowWidth(rows.num), rowWidth(rows.den)) + fs * 0.5;
    if (instant) bar.classList.add('instant');
    bar.style.width = `${w}px`;
    if (instant) { void bar.offsetWidth; bar.classList.remove('instant'); }
  }

  /* чёрточки двух исходных дробей */
  function fitPairBars() {
    if (!state || !state.A) return;
    const fs = parseFloat(getComputedStyle(stage).fontSize);
    state.A.forEach((f) => {
      const w = Math.max(f.num.offsetWidth, f.den.offsetWidth) + fs * 0.5;
      f.bar.style.width = `${w}px`;
    });
  }

  /* Размер шрифта под самую широкую запись (когда всё разложено) */
  function fitFontSize() {
    /* считаем по числам, что стоят в дроби: единица (3/1 · 1/12) тоже занимает место */
    if (!state.v0) state.v0 = { num: state.sides.num.toks.map((t) => t.value), den: state.sides.den.toks.map((t) => t.value) };
    const est = (key) => {
      const f = state.v0[key].flatMap((v) => (v > 1 ? factorize(v) : [1]));
      return f.reduce((w, p) => w + 0.62 * String(p).length + 0.46, 0) + 0.95 * (f.length - 1);
    };
    const avail = Math.min(window.innerWidth * 0.94, 760) - 24;
    const em = Math.max(est('num'), est('den'), 3);
    state.fontFit = avail / em;
    applyFontSize();
  }
  function applyFontSize() {
    if (!state) return;
    const px = Math.max(24, Math.min(68, state.fontFit));
    stage.style.fontSize = `${px}px`;
    fitBar(true);
    fitPairBars();
    if (state.aligned && state.phase === 'A') alignCols();
  }
  window.addEventListener('resize', () => {
    if (state && !$('#mode-mixmd').hidden) fitAll();
  });

  /* ============================================================
   * Подсказки
   * ============================================================ */
  const hints = window.MG.hinter(hint);          // подсказка с анимацией смены текста
  const setHint = (text) => hints.set(text);
  function defaultHint() {
    if (!state || state.finished) return '';
    if (state.phase === 'T') return 'Возьми зубы и нажми на смешанное число — дробь съест целое, и в числителе станет больше';
    if (state.phase === 'F') return 'Возьми вентилятор и нажми на знак ÷ или на вторую дробь — она перевернётся, а деление станет умножением';
    if (state.phase === 'A') return 'Теперь у нас две дроби. Возьми мост и нажми на знак между ними — они соединятся в одну дробь';
    const anyPair = ['num', 'den'].some((k) =>
      state.sides[k].toks.some((t) => t.paired && !t.gone));
    return anyPair
      ? 'Возьми ластик и выбери два одинаковых цветных числа — сверху и снизу. Ошибёшься — ластик исчезнет'
      : 'Возьми кувалду и ударь по числу — оно разобьётся на два множителя. Простое число не делится.';
  }
  function autoTool() {
    if (!state || state.finished) return;
    if (state.phase === 'T') { window.MG.tools.auto('mixmd', { teeth: true }); return; }
    if (state.phase === 'F') { window.MG.tools.auto('mixmd', { fan: true }); return; }
    if (state.phase === 'A') { window.MG.tools.auto('mixmd', { bridge: true }); return; }
    const toks = [...state.sides.num.toks, ...state.sides.den.toks].filter((t) => !t.gone && t.value !== 1);
    window.MG.tools.auto('mixmd', {
      hammer: toks.some((t) => !isPrime(t.value) && !t.paired),
      glove: toks.some((t) => t.paired),
    });
  }
  function updateHint() {
    const t = defaultHint();
    if (t !== hints.text) setHint(t);
    autoTool();
  }

  /* ============================================================
   * Раунд
   * ============================================================ */
  function newRound() {
    clearSel();
    const pr = pickPair();
    const op = pr.op;
    const [o0, o1] = pr.o;
    lastPair = `${op}${o0.w}.${o0.b}/${o0.c}|${o1.w}.${o1.b}/${o1.c}`;
    const imp = (o) => ({ n: o.w * o.c + o.b, d: o.c });
    const [p, q] = [imp(o0), imp(o1)];
    const n = op === 'mul' ? p.n * q.n : p.n * q.d;
    const m = op === 'mul' ? p.d * q.d : p.d * q.n;

    Object.values(rows).forEach((r) => { r.innerHTML = ''; });
    after.classList.remove('show');
    pairEl.querySelectorAll('.opnd').forEach((e) => e.remove());

    pairEl.style.visibility = '';
    pairEl.style.display = '';
    pairEl.classList.remove('armed');
    dotEl.style.opacity = '';
    bar.style.opacity = '';
    bar.classList.remove('instant');
    dotEl.innerHTML = op === 'mul' ? CROSS : SIGN;

    const mk = (v, cls = '') => { const el = document.createElement('div'); el.className = `token lead ${cls}`; el.textContent = v; return el; };
    const A = [o0, o1].map((o, i) => {
      const root = document.createElement('div');
      root.className = 'opnd';
      const whole = o.w ? mk(o.w, 'whole') : null;
      const f = document.createElement('div');
      f.className = 'mulf';
      f.innerHTML = '<div class="row rn"></div><div class="bar"></div><div class="row rd"></div>';
      const nel = mk(o.b), del = mk(o.c);
      f.querySelector('.rn').append(nel);
      f.querySelector('.rd').append(del);
      if (whole) root.append(whole);
      root.append(f);
      if (i === 0) pairEl.insertBefore(root, dotEl); else pairEl.append(root);
      return { root, whole, num: f.querySelector('.rn'), den: f.querySelector('.rd'), nel, del, bar: f.querySelector('.bar'),
        w: o.w, b: o.b, c: o.c, mixed: !!o.w, done: !o.w, impN: imp(o).n };
    });

    const tokNum = op === 'mul' ? [p.n, q.n] : [p.n, q.d];
    const tokDen = op === 'mul' ? [p.d, q.d] : [p.d, q.n];
    const st = {
      n, d: m, op, A, phase: 'T', busy: false, finished: false, pending: 0, fontFit: 60,
      ops: pr.o,
      sides: {
        num: { key: 'num', toks: tokNum.map((v) => makeTok(v, 'num')) },
        den: { key: 'den', toks: tokDen.map((v) => makeTok(v, 'den')) },
      },
    };
    state = st;

    fractionEl.classList.add('nodots', 'hidden');
    sync(st.sides.num);
    sync(st.sides.den);
    fitAll();
    alignCols();
    st.aligned = true;
    fitPairBars();
    A.forEach((a, i) => { if (a.whole) popIn(a.whole, i * 90); popIn(a.nel, 60 + i * 90); popIn(a.del, 140 + i * 90); });

    setStats(levelOf(solved), solved);
    hints.reset();
    updateHint();
    pairEl.classList.toggle('armed', window.MG.tools.current() === 'teeth');
  }

  /* шрифт: влезает и разложенная дробь, и исходная запись со смешанными числами */
  function fitAll() {
    fitFontSize();
    if (state.phase === 'B') return;
    const avail = Math.min(window.innerWidth * 0.94, 760) - 24;
    const w = pairEl.getBoundingClientRect().width;
    if (w > avail) {
      state.fontFit = Math.min(state.fontFit, parseFloat(stage.style.fontSize) * avail / w);
      applyFontSize();
    }
  }

  /* столбцы одинаковой ширины: точки умножения сверху и снизу стоят строго друг под другом */
  function alignCols() {
    const { num, den } = state.sides;
    Object.values(state.sides).forEach((s) => s.toks.forEach((t) => { t.el.style.minWidth = ''; }));
    [0, 1].forEach((i) => {
      const w = Math.max(num.toks[i].el.offsetWidth, den.toks[i].el.offsetWidth);
      [num.toks[i], den.toks[i]].forEach((t) => { t.el.style.minWidth = `${w}px`; t.el.style.textAlign = 'center'; });
    });
    fitBar(true);
  }
  function relax() {
    if (!state || !state.aligned) return;
    state.aligned = false;
    Object.values(state.sides).forEach((s) => s.toks.forEach((t) => { t.el.style.minWidth = ''; t.el.style.textAlign = ''; }));
    fitBar(true);
  }

  /* ---------- деление числа на два множителя (автопилот) ---------- */
  /* вручную: множители вводит пользователь на планшете */
  const manual = () => (window.MG.clip ? window.MG.clip.isManual() : false);
  async function askSplit(tok) {
    if (tok.smashing || tok.asking || !window.MG.clip) return;
    const st = state;
    tok.asking = true;
    const r = await window.MG.clip.ask(tok.value, tok.el);
    tok.asking = false;
    if (!r || state !== st || st.finished || tok.gone) return;
    tok.smashing = true;
    await smash(tok.el);
    tok.smashing = false;
    if (state !== st || st.finished || tok.gone) return;
    splitStep(st.sides[tok.side], tok, r[0]);
    refreshPairs();
    updateHint();
  }

  async function splitOnce(tok) {
    if (tok.smashing) return;
    const st = state;
    tok.smashing = true;
    await smash(tok.el);                              // кувалда бьёт по числу
    tok.smashing = false;
    if (state !== st || st.finished || tok.gone || tok.value < 4 || isPrime(tok.value)) return;
    splitStep(st.sides[tok.side], tok);
    refreshPairs();
    updateHint();
  }

  /* число рассыпается: наименьший простой множитель + остаток */
  function splitStep(side, big, forced) {
    const first = snapshot();
    relax();
    const p = forced || spf(big.value);
    const prime = makeTok(p, side.key);
    side.toks.splice(side.toks.indexOf(big), 0, prime);
    big.value /= p;
    paint(big);
    sync(side);

    const src = first.get(big.el);
    play(first, new Set([prime.el]));
    crumble(big.el, prime.el, src);
  }

  /* ---------- пары ---------- */
  function setPaired(tok, on) {
    tok.paired = on;
    tok.el.classList.toggle('paired', on);
    if (on) tok.el.style.setProperty('--c', colorOf(tok.value));
  }

  function refreshPairs() {
    const live = (side) => state.sides[side].toks
      .filter((t) => !t.gone && t.value > 1);       // сокращаются любые одинаковые числа, не только простые
    const A = live('num');
    const B = live('den');
    [...A, ...B].forEach((t) => setPaired(t, false));
    new Set([...A, ...B].map((t) => t.value)).forEach((p) => {
      const a = A.filter((t) => t.value === p);
      const b = B.filter((t) => t.value === p);
      const k = Math.min(a.length, b.length);
      a.slice(0, k).forEach((t) => setPaired(t, true));
      b.slice(0, k).forEach((t) => setPaired(t, true));
    });
  }

  function partnerOf(tok) {
    const other = tok.side === 'num' ? 'den' : 'num';
    return state.sides[other].toks
      .find((t) => t.paired && !t.gone && t.value === tok.value) || null;
  }

  function peek(tok, on) {
    if (!state || state.finished || !tok.paired || tok.gone) return;
    tok.el.classList.toggle('peek', on);
    const p = partnerOf(tok);
    if (p) p.el.classList.toggle('peek', on);
  }

  /* ---------- клики ---------- */
  function onTokenClick(tok) {
    if (!state || state.finished || state.phase !== 'B' || tok.gone || tok.value === 1) return;
    const tools = window.MG.tools;
    if (tools.current() === 'glove') { gloveClick(tok); return; }   // перчатка: выбираем пару
    if (!isPrime(tok.value)) {                              // составное → кувалда делит
      if (tok.paired && tools.current() !== 'hammer') { tools.need('glove'); return; }   // одинаковые числа сразу сокращаются ластиком
      if (tools.need('hammer')) { if (manual()) askSplit(tok); else splitOnce(tok); }
      return;
    }
    if (tok.paired) { tools.need('glove'); return; }        // сокращать надо перчаткой
    indivisible(tok.el, `${tok.value} — неделимое`);
  }


  /* ---------- перчатка: выбрать два множителя, которые сокращаются ---------- */
  let sel = [];
  function clearSel() { sel.forEach((t) => t.el.classList.remove('sel')); sel = []; }
  window.addEventListener('toolchange', (e) => { if (e.detail.tool !== 'glove') clearSel(); });

  function gloveClick(tok) {
    if (state.pending > 0) return;
    const i = sel.indexOf(tok);
    if (i >= 0) { tok.el.classList.remove('sel'); sel.splice(i, 1); return; }
    tok.el.classList.add('sel');
    sel.push(tok);
    if (sel.length < 2) return;
    const [a, b] = sel;
    clearSel();
    if (a.side !== b.side && a.value === b.value && a.value > 1 && !a.gone && !b.gone) { cancelPair(a, b); return; }
    [a, b].forEach((t) => window.MG.shake(t.el));
    setHint('Эти множители сократить нельзя — ластик исчез на несколько секунд');
    setTimeout(() => { if (state) updateHint(); }, window.MG.PENALTY.hint);
    window.MG.tools.disable('glove', window.MG.PENALTY.tool);
    autoTool();                               // не оставаться с бесполезным инструментом в руках
  }

  /* ---------- сокращение пары ---------- */
  async function cancelPair(tok, given) {
    const st = state;
    const partner = given || partnerOf(tok);
    if (!partner) return;

    tok.gone = partner.gone = true;
    st.pending++;
    [tok, partner].forEach((t) => t.el.classList.remove('peek'));

    // щелчок Таноса: оба множителя рассыпаются пылью
    await Promise.all([window.MG.erase(tok.el), window.MG.erase(partner.el, 120)]);
    if (state !== st) return;

    const first = snapshot();
    relax();
    const fresh = [];
    [tok, partner].forEach((t) => {
      const s = st.sides[t.side];
      s.toks.splice(s.toks.indexOf(t), 1);
      t.el.remove();
    });
    ['num', 'den'].forEach((k) => {
      const s = st.sides[k];
      if (!s.toks.length) { const one = makeTok(1, k); s.toks.push(one); fresh.push(one); }
      sync(s);
    });
    play(first, new Set(fresh.map((f) => f.el)));
    fresh.forEach((f) => popIn(f.el));

    st.pending--;
    refreshPairs();
    updateHint();
    await sleep(580);
    if (state === st) checkFinish();
  }

  /* ---------- мост: две дроби становятся одной ---------- */
  async function connect() {
    const st = state;
    if (!st || st.phase !== 'A' || st.busy) return;
    st.busy = true;
    pairEl.classList.remove('armed');
    if (st.aligned) { alignCols(); fitPairBars(); }
    const fs = parseFloat(getComputedStyle(stage).fontSize);
    const R = (el) => el.getBoundingClientRect();
    const [f1, f2] = st.A;
    const b1 = R(f1.bar), b2 = R(f2.bar), dr = R(dotEl);
    const mid = (side) => {
      const t = st.sides[side].toks.map((x) => R(x.el));
      const rr = R(rows[side]);
      return { x: (t[0].right + t[1].left) / 2, y: rr.top + rr.height / 2 };
    };
    const bb = R(bar);
    const from = new Map();
    st.sides.num.toks.forEach((t, i) => from.set(t.el, R(st.A[i].nel)));
    st.sides.den.toks.forEach((t, i) => from.set(t.el, R(st.A[i].del)));
    const to = new Map([...from.keys()].map((el) => [el, R(el)]));

    const fy = bb.top + bb.height / 2;
    const hh = (Math.abs(mid('num').y - fy) + Math.abs(mid('den').y - fy)) / 2;
    dotEl.style.opacity = '0';
    bar.classList.add('instant');
    bar.style.width = `${b2.right - b1.left}px`;   // общая черта пока такая же, как три отрезка
    await window.MG.bridge.play({
      fs,
      dot: { x: dr.left + dr.width / 2, y: dr.top + dr.height / 2 },
      left: b1.right, right: b2.left,
      barY: b1.top + b1.height / 2, barH: b1.height,
      final: { left: b1.right - 1, top: b1.top, width: b2.left - b1.right + 2, height: b1.height },
      area: { left: b1.left - fs * 0.1, right: b2.right + fs * 0.1, top: R(f1.num).top, bottom: R(f1.den).bottom },
      sun: { x: mid('num').x, y: fy - hh }, ref: { x: mid('den').x, y: fy + hh },
      onSwap() {
        if (state !== st) return;             // мост доиграл уже после «Пропустить»
        pairEl.querySelectorAll('.token').forEach((t) => { t.style.visibility = 'hidden'; });   // черты дробей остаются
        fractionEl.classList.remove('hidden');
        bar.style.opacity = '0';
        from.forEach((fr, el) => {
          const tr = to.get(el);
          el.animate([
            { transform: `translate(${fr.left + fr.width / 2 - tr.left - tr.width / 2}px, ${fr.top + fr.height / 2 - tr.top - tr.height / 2}px)` },
            { transform: 'none' },
          ], { duration: T(520 * 2.7), easing: 'cubic-bezier(.5,0,.2,1)' });
        });
      },
      onBar() {
        if (state !== st) return;
        bar.style.opacity = '';
        bar.classList.remove('instant');
        fitBar();                       // чёрта плавно подстраивается под дробь
        fractionEl.classList.remove('nodots');
        pairEl.style.display = 'none';
      },
    });
    if (state !== st) return;
    st.phase = 'B';
    st.busy = false;
    refreshPairs();
    updateHint();
    await sleep(250);
    if (state === st) checkFinish();
  }

  /* ---------- зубы: дробь съедает целое ---------- */
  async function eat(a) {
    const st = state;
    if (!st || st.phase !== 'T' || st.busy || a.done) return;
    st.busy = true;
    pairEl.classList.remove('armed');
    const fs = parseFloat(getComputedStyle(stage).fontSize);
    const R = (el) => el.getBoundingClientRect();
    const br = R(a.bar);
    const wr = R(a.whole);
    const K = Math.min(a.w, 3);
    const total = a.w * a.c;
    await window.MG.teeth.play({
      fs, hingeX: br.right, y: br.top + br.height / 2, barW: br.width, barH: br.height, bar: a.bar, upper: a.num, lower: a.den, bites: K,
      async onBite(k) {
        const rest = 1 - k / K;
        a.whole.animate([{ scale: `${1 - (k - 1) / K}` }, { scale: `${Math.max(rest, 0.001)}` }],
          { duration: T(220), easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' });
        a.whole.style.transformOrigin = '100% 50%';
        window.MG.burst(a.whole, '#fbbf24', 9);
        a.nel.textContent = a.b + Math.round(total * k / K);
        window.MG.bump(a.nel);
        fitPairBars();
      },
    });
    if (state !== st) return;
    // место съеденного числа схлопывается
    const gap = parseFloat(getComputedStyle(a.root).columnGap) || 0;
    const w0 = wr.width;
    a.whole.getAnimations().forEach((x) => x.cancel());
    a.whole.style.visibility = 'hidden';
    const col = a.whole.animate([{ width: `${w0}px`, marginRight: '0px' }, { width: '0px', marginRight: `${-gap}px` }],
      { duration: T(450), easing: 'ease-in-out', fill: 'forwards' });
    await col.finished.catch(() => {});
    a.whole.remove();
    a.done = true;
    a.nel.textContent = a.impN;
    fitPairBars();
    if (state !== st) return;
    st.busy = false;
    if (st.A.every((x) => x.done)) st.phase = st.op === 'div' ? 'F' : 'A';
    fitAll();
    updateHint();
    pairEl.classList.toggle('armed', window.MG.tools.current() === (st.phase === 'T' ? 'teeth' : st.phase === 'F' ? 'fan' : 'bridge'));
  }

  /* ---------- вентилятор: ÷ → ×, делитель переворачивается ---------- */
  async function flip() {
    const st = state;
    if (!st || st.phase !== 'F' || st.busy) return;
    st.busy = true;
    pairEl.classList.remove('armed');
    const fs = parseFloat(getComputedStyle(stage).fontSize);
    const R = (el) => el.getBoundingClientRect();
    const f2 = st.A[1];
    const sg = R(dotEl);
    const r2 = R(pairEl.children[2]);
    const size = fs * 1.5;
    const bottom = Math.max(R(f2.den).bottom, sg.bottom);
    const fx = window.MG.fan.start({ x: (sg.left + r2.right) / 2, y: bottom + size * 0.62, fs, top: R(f2.nel).top });

    await sleep(700);                          // вентилятор раскручивается
    if (state !== st) { fx.stop(); return; }
    // переворот по вертикали: знак ÷ и делитель поворачиваются вокруг горизонтальной оси,
    // на ребре (90°) меняем содержимое — ÷ становится ×, 1/2 становится 2/1
    const D = T(2000), H = D / 2;
    const f2el = pairEl.children[2];
    const parts = [dotEl, f2el];
    const P = (deg) => `perspective(${Math.round(fs * 11)}px) rotateX(${deg}deg)`;
    const half = (el, from, to, easing) => el.animate([{ transform: P(from) }, { transform: P(to) }], { duration: H, easing, fill: 'forwards' });
    const unflip = () => parts.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));   // иначе знак и делитель останутся «ребром»
    parts.forEach((el) => half(el, 0, 90, 'ease-in'));
    await sleep(H);
    if (state !== st) { unflip(); fx.stop(); return; }
    const tn = f2.nel.textContent;
    f2.nel.textContent = f2.del.textContent;
    f2.del.textContent = tn;
    dotEl.innerHTML = CROSS;   // такой же ровный крестик, как в режиме умножения (без скруглений)
    unflip();
    parts.forEach((el) => half(el, -90, 0, 'ease-out'));
    await sleep(H);
    unflip();
    if (state !== st) { fx.stop(); return; }
    await fx.stop();
    if (state !== st) return;
    st.phase = 'A';
    st.busy = false;
    updateHint();
    pairEl.classList.toggle('armed', window.MG.tools.current() === 'bridge');
  }


    pairEl.addEventListener('click', (e) => {
    if (!state || state.busy || state.finished) return;
    if (state.phase === 'T') {
      if (!window.MG.tools.need('teeth')) return;
      const root = e.target.closest('.opnd');
      const a = state.A.find((x) => x.root === root);
      if (a && !a.done) eat(a);
      return;
    }
    if (state.phase === 'F') {
      const onDivisor = e.target.closest('#mq-dot') || e.target.closest('.opnd') === pairEl.children[2];
      if (!window.MG.tools.need('fan')) return;
      if (onDivisor) flip();
      return;
    }
    if (state.phase !== 'A') return;
    if (!window.MG.tools.need('bridge')) return;
    connect();
  });
  window.addEventListener('toolchange', (e) => {
    if (!pairEl || !state) return;
    const want = state.phase === 'T' ? 'teeth' : state.phase === 'F' ? 'fan' : state.phase === 'A' ? 'bridge' : '';
    pairEl.classList.toggle('armed', e.detail.tool === want && !state.busy);
  });

  /* ---------- финал ---------- */
  function checkFinish() {
    if (!state || state.finished || state.phase !== 'B' || state.pending > 0) return;
    // дробь несократима, когда у числителя и знаменателя нет общих делителей
    const prod = (k) => state.sides[k].toks
      .filter((t) => !t.gone).reduce((x, t) => x * t.value, 1);
    if (gcd(prod('num'), prod('den')) === 1) finish();
  }

  async function collapse(side) {
    if (side.toks.length < 2) return;
    const st = state;
    const row = rows[side.key];
    const product = side.toks.reduce((x, t) => x * t.value, 1);
    const rr = row.getBoundingClientRect();
    const cx = rr.left + rr.width / 2;

    const outs = side.toks.map((t) => {
      const r = t.el.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2);
      return t.el.animate([
        { transform: 'none', opacity: 1 },
        { transform: `translateX(${dx}px) scale(.6)`, opacity: 0 },
      ], { duration: T(480), easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
    });
    await Promise.all(outs.map((a) => a.finished.catch(() => {})));
    if (state !== st) return;                 // раунд сменился во время анимации

    side.toks.forEach((t) => t.el.remove());
    const merged = makeTok(product, side.key);
    side.toks = [merged];
    row.append(merged.el);
    markLead();
    fitBar();
    popIn(merged.el);
  }

  async function finish() {
    const st = state;
    st.finished = true;
    setHint('');
    await sleep(200);

    await Promise.all([collapse(st.sides.num), collapse(st.sides.den)]);
    if (state !== st) return;

    const rn = st.sides.num.toks[0].value;
    const rd = st.sides.den.toks[0].value;
    Object.values(st.sides).forEach((s) => s.toks.forEach((t) => {
      t.el.classList.add('final');
      t.el.classList.remove('big', 'paired');
    }));

    const sh = (o) => (o.w ? `<span class="mw">${o.w}</span>` : '') + mf(o.b, o.c);
    resultText.innerHTML = `${sh(st.ops[0])} ${st.op === 'mul' ? '·' : '÷'} ${sh(st.ops[1])} = ${mf(rn, rd)}`;
    solved++;
    setStats(levelOf(solved), solved);

    after.classList.add('show');
    ['num', 'den'].forEach((k) => burst(st.sides[k].toks[0].el, '#16a34a', 14));
    setTimeout(() => nextBtn.focus({ preventScroll: true }), T(300));
  }

  /* ============================================================
   * Кнопки и регистрация режима
   * ============================================================ */
  nextBtn.addEventListener('click', newRound);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { if (state && state.aligned && state.phase !== 'B') { alignCols(); fitPairBars(); } });
  }

  window.MG.modes.mixmd = {
    levelUp() { solved = (Math.floor(solved / 3) + 1) * 3; newRound(); },
    start() {
      if (!state) newRound();
      else setStats(levelOf(solved), solved);
    },
    skip: newRound,
  };
})();
