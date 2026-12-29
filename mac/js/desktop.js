/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The wallpaper and the icons on it. */

import { calm, clamp, h } from './kit.js';
import { wallpapers } from './content.js';
import { disk, listing, nameOf, openFile, peeking, toTrash } from './files.js';
import { showMenu } from './menu.js';
import { dark, icon, launching, look, power, searching, wallpaper } from './system.js';
import { widgets } from './widgets.js';
import { focusDesktop, front, open } from './windows.js';

/* ---------- Wallpaper: loaded first, then faded in over the old one ---------- */

function paper() {
  const box = h('div', { class: 'paper' });
  let turn = 0;
  wallpaper.follow(async (id) => {
    const mine = ++turn;
    const pick = wallpapers.find((w) => w.id === id) ?? wallpapers[0];
    const sheet = h('div', { class: 'sheet', style: { background: pick.colour } }, h('img', { src: pick.src, alt: '', draggable: 'false' }));
    const first = !box.children.length;
    // What the glass of the widgets looks like without its blur: darker, with a touch of the wallpaper
    document.documentElement.style.setProperty('--far', pick === wallpapers[0] ? 'rgb(34 13 17 / .86)' : `rgb(${[22, 9, 12].map((dark, n) => Math.round((dark + parseInt(pick.colour.slice(1 + n * 2, 3 + n * 2), 16)) / 2)).join(' ')} / .86)`);
    // On upright screens the page around the frame shows the same picture at the sides
    try { window.frameElement?.parentElement?.style.setProperty('--wallpaper', `url("${pick.src}")`); } catch { /* not ours */ }
    if (first) { box.append(sheet); return; }
    await sheet.firstChild.decode().catch(() => {});
    if (mine !== turn) return; // another one was picked meanwhile
    box.append(sheet);
    if (!calm()) await sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: 'ease-in-out' }).finished.catch(() => {});
    while (box.firstChild !== sheet && sheet.isConnected) box.firstChild.remove();
  });
  return box;
}

/* ---------- Icons ---------- */

