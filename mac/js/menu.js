/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Pop-up menus, used by right-clicks, the menu bar and the dock.
   An entry is '-' for a line, or { label, run, off, ticked, keys }. */

import { clamp, h, symbol } from './kit.js';

let shown = null;

export function hideMenu() {
  if (!shown) return;
  const { box, stop, back, onHide } = shown;
  shown = null;
  stop.abort();
  box.remove();
  if (box.contains(document.activeElement) || document.activeElement === document.body) back?.focus?.({ preventScroll: true });
  onHide?.();
}

/** Shows a menu at a point, or hanging from `under` (above it when `up`). Returns its element. */
export function showMenu(entries, { x = 0, y = 0, under, up = false, small = false, onHide, onSide, label = 'Menu' } = {}) {
  hideMenu();
  const stop = new AbortController();
  const items = [];
  const box = h('div', { class: `menu ${small ? 'is-small' : ''}`, role: 'menu', 'aria-label': label, tabindex: '-1' },
    entries.filter(Boolean).map((entry) => {
      if (entry === '-') return h('hr');
      const item = h('button', {
        type: 'button', role: entry.ticked === undefined ? 'menuitem' : 'menuitemradio', 'aria-checked': entry.ticked === undefined ? null : String(entry.ticked),
        disabled: entry.off, tabindex: '-1',
        on: { click: () => choose(item, entry), pointerenter: () => item.focus({ preventScroll: true }), pointerleave: () => box.focus({ preventScroll: true }) },
      }, entry.ticked === undefined ? null : h('i', { class: 'tick' }, entry.ticked ? symbol('checkmark') : ''), h('span', { text: entry.label }), entry.keys && h('kbd', { text: entry.keys }));
      if (!entry.off) items.push(item);
      return item;
    }));
  document.getElementById('mac').append(box);
  under?.classList.add('has-menu');

  // The chosen entry blinks, the menu fades, and then it happens
  let chosen = false;
  function choose(item, entry) {
    if (chosen) return;
    chosen = true;
    box.classList.add('is-done');
    item.classList.add('is-picked');
    setTimeout(() => box.classList.add('is-fading'), 170);
    setTimeout(() => { if (shown?.box === box) hideMenu(); entry.run?.(); }, 300);
  }

  const { offsetWidth: w, offsetHeight: tall } = box;
  const place = () => {
    if (under) {
      const r = under.getBoundingClientRect();
      x = up ? r.left + r.width / 2 - w / 2 : r.left;
      y = up ? r.top - tall - 12 : 32;
    } else if (y + tall > innerHeight - 6) y -= tall;
    box.style.left = `${clamp(x, 10, innerWidth - w - 10)}px`;
    box.style.top = `${clamp(y, 6, innerHeight - tall - 6)}px`;
    if (up && box.isConnected) requestAnimationFrame(place); // icons in the dock grow and move
  };
  place();

  shown = { box, stop, back: document.activeElement, onHide: () => { under?.classList.remove('has-menu'); onHide?.(); } };
  box.focus({ preventScroll: true });
  const { signal } = stop;
  window.addEventListener('pointerdown', (e) => { if (!box.contains(e.target) && !under?.contains(e.target)) hideMenu(); }, { capture: true, signal });
  window.addEventListener('blur', () => hideMenu(), { signal });
  window.addEventListener('resize', () => hideMenu(), { signal });
  window.addEventListener('keydown', (e) => {
    const at = items.indexOf(document.activeElement);
    const go = (i) => items[(i + items.length) % items.length]?.focus();
    if (e.key === 'Escape') hideMenu();
    else if (e.key === 'ArrowDown') go(at + 1);
    else if (e.key === 'ArrowUp') go(at < 0 ? -1 : at - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(-1);
    else if (onSide && e.key === 'ArrowRight') onSide(1);
    else if (onSide && e.key === 'ArrowLeft') onSide(-1);
    else if (e.key === 'Tab') hideMenu();
    else if (e.key !== 'Enter' && e.key !== ' ') return;
    else if (at >= 0) return; // the button handles it
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true, signal });
  return box;
}
