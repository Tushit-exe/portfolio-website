/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Quick Look: a closer look at one file, floating over everything. */

import { clamp, h, move, symbol } from './kit.js';
import { disk, file, nameOf, openFile, peeking } from './files.js';
import { icon } from './system.js';
import { front } from './windows.js';
import '../css/quicklook.css';

export function mount(root) {
  let shown = null; // { box, stop, back }
  const shut = () => peeking.set(null);

  function fill(box, id) {
    const f = file(id);
    const p = f.project;
    box.replaceChildren(
      h('div', { class: 'peek-top' },
        h('button', { type: 'button', class: 'peek-shut', 'aria-label': 'Close', on: { click: shut } }, symbol('xmark')),
        h('strong', { text: nameOf(id) }),
        (!p || p.url) && h('button', { type: 'button', class: 'peek-open', text: p ? 'Open Link' : 'Open', on: { click: () => { shut(); openFile(id); } } })),
      h('div', { class: 'peek-body scrolls' },
        h('div', { class: 'peek-art' }, icon(f.art)),
        h('h2', { text: nameOf(id) }), h('p', { class: 'peek-kind', text: p?.kind ?? f.kind }),
        p && h('p', { class: 'peek-about', text: p.about }),
        p && h('div', { class: 'peek-tags' }, p.tags.map((tag) => h('span', { text: tag })))));
  }

  function drag(box, e) {
    if (e.button || !e.target.closest('.peek-top') || e.target.closest('button')) return;
    const stop = new AbortController();
    const { signal } = stop;
    const r = box.getBoundingClientRect();
    const [x, y] = (box.style.translate || '0px 0px').split(' ').map(parseFloat);
    box.setPointerCapture(e.pointerId);
    box.addEventListener('pointermove', (m) => {
      const left = clamp(r.left + m.clientX - e.clientX, 60 - r.width, innerWidth - 60);
      const top = clamp(r.top + m.clientY - e.clientY, 32, innerHeight - 50);
      box.style.translate = `${x + left - r.left}px ${(y || 0) + top - r.top}px`;
    }, { signal });
    for (const done of ['pointerup', 'pointercancel']) box.addEventListener(done, () => stop.abort(), { signal });
  }

  function show(id) {
    const stop = new AbortController();
    const { signal } = stop;
    const box = h('section', { class: 'peek', role: 'dialog', 'aria-label': 'Quick Look', tabindex: '-1', on: { pointerdown: (e) => drag(box, e) } });
    shown = { box, stop, back: document.activeElement };
    fill(box, id);
    root.append(box);
    box.focus({ preventScroll: true });
    move(box, {}, { spring: [500, 38] }, { size: 0.85, clear: 0 });
    window.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) shut(); }, { capture: true, signal });
    window.addEventListener('keydown', (e) => {
      const space = e.key === ' ' && !e.target.closest?.('button, input, textarea');
      if (e.key !== 'Escape' && !space) return;
      e.preventDefault();
      e.stopPropagation();
      shut();
    }, { capture: true, signal });
  }

  async function hide() {
    const { box, stop, back } = shown;
    shown = null;
    stop.abort();
    if (box.contains(document.activeElement) || document.activeElement === document.body) (back?.isConnected ? back : front.get()?.el)?.focus({ preventScroll: true });
    box.inert = true;
    await move(box, { size: 0.85, clear: 0 }, { spring: [500, 38] });
    box.remove();
  }

  peeking.follow((id) => {
    if (!file(id)) { if (shown) hide(); } else if (shown) fill(shown.box, id);
    else show(id);
  });
  disk.follow(() => { if (shown) fill(shown.box, peeking.get()); });
}
