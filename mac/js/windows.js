/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The windows. One per app: open() makes it or brings it back, and tells the app what to show. */

import { cell, clamp, h, isPhone, move } from './kit.js';
import { getApp } from './apps/index.js';

const BAR = 32; // the menu bar
const DOCK = 92; // kept free for the dock
const AIR = 36; // a window that keeps its shape opens this far under the menu bar
const STEP = 22; // each new window goes this much further down and right
const EDGE = { side: 80, below: 60 }; // how much of a window always stays on screen
const SPRING = { spring: [420, 38] };

export const openWindows = cell([]); // every window, oldest first
export const front = cell(null); // the one in use, or null
export const frontName = cell('Finder'); // what the menu bar calls it
export const starting = cell(null); // id of the app whose icon is bouncing
export const filling = cell(false); // a window is in full screen

const stack = []; // back to front
const byId = (id) => openWindows.get().find((w) => w.id === id);
const layer = h('div', { class: 'windows' });
export const windowLayer = layer;

let onDesktop = false; // the desktop was clicked last, so no window is in use

const kindOf = (win) => (win.full ? 'full' : win.zoomed ? 'zoomed' : 'own');
const wholeRect = (kind) => (kind === 'full' ? { x: 0, y: 0, w: innerWidth, h: innerHeight } : { x: 0, y: BAR, w: innerWidth, h: innerHeight - BAR - (isPhone() ? 0 : DOCK) });

function draw(win) {
  const { style } = win.el;
  const kind = isPhone() && !win.full ? 'zoomed' : kindOf(win);
  const r = isPhone() ? wholeRect(kind) : win.rect;
  style.left = `${r.x}px`;
  style.top = `${r.y}px`;
  style.width = `${r.w}px`;
  style.height = `${r.h}px`;
  if (win.app.keepShape) style.setProperty('--wide', `${r.w}px`); // everything drawn on it follows from this
  win.el.classList.toggle('is-full', win.full);
  win.el.classList.toggle('is-wide', kind !== 'own');
  const [, amber, green] = win.el.querySelectorAll('.lights button');
  amber.disabled = win.full;
  if (green) green.ariaLabel = green.title = win.full ? 'Exit Full Screen' : 'Enter Full Screen';
}

function arrange() {
  stack.forEach((win, i) => { win.el.style.zIndex = i + 1; });
  const top = onDesktop ? null : [...stack].reverse().find((w) => !w.hidden) ?? null;
  for (const win of stack) {
    const active = win === top;
    win.el.classList.toggle('is-front', active);
    win.el.classList.toggle('is-behind', Boolean(top?.full) && !active);
    win.active.set(active);
  }
  front.set(top);
  frontName.set(top?.name ?? 'Finder');
  filling.set(Boolean(top?.full));
}

/** Changes how a window fills the screen, and glides it there. It remembers the place it had of its own. */
function reshape(win, change) {
  const before = kindOf(win);
  change();
  const after = kindOf(win);
  if (before === after) return;
  if (before === 'own') win.own = win.rect;
  win.rect = after === 'own' ? { ...win.own } : wholeRect(after);
  win.el.classList.add('is-gliding');
  clearTimeout(win.gliding);
  win.gliding = setTimeout(() => win.el.classList.remove('is-gliding'), 450);
  draw(win);
}

export function focusWindow(win) {
  const at = stack.indexOf(win);
  if (at < 0) return;
  onDesktop = false;
  if (at !== stack.length - 1) { stack.splice(at, 1); stack.push(win); }
  for (const other of stack) if (other !== win && other.full) reshape(other, () => { other.full = false; });
  arrange();
}

/** The desktop was clicked: every window steps back, but stays where it is. */
export function focusDesktop() {
  if (onDesktop) return;
  onDesktop = true;
  arrange();
}

/** Where a new window of an app goes, and how big it is there. */
export function startRect(app) {
  const most = innerHeight - BAR - DOCK;
  const step = (openWindows.get().length % 6) * STEP;
  if (app.keepShape) {
    // As tall as fits above the dock, in whole pixels so its edges stay sharp
    const room = most - AIR;
    const w = Math.floor(clamp(room, 320, app.size[1]) * app.keepShape);
    const tall = Math.round(w / app.keepShape);
    return { x: Math.round((innerWidth - w) / 2 - 80 + step), y: BAR + AIR + Math.round(clamp((room - tall) / 2 - 20 + step, 0, Math.max(0, room - tall))), w, h: tall };
  }
  const tall = Math.min(app.size[1], most - 24);
  const w = Math.min(app.size[0], innerWidth - 40);
  return { x: Math.max(0, (innerWidth - w) / 2 - 80 + step), y: BAR + Math.max(8, (most - tall) / 2 - 20 + step), w, h: tall };
}

