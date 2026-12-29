/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* A question that drops down inside a window and waits for an answer. */

import { h, move } from './kit.js';
import { icon } from './system.js';

const SPRING = { spring: [520, 40] };

/** Asks over `box`. Resolves true when the red button (or Enter) is pressed, false for Cancel, Escape, or when `signal` is aborted. */
export function ask(box, { art, title, text, yes }, signal) {
  return new Promise((done) => {
    const stop = new AbortController();
    const answer = (value) => {
      if (stop.signal.aborted) return;
      stop.abort();
      veil.inert = true;
      done(value);
      move(veil, { clear: 0 }, { ms: 150, ease: 'ease-in-out' }).then(() => veil.remove());
      move(card, { y: -24, clear: 0 }, SPRING);
    };
    const card = h('div', { class: 'ask', role: 'alertdialog', 'aria-label': title, tabindex: '-1' },
      h('span', { class: 'ask-art' }, icon(art)), h('strong', { text: title }), h('p', { text }),
      h('button', { type: 'button', class: 'is-red', text: yes, on: { click: () => answer(true) } }),
      h('button', { type: 'button', text: 'Cancel', on: { click: () => answer(false) } }));
    const veil = h('div', { class: 'ask-veil' }, card);
    box.append(veil);
    card.focus({ preventScroll: true });
    move(veil, {}, { ms: 150, ease: 'ease-in-out' }, { clear: 0 });
    move(card, {}, SPRING, { y: -24, clear: 0 });
    veil.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' && (e.key !== 'Enter' || e.target !== card)) return;
      e.preventDefault();
      e.stopPropagation();
      answer(e.key === 'Enter');
    });
    signal?.addEventListener('abort', () => answer(false), { signal: stop.signal });
  });
}
