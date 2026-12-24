/* Переключение режимов: карта островов (home.js) ↔ сцена режима.
 *   MG.go(имя)   — открыть режим (вызывает карта)
 *   Режим — объект в MG.modes[имя]: { start(), skip(), stop()? }
 *     start — показать режим (первый раз создаёт задачу), skip — другая задача,
 *     stop  — (необязательно) прибраться при уходе из режима: снять выделение, убрать летающие эффекты.
 */
(() => {
  'use strict';

  const MG = window.MG;

  /* секции режимов: <main class="stage" id="mode-…"> */
  const sections = {};
  document.querySelectorAll('main.stage[id^="mode-"]').forEach((s) => { sections[s.id.slice(5)] = s; });

  let curMode = null;

  /* сколько задач решено в каждом режиме — для значков на карте */
  const solvedEl = document.getElementById('solved');
  if (solvedEl && window.MutationObserver) {
    new MutationObserver(() => {
      const n = parseInt(solvedEl.textContent, 10) || 0;
      if (!curMode || !n) return;
      try {
        const k = `mg.solved.${curMode}`;
        if (n > (+localStorage.getItem(k) || 0)) localStorage.setItem(k, String(n));
      } catch (e) { /* нет хранилища */ }
    }).observe(solvedEl, { childList: true, characterData: true, subtree: true });
  }

  /* тест: кнопка «следующий уровень» (в режимах, где она подключена) */
  (() => {
    const stats = document.querySelector('.top .stats');
    if (!stats) return;
    const st = document.createElement('style');
    st.textContent = '.lvl-up { margin-left: 10px; padding: 1px 9px; border: 2px dashed #8a8d99; border-radius: 99px; background: transparent; color: #6b6e7a; font: 800 .78rem/1.5 inherit; font-family: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; } .lvl-up:active { transform: scale(.94); }';
    document.head.append(st);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lvl-up'; b.textContent = 'уровень +1 (тест)';
    b.addEventListener('click', () => {
      if (MG.active && typeof MG.active.levelUp === 'function') MG.active.levelUp();
    });
    stats.append(b);
  })();

  function leaveCurrent() {
    if (MG.active && typeof MG.active.stop === 'function') MG.active.stop();
    MG.active = null;
    curMode = null;
    MG.sweepFx();
  }

  function setHash(h) {
    try { history.replaceState(null, '', `#${h}`); } catch (e) { /* file:// в некоторых браузерах */ }
  }

  /* view: 'sections' — самое главное меню (разделы), 'islands' — острова раздела */
  function showHome(view) {
    const from = curMode;                      // из какого режима выходим — откроем его остров
    leaveCurrent();
    Object.values(sections).forEach((s) => { s.hidden = true; });
    MG.home.show(view, from);
    setHash('home');
  }

  function activate(name) {
    if (name === 'big') name = 'common';           // «Большие знаменатели» теперь стадии «Общего знаменателя»
    if (!sections[name] || !MG.modes[name]) name = 'cancel';
    leaveCurrent();
    curMode = name;
    MG.home.hide();
    Object.entries(sections).forEach(([k, s]) => { s.hidden = k !== name; });
    MG.tools.use(name);
    MG.active = MG.modes[name];
    MG.active.start();
    setHash(name);
  }

  document.getElementById('skip').addEventListener('click', () => MG.active && MG.active.skip());
  document.getElementById('home-btn').addEventListener('click', () => showHome('islands'));   // из режима — к его острову

  MG.go = activate;
  const h0 = location.hash.slice(1);
  const isMode = sections[h0] || h0 === 'big';
  /* Запуск — заставка и меню разделов. Хэш режима нужен, чтобы перезагрузка страницы вернула в тот же режим;
   * но он попадает и в сохранённую закладку, поэтому при обычном открытии его не слушаем.
   * ?nointro — открыть без заставки (с хэшем — сразу режим): для проверок. */
  const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
  const reloaded = !!nav && nav.type !== 'navigate', plain = /[?&]nointro\b/.test(location.search);
  if (isMode && (reloaded || plain)) activate(h0); else {
    showHome('sections');
    if (MG.intro && !plain) MG.intro.play();
  }

  /* iPhone держит игру в памяти и «открывает» её без загрузки: если она долго лежала свёрнутой на меню,
   * запускаем заново — с заставкой и свежей версией. Из режима ребёнка не выкидываем. */
  const AWAY = 10 * 60 * 1000;
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > AWAY && !curMode && !plain) location.reload();
    hiddenAt = 0;
  });
})();