export function mount(root) {
  let chosen = new Set();
  const list = h('div', { class: 'desk', role: 'listbox', 'aria-label': 'Desktop', 'aria-multiselectable': 'true', tabindex: '-1' });
  const ghost = h('div', { class: 'lasso', hidden: true });
  const mark = () => {
    for (const el of list.querySelectorAll('.desk-icon')) {
      const on = chosen.has(el.dataset.iconId);
      el.classList.toggle('is-chosen', on);
      el.setAttribute('aria-selected', String(on));
    }
  };
  const pick = (ids) => { chosen = new Set(ids); mark(); };

  /* Icons can be put anywhere on the desktop, and stay there until the page is loaded again */
  const moved = new Map(); // id: how far from its first place
  const put = (el, id) => { const { x = 0, y = 0 } = moved.get(id) ?? {}; el.style.translate = `${x}px ${y}px`; };
  function carry(el, f, e) {
    if (e.button) return;
    const from = { x: 0, y: 0, ...moved.get(f.id) };
    const r = el.getBoundingClientRect();
    let going = false;
    const stop = new AbortController();
    const { signal } = stop;
    window.addEventListener('pointermove', (m) => {
      const [dx, dy] = [m.clientX - e.clientX, m.clientY - e.clientY];
      if (!going && Math.hypot(dx, dy) < 3) return;
      going = true;
      el.classList.add('is-moving');
      moved.set(f.id, { x: from.x + clamp(dx, -r.left, innerWidth - r.right), y: from.y + clamp(dy, 32 - r.top, innerHeight - r.top - 100) });
      put(el, f.id);
    }, { signal });
    const end = (up) => {
      stop.abort();
      el.classList.remove('is-moving');
      if (going && document.elementFromPoint(up.clientX, up.clientY)?.closest('[data-dock-id="trash"]')) toTrash([f.id]);
    };
    for (const what of ['pointerup', 'pointercancel']) window.addEventListener(what, end, { signal });
  }

  function render() {
    const files = listing('desktop');
    chosen = new Set([...chosen].filter((id) => files.some((f) => f.id === id)));
    list.replaceChildren(...files.map((f) => {
      const el = h('div', {
        class: 'desk-icon', role: 'option', 'aria-label': nameOf(f.id), 'aria-selected': 'false', tabindex: '0', 'data-icon-id': f.id,
        on: {
          pointerdown: (e) => { if (!chosen.has(f.id) && !e.button) pick([f.id]); carry(el, f, e); },
          // Double-click with a mouse, a single tap with a finger
          dblclick: () => openFile(f.id),
          click: (e) => { if (e.pointerType === 'touch') openFile(f.id); },
          focus: () => { if (!chosen.has(f.id)) pick([f.id]); },
          keydown: (e) => {
            const all = [...list.children];
            const at = all.indexOf(el);
            if (e.key === 'Enter') openFile(f.id);
            else if (e.key === 'ArrowDown') all[at + 1]?.focus();
            else if (e.key === 'ArrowUp') all[at - 1]?.focus();
            else return;
            e.preventDefault();
          },
        },
      }, h('span', { class: 'desk-art' }, icon(f.art)), h('span', { class: 'desk-name', text: nameOf(f.id) }));
      put(el, f.id);
      return el;
    }));
    mark();
  }
  disk.follow(render);
  front.follow((win) => list.classList.toggle('is-active', !win));
  window.addEventListener('keydown', (e) => {
    if (front.get() || peeking.get() || power.get() !== 'on' || searching.get() || launching.get() || e.target.closest('input, textarea, button')) return;
    const command = e.metaKey || e.ctrlKey;
    if (e.key === ' ' && chosen.size === 1) peeking.set([...chosen][0]);
    else if (command && e.key === 'Backspace') { toTrash([...chosen]); pick([]); } else if (command && e.key === 'a') pick([...list.children].map((el) => el.dataset.iconId));
    else return;
    e.preventDefault();
  });


  const ground = h('div', { class: 'ground' }, widgets(), list, ghost);
  ground.addEventListener('contextmenu', (e) => {
    if (e.target.closest('.widget')) return;
    e.preventDefault();
    showMenu([
      { label: 'Get Info', run: () => open('about') },
      { label: 'Open Projects', run: () => open('app-store', 'discover') }, '-',
      { label: 'Change Wallpaper…', run: () => open('settings', 'wallpaper') },
      { label: dark.get() ? 'Use Light Mode' : 'Use Dark Mode', run: () => look.set(dark.get() ? 'light' : 'dark') }, '-',
      { label: 'New Terminal Window', run: () => open('terminal') },
    ], { x: e.clientX, y: e.clientY, label: 'Desktop' });
  });

  ground.addEventListener('pointerdown', (e) => { if (!e.target.closest('.widget')) focusDesktop(); });

  // Drag across the desktop to choose several
  ground.addEventListener('pointerdown', (e) => {
    if (e.button || e.pointerType === 'touch' || e.target.closest('.desk-icon, .widget')) return;
    pick([]);
    const stop = new AbortController();
    const { signal } = stop;
    ground.setPointerCapture(e.pointerId);
    ground.addEventListener('pointermove', (m) => {
      const [l, r] = [e.clientX, m.clientX].sort((a, b) => a - b);
      const [t, b] = [e.clientY, m.clientY].sort((a, c) => a - c);
      ghost.hidden = false;
      Object.assign(ghost.style, { left: `${l}px`, top: `${t}px`, width: `${r - l}px`, height: `${b - t}px` });
      pick([...list.children].filter((el) => { const q = el.getBoundingClientRect(); return q.left < r && q.right > l && q.top < b && q.bottom > t; }).map((el) => el.dataset.iconId));
    }, { signal });
    const end = () => { stop.abort(); ghost.hidden = true; };
    ground.addEventListener('pointerup', end, { signal });
    ground.addEventListener('pointercancel', end, { signal });
  });

  root.append(paper(), ground);
}
