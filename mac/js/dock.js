/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The dock: grows under the pointer on computers, folds into one button on phones. */

import { calm, clamp, h, move, symbol } from './kit.js';
import { apps, getApp } from './apps/index.js';
import { disk, listing, toTrash } from './files.js';
import { showMenu } from './menu.js';
import { icon, launching, setIcon } from './system.js';
import { closeWindow, filling, hideWindow, open, openWindows, showWindow, starting, windowOf } from './windows.js';

const LARGE = 84;
const REACH = 170; // how far from the pointer icons still grow
const ORDER = ['finder', 'apps', 'app-store', 'only-gains', 'nody-quest', 'safari', 'about', 'notes', 'terminal', 'mail', 'music', 'settings'];
const small = (many) => clamp((innerWidth - 60) / many, 30, 56); // so they all fit

function choose(id) {
  if (id === 'apps') { launching.set(!launching.get()); return; }
  launching.set(false);
  if (id === 'trash') open('finder', 'trash');
  else open(id);
}

function menuFor(id) {
  if (id === 'trash') return [{ label: 'Open', run: () => choose(id) }, '-', { label: 'Empty Trash', off: !listing('trash').length, run: () => open('finder', 'trash/empty') }];
  const win = windowOf(id);
  const hide = { label: 'Hide', run: () => hideWindow(win) };
  if (id === 'finder') return [{ label: 'New Finder Window', run: () => open('finder') }, win && hide];
  if (!win) return [{ label: 'Open', run: () => open(id) }];
  return [{ label: 'Show', run: () => showWindow(win) }, '-', hide, { label: 'Quit', run: () => closeWindow(win) }];
}

