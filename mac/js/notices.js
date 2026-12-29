/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Cards that slide in at the top right, say one thing and leave. */

import '../css/notices.css';
import { h, move, symbol } from './kit.js';
import { icon } from './system.js';

const STAY = 5000;
const SPRING = { spring: [400, 32] };
const pile = h('div', { class: 'notices', role: 'status' });

export function mount(root) { root.append(pile); }

export function tell(title, text) {
  let timer = 0;
  let gone = false;
  const leave = async () => {
    if (gone) return;
    gone = true;
    clearTimeout(timer);
    await move(card, { x: 60, clear: 0 }, SPRING);
    const below = [...pile.children].slice([...pile.children].indexOf(card) + 1);
    const from = below.map((el) => el.offsetTop);
    card.remove();
    below.forEach((el, i) => move(el, {}, SPRING, { y: from[i] - el.offsetTop }));
  };
  const hold = () => clearTimeout(timer);
  const go = () => {
    hold();
    if (!card.matches(':hover, :focus-within, .is-held')) timer = setTimeout(leave, STAY);
  };

  const card = h('div', { class: 'notice', on: { pointerenter: hold, pointerleave: go, focusin: hold, focusout: () => setTimeout(go) } },
    h('span', { class: 'notice-icon' }, icon('finder')),
    h('div', { class: 'notice-words' }, h('div', { class: 'notice-top' }, h('strong', { text: title }), h('small', { text: 'now' })), text && h('p', { text })),
    h('button', { type: 'button', class: 'notice-x', 'aria-label': 'Close', on: { click: () => leave() } }, symbol('xmark')));

  // Pushing it to the right sends it away
  card.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('button')) return;
    const stop = new AbortController();
    const { signal } = stop;
    let moved = 0;
    card.setPointerCapture(e.pointerId);
    card.classList.add('is-held');
    hold();
    card.addEventListener('pointermove', (m) => { moved = Math.max(0, m.clientX - e.clientX); card.style.transform = `translateX(${moved}px)`; }, { signal });
    const end = () => {
      stop.abort();
      card.classList.remove('is-held');
      if (moved > 80) { leave(); return; }
      card.style.transform = '';
      go();
    };
    card.addEventListener('pointerup', end, { signal });
    card.addEventListener('pointercancel', end, { signal });
  });

  pile.append(card);
  move(card, {}, SPRING, { x: 60, clear: 0 });
  go();
}