/* ---------- Moving and resizing ---------- */

function track(win, handle, e, move) {
  const from = { x: e.clientX, y: e.clientY };
  const stop = new AbortController();
  const { signal } = stop;
  handle.setPointerCapture(e.pointerId);
  document.documentElement.classList.add('is-dragging');
  const start = { ...win.rect };
  handle.addEventListener('pointermove', (m) => { move(start, m.clientX - from.x, m.clientY - from.y, m); draw(win); }, { signal });
  const end = () => { stop.abort(); document.documentElement.classList.remove('is-dragging'); };
  handle.addEventListener('pointerup', end, { signal });
  handle.addEventListener('pointercancel', end, { signal });
}

function dragBy(win, e) {
  if (e.button || win.full || isPhone() || e.target.closest('button, a, input, textarea, select, [role="slider"], [data-still]')) return;
  track(win, win.el, e, (start, dx, dy) => {
    win.rect.x = clamp(start.x + dx, EDGE.side - win.rect.w, innerWidth - EDGE.side);
    win.rect.y = clamp(start.y + dy, BAR, innerHeight - EDGE.below);
  });
}

function resizeBy(win, side, e) {
  if (e.button || kindOf(win) !== 'own' || isPhone()) return;
  e.stopPropagation();
  const [minW, minH] = win.app.min;
  track(win, e.currentTarget, e, (s, dx, dy) => {
    const r = win.rect;
    if (side.includes('e')) r.w = Math.max(minW, Math.min(s.w + dx, innerWidth - s.x));
    if (side.includes('s')) r.h = Math.max(minH, Math.min(s.h + dy, innerHeight - s.y));
    if (side.includes('w')) { r.w = Math.max(minW, s.x + s.w - Math.max(0, s.x + dx)); r.x = s.x + s.w - r.w; }
    if (side.includes('n')) { r.h = Math.max(minH, s.y + s.h - Math.max(BAR, s.y + dy)); r.y = s.y + s.h - r.h; }
  });
}

/* ---------- Opening, hiding, closing ---------- */

/** The pose that puts a window on its picture in the dock. Windows grow and shrink from the middle of their lower edge. */
function inDock(win) {
  const spot = (document.querySelector(`[data-kept="${win.id}"]`) ?? document.querySelector(`[data-dock-id="${win.id}"]`))?.getBoundingClientRect();
  if (!spot?.width) return { x: 0, y: innerHeight, size: 0.1, clear: 0 };
  const { offsetLeft: left, offsetTop: top, offsetWidth: w, offsetHeight: tall } = win.el;
  return { x: spot.left + spot.width / 2 - left - w / 2, y: spot.top + spot.height / 2 - top - tall, size: spot.width / w, clear: 0 };
}

export async function closeWindow(win) {
  const at = stack.indexOf(win);
  if (at < 0) return;
  stack.splice(at, 1);
  openWindows.set(openWindows.get().filter((w) => w !== win));
  win.ending.abort();
  arrange();
  win.el.inert = true;
  await move(win.el, { size: 0.97, clear: 0 }, { ms: 160, ease: 'ease-in' });
  win.el.remove();
}
export const closeAll = () => { for (const win of [...stack]) closeWindow(win); };

export async function hideWindow(win) {
  if (!win || win.hidden || win.full) return;
  win.hidden = true;
  win.el.inert = true;
  arrange();
  openWindows.set([...openWindows.get()]);
  await move(win.el, inDock(win), { ms: 420, ease: 'cubic-bezier(.4, 0, .2, 1)' });
  if (win.hidden) win.el.classList.add('is-hidden');
}

export function showWindow(win) {
  if (win.hidden) {
    win.hidden = false;
    win.el.inert = false;
    win.el.classList.remove('is-hidden');
    move(win.el, {}, SPRING);
    openWindows.set([...openWindows.get()]);
  }
  focusWindow(win);
}

export const zoomWindow = (win) => { if (win && !isPhone() && !win.app.keepShape) { reshape(win, () => { win.zoomed = !win.zoomed; }); focusWindow(win); } };
export const fillWindow = (win) => { if (win && !win.app.keepShape) { reshape(win, () => { win.full = !win.full; }); focusWindow(win); } };

