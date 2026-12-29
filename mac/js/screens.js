/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* What covers the desktop when it isn't on: starting up, locked, asleep and switched off. */

import '../css/screens.css';
import { h, symbol, wait } from './kit.js';
import { me, wallpapers, welcome } from './content.js';
import { tell } from './notices.js';
import { power, told, wallpaper } from './system.js';

const kept = (key) => { try { return sessionStorage.getItem(key) !== null; } catch { return false; } };
const keep = (key) => { try { sessionStorage.setItem(key, 'true'); } catch { /* private window */ } };
const drop = (key) => { try { sessionStorage.removeItem(key); } catch { /* private window */ } };

export function mount(root) {
  const time = h('div', { class: 'lock-time' });
  const date = h('div', { class: 'lock-date' });
  const bar = h('i');
  const paper = h('img', { class: 'lock-paper', alt: '', draggable: 'false' });
  const unlock = h('button', { type: 'button', class: 'lock-hint', text: 'Click or press any key to unlock' });
  const start = h('button', { type: 'button', class: 'start-button', on: { click: () => power.set('starting') } }, h('i', {}, symbol('power')), h('span', { text: 'Power On' }));
  const layer = h('div', { class: 'screens' },
    h('div', { class: 'screen-start', role: 'img', 'aria-label': 'Starting up' }, h('img', { src: '/mac/icons/apple.png', alt: '', draggable: 'false' }), h('div', { class: 'start-bar' }, bar)),
    h('div', { class: 'screen-lock' }, paper, h('div', { class: 'lock-haze' }),
      h('div', { class: 'lock-top' }, date, time),
      h('div', { class: 'lock-me' }, h('span', { class: 'face', 'aria-hidden': 'true', text: me.initials }), h('strong', { text: me.name }), unlock)),
    h('div', { class: 'screen-sleep' }), h('div', { class: 'screen-off' }, start));
  root.append(layer);

  /* Nothing under the layer can be reached while it shows, not even things added meanwhile */
  const shut = new Set();
  const shutAll = () => {
    for (const el of root.children) if (el !== layer && !el.inert) { el.inert = true; shut.add(el); }
  };
  const added = new MutationObserver(shutAll);

  const begin = async (signal) => {
    bar.style.width = '0';
    await told('awake', signal);
    for (let done = 0; done < 100 && !signal.aborted;) {
      await wait(90);
      done = Math.min(100, done + Math.random() * 9 + 2);
      bar.style.width = `${done}%`;
    }
    await wait(400);
    if (signal.aborted) return;
    keep('booted');
    power.set('on');
    await wait(800);
    tell(welcome.title, welcome.body);
  };

  const tick = () => {
    const now = new Date();
    time.textContent = `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`;
    date.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  };

  const press = () => power.set(power.get() === 'asleep' ? 'locked' : 'on');

  const listen = (signal) => {
    layer.addEventListener('click', press, { signal });
    window.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.repeat) return;
      if (!e.metaKey && !e.ctrlKey) e.preventDefault();
      press();
    }, { capture: true, signal });
  };

  if (kept('booted')) power.set('on');

  let during = null; // aborted when the state changes
  let back = null; // what had the focus before
  power.follow((state) => {
    during?.abort();
    during = new AbortController();
    const { signal } = during;
    const on = state === 'on';
    if (!on && !shut.size) back = document.activeElement;
    layer.dataset.state = state;
    layer.inert = on;

    if (on) {
      added.disconnect();
      for (const el of shut) el.inert = false;
      shut.clear();
      if (back?.isConnected && back !== document.body) back.focus({ preventScroll: true });
      back = null;
      return;
    }
    shutAll();
    added.observe(root, { childList: true });

    if (state === 'starting' || state === 'off') drop('booted');
    if (state === 'starting') begin(signal);
    if (state === 'locked') {
      paper.src = wallpapers.find((w) => w.id === wallpaper.get()).src;
      tick();
      const clock = setInterval(tick, 1000);
      signal.addEventListener('abort', () => clearInterval(clock));
      unlock.focus({ preventScroll: true });
    }
    if (state === 'locked' || state === 'asleep') listen(signal);
    if (state === 'off') start.focus({ preventScroll: true });
  });
}
