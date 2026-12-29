/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The Apps screen: every app in a grid, over a blurred desktop. */

import { h, move, symbol } from './kit.js';
import { apps } from './apps/index.js';
import { closeOutside, land } from './search.js';
import { icon, launching, power, searching } from './system.js';
import { open } from './windows.js';
import '../css/launcher.css';

export function mount(root) {
  let back = null;

  const field = h('input', { type: 'text', 'aria-label': 'Search apps', placeholder: 'Search', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', maxlength: '60' });
  const grid = h('div', { class: 'launch-grid' }, apps.map((app) => h('button', { type: 'button', 'data-name': app.name.toLowerCase(), on: { click: () => start(app) } }, icon(app.icon), h('span', { text: app.name }))));
  const box = h('div', { class: 'launch scrolls', role: 'dialog', 'aria-label': 'Apps', hidden: true }, h('label', { class: 'launch-field' }, symbol('magnifyingglass'), field), grid);
  // The blur is a layer of its own under the dock, so the dock stays sharp
  const haze = h('div', { class: 'launch-haze', hidden: true });

  const close = () => launching.set(false);
  const shown = () => [...grid.children].filter((el) => !el.hidden);
  function start(app) { open(app.id); close(); land(); }

  function filter() {
    const typed = field.value.trim().toLowerCase();
    for (const el of grid.children) el.hidden = !el.dataset.name.includes(typed);
  }

  field.addEventListener('input', filter);
  box.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const all = shown();
    const i = all.indexOf(document.activeElement);
    const across = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const by = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: across, ArrowUp: -across }[e.key];
    if (e.key === 'Escape') close();
    else if (i < 0 && e.key === 'Enter') all[0]?.click();
    else if (i < 0 && (e.key === 'ArrowDown' || (e.key === 'ArrowRight' && !field.value))) all[0]?.focus();
    else if (i >= 0 && by) (all[i + by] ?? (e.key === 'ArrowUp' ? field : null))?.focus();
    else {
      // Typing on an icon carries on in the field
      if (i >= 0 && e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey && !e.altKey) field.focus();
      return;
    }
    e.preventDefault();
    e.stopPropagation();
  });
  closeOutside(box, (target) => !target.closest('button, label'), close);
  root.append(haze, box);

  function play(on) {
    const [there, here] = on ? [1, 1.08] : [0, 1];
    move(haze, { clear: there }, { ms: 200, ease: 'ease-in-out' }, on ? { clear: 0 } : undefined);
    move(grid, { size: on ? 1 : 1.08 }, { ms: 250, ease: 'ease-in-out' }, { size: here });
    return move(box, { clear: there }, { ms: 200, ease: 'ease-in-out' }, on ? { clear: 0 } : undefined);
  }

  let isOn = false;
  launching.follow(async (on) => {
    if (on === isOn) return;
    isOn = on;
    box.inert = !on;
    if (on) {
      back = document.activeElement;
      searching.set(false);
      field.value = '';
      filter();
      box.hidden = false;
      haze.hidden = false;
      box.scrollTop = 0;
      // On touch screens the keyboard would cover the apps
      (matchMedia('(hover: none)').matches ? grid.firstChild : field).focus({ preventScroll: true });
      play(true);
      return;
    }
    if (back?.isConnected) back.focus({ preventScroll: true });
    back = null;
    await play(false);
    if (isOn) return; // opened again meanwhile
    box.hidden = true;
    haze.hidden = true;
  });
  power.follow((state) => { if (state !== 'on') close(); });
}