export function mount(root) {
  const facts = {
    apps: ['Apps', 'apps'], trash: ['Trash', 'files/trash'],
    ...Object.fromEntries(apps.map((a) => [a.id, [a.name, a.icon]])),
  };
  const make = (id, inPhone) => {
    const [name, art] = facts[id];
    const button = h('button', {
      type: 'button', class: 'dock-item', 'aria-label': name, 'data-dock-id': inPhone ? null : id,
      on: { click: () => { choose(id); setFold(false); }, contextmenu: (e) => { e.preventDefault(); if (id !== 'apps') menuOver(button, id, name); } },
    }, icon(art), inPhone ? null : h('span', { class: 'dock-name', text: name }));
    return button;
  };

  /* ---------- Computers ---------- */

  const row = h('div', { class: 'dock-row' }, ORDER.map((id) => make(id)));
  const kept = h('div', { class: 'dock-row' });
  const bin = make('trash');
  const bar = h('nav', { class: 'dock', 'aria-label': 'Dock' }, row, h('i', { class: 'dock-line' }), kept, h('div', { class: 'dock-row' }, bin));
  const strip = h('div', { class: 'dock-strip' }, bar);

  /* Icons near the pointer swell. Every step of the pointer decides how big each one gets, by how far away it is right then. */
  let pointer = null;
  let frame = 0;
  let before = 0;
  const moving = new Map(); // item: { size, speed, aim }
  const items = () => [...bar.querySelectorAll('.dock-item')];
  const paint = (now) => {
    const time = Math.min(40, now - before || 16);
    before = now;
    let busy = false;
    for (const [item, it] of moving) {
      // A light, stiff spring, worked out four times a millisecond so it stays steady
      for (let n = 0; n < time * 4; n++) {
        it.speed += (((it.aim - it.size) * 520 - it.speed * 42) / 0.2) * 0.00025;
        it.size += it.speed * 0.00025;
      }
      if (Math.abs(it.aim - it.size) < 0.05 && Math.abs(it.speed) < 1) { it.size = it.aim; it.speed = 0; } else busy = true;
      item.style.setProperty('--size', `${it.size}px`);
    }
    frame = busy ? requestAnimationFrame(paint) : 0;
  };
  const point = (x) => {
    if (x === pointer || calm()) return;
    pointer = x;
    const all = items();
    const each = small(all.length);
    for (const item of all) {
      const { left, width } = item.getBoundingClientRect();
      const near = x === null ? 0 : clamp(1 - Math.abs(x - left - width / 2) / REACH, 0, 1);
      const it = moving.get(item) ?? { size: each, speed: 0 };
      it.aim = each + (LARGE - each) * Math.sin((near * Math.PI) / 2);
      moving.set(item, it);
    }
    if (!frame) { before = performance.now(); frame = requestAnimationFrame(paint); }
  };
  bar.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') point(Math.floor(e.clientX)); });
  bar.addEventListener('pointerleave', () => point(null));
  // Moving over an open menu counts as moving over the dock
  function menuOver(button, id, name) {
    const box = showMenu(menuFor(id), { under: button, up: true, small: true, label: name, onHide: () => { if (!bar.matches(':hover')) point(null); } });
    box.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') point(Math.floor(e.clientX)); });
    box.addEventListener('pointerleave', () => point(null));
  }
  const fit = () => {
    const all = items();
    for (const item of moving.keys()) if (!all.includes(item)) moving.delete(item);
    bar.style.setProperty('--size', `${small(all.length)}px`);
  };
  fit();
  window.addEventListener('resize', () => { moving.clear(); for (const item of items()) item.style.removeProperty('--size'); fit(); });

  // Files can be dropped on the Trash
  bin.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('text/mac-files')) { e.preventDefault(); bin.classList.add('is-target'); } });
  bin.addEventListener('dragleave', () => bin.classList.remove('is-target'));
  bin.addEventListener('drop', (e) => { e.preventDefault(); bin.classList.remove('is-target'); toTrash(JSON.parse(e.dataTransfer.getData('text/mac-files') || '[]')); });

  disk.follow(() => setIcon(bin.querySelector('img'), listing('trash').length ? 'files/trash-full' : 'files/trash'));
  openWindows.follow((all) => {
    for (const item of row.children) item.classList.toggle('is-open', item.dataset.dockId === 'finder' || all.some((w) => w.id === item.dataset.dockId));
    kept.replaceChildren(...all.filter((w) => w.hidden).map((w) => h('button', { type: 'button', class: 'dock-item dock-kept', 'aria-label': `Show ${w.title}`, 'data-kept': w.id, on: { click: () => showWindow(w) } },
      h('span', { class: 'dock-pane' }, icon(getApp(w.id).icon)), h('span', { class: 'dock-name', text: w.title }))));
    fit();
  });
  // An app that starts hops twice
  starting.follow((id) => {
    const item = [...row.children].find((el) => el.dataset.dockId === id);
    if (!item || calm()) return;
    const hop = [[0, 0], [-26, 0.3], [0, 0.55], [-13, 0.78], [0, 1]];
    item.animate(hop.map(([y, offset]) => ({ transform: `translateY(${y}px)`, offset, easing: 'ease-in-out' })), 900);
  });

  // In full screen it waits below the edge
  let peeking = false;
  let away = false;
  const place = () => {
    const now = filling.get() && !peeking;
    if (now === away) return;
    away = now;
    move(strip, { y: away ? 120 : 0 }, { spring: [400, 40] });
  };
  const peek = (on) => { peeking = on; place(); };
  const edge = h('div', { class: 'dock-edge', on: { pointerenter: () => peek(true) } });
  bar.addEventListener('pointerleave', () => peek(false));
  filling.follow((on) => { edge.hidden = !on; place(); });

  /* ---------- Phones ---------- */

  const fold = h('button', { type: 'button', class: 'fold', 'aria-expanded': 'false', 'aria-label': 'Show Dock', on: { click: () => setFold(!pocket.classList.contains('is-open')) } }, symbol('chevron-up'));
  const pocket = h('nav', { class: 'pocket', 'aria-label': 'Dock' }, h('div', { class: 'pocket-items' }, [...ORDER, 'trash'].map((id) => make(id, true))), fold);
  function setFold(on) {
    pocket.classList.toggle('is-open', on);
    fold.setAttribute('aria-expanded', String(on));
    fold.setAttribute('aria-label', on ? 'Hide Dock' : 'Show Dock');
    pocket.firstChild.inert = !on;
  }
  setFold(false);

  root.append(edge, strip, pocket);
}