/** Opens an app, or brings its window forward. `what` tells it which place, note, page or pane to show. */
export async function open(id, what) {
  const app = getApp(id);
  if (!app) return;
  const old = byId(id);
  if (old) {
    showWindow(old);
    if (what !== undefined) { old.what = what; old.view?.show?.(what); }
    return;
  }

  const win = {
    id, app, name: app.name, title: app.label ?? app.name, rect: startRect(app), zoomed: false, full: false, hidden: false, view: null,
    active: cell(true), own: null, ending: new AbortController(), what,
    close: () => closeWindow(win), hide: () => hideWindow(win), zoom: () => zoomWindow(win), fill: () => fillWindow(win),
  };
  win.signal = win.ending.signal;
  const light = (kind, label, run) => h('button', { type: 'button', class: kind, 'aria-label': label, title: label, on: { click: run } });
  win.body = h('div', { class: 'win-body' });
  win.el = h('section', { class: `win app-${id} ${app.keepShape ? 'keeps-shape' : ''}`, role: 'dialog', 'aria-label': app.label ?? app.name, tabindex: '-1' },
    win.body,
    app.frames && h('div', { class: 'win-shield' }),
    h('div', { class: 'lights', 'data-drag': Boolean(app.keepShape) }, light('red', 'Close', win.close), light('amber', 'Minimize', win.hide), !app.keepShape && light('green', 'Enter Full Screen', (e) => (e.altKey ? win.zoom() : win.fill()))),
    !app.keepShape && ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((side) => h('i', { class: `grip ${side}`, on: { pointerdown: (e) => resizeBy(win, side, e) } })));
  win.el.addEventListener('pointerdown', () => focusWindow(win), true);
  win.el.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-drag]')) dragBy(win, e); });
  let onBar = false; // while it's dragged the window itself gets the pointer, so the press says where it was
  win.body.addEventListener('pointerdown', (e) => { onBar = Boolean(e.target.closest('[data-drag]') && !e.target.closest('button, a, input, textarea, [data-still]')); });
  win.el.addEventListener('dblclick', () => { if (onBar && !win.full) zoomWindow(win); });

  layer.append(win.el);
  stack.push(win);
  openWindows.set([...openWindows.get(), win]);
  draw(win);
  focusWindow(win);
  move(win.el, {}, SPRING, { size: 0.96, clear: 0 });
  starting.set(id);
  setTimeout(() => { if (starting.get() === id) starting.set(null); }, 800);
  try {
    const { build } = await app.load();
    if (win.signal.aborted) return;
    win.view = build(win, win.what) || {};
    if (!win.el.contains(document.activeElement) && front.get() === win) win.el.focus({ preventScroll: true });
  } catch (error) {
    console.error(error);
    win.body.replaceChildren(h('div', { class: 'toolbar', 'data-drag': true }), h('div', { class: 'win-broken' },
      h('strong', { text: `${app.name} quit unexpectedly.` }), h('p', { text: 'Close it and open it again. The rest of the desktop still works.' })));
  }
}

export const appIsOpen = (id) => Boolean(byId(id));
export const windowOf = byId;

window.addEventListener('resize', () => {
  for (const win of stack) {
    if (win.app.keepShape && !isPhone()) { const { w, h: tall } = startRect(win.app); Object.assign(win.rect, { w, h: tall }); }
    if (kindOf(win) !== 'own') win.rect = wholeRect(kindOf(win));
    else {
      const r = win.rect;
      r.w = Math.min(r.w, innerWidth);
      r.h = Math.min(r.h, innerHeight - BAR);
      r.x = clamp(r.x, 0, innerWidth - r.w);
      r.y = clamp(r.y, BAR, Math.max(BAR, innerHeight - r.h - (win.app.keepShape ? DOCK : 0)));
    }
    draw(win);
  }
});

/** The strip at the top of an app. Dragging it moves the window. */
export const toolbar = ({ title, left = [], middle, right = [], lights = true, cls = '' } = {}) => h('div', { class: `toolbar ${lights ? 'has-lights' : ''} ${cls}`, 'data-drag': true },
  ...left, title !== undefined && (title instanceof Node ? title : h('div', { class: 'toolbar-title', text: title })),
  middle ? h('div', { class: 'toolbar-middle' }, middle) : h('div', { class: 'toolbar-gap' }), ...right);
