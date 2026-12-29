/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* System Settings: light or dark, wallpaper, brightness, and what this is. */

import '../../css/settings.css';
import { h, symbol } from '../kit.js';
import { me, wallpapers } from '../content.js';
import { brightnessSlider } from '../control.js';
import { look, wallpaper } from '../system.js';
import { toolbar } from '../windows.js';

function appearance(signal) {
  const choice = (id, name) => {
    const input = h('input', { type: 'radio', name: 'look', value: id, on: { change: () => look.set(id) } });
    look.follow((now) => { input.checked = now === id; }, signal);
    return h('label', { class: 'look' }, input, h('span', { class: `look-art is-${id}` }, h('i')), h('span', { text: name }));
  };
  return h('div', { class: 'set-card' }, h('div', { class: 'set-row' }, h('span', { id: 'look-name', text: 'Appearance' }),
    h('div', { class: 'looks', role: 'radiogroup', 'aria-labelledby': 'look-name' }, choice('auto', 'Auto'), choice('light', 'Light'), choice('dark', 'Dark'))));
}

/** Gets the big pictures one by one, so choosing one shows it at once. */
async function fetchAhead(signal) {
  for (const { src } of wallpapers) {
    if (signal.aborted) return;
    const img = new Image();
    img.src = src;
    await img.decode().catch(() => {});
  }
}

function wallpaperPane(signal) {
  const big = h('img', { alt: '', draggable: 'false' });
  const name = h('strong');
  const choices = wallpapers.map((w) => {
    const button = h('button', { type: 'button', title: w.name, 'aria-label': w.name, style: { background: w.colour }, on: { click: () => wallpaper.set(w.id) } },
      h('img', { src: w.small, alt: '', draggable: 'false' }));
    return { id: w.id, button };
  });
  wallpaper.follow((id) => {
    const now = wallpapers.find((w) => w.id === id);
    big.src = now.small;
    name.textContent = now.name;
    for (const c of choices) c.button.setAttribute('aria-pressed', c.id === id);
  }, signal);
  fetchAhead(signal);
  return [
    h('div', { class: 'set-card paper-now' }, big, h('div', {}, name, h('p', { text: 'Picture' }))),
    h('div', { class: 'paper-all', role: 'group', 'aria-label': 'Wallpapers' }, choices.map((c) => c.button)),
  ];
}

const displays = (signal) => h('div', { class: 'set-card' }, h('div', { class: 'set-row' }, h('span', { text: 'Brightness' }),
  h('div', { class: 'set-bright' }, symbol('sun-max', 'is-small'), brightnessSlider(signal), symbol('sun-max'))));

function about() {
  const row = (name, value) => h('div', { class: 'set-row' }, h('dt', { text: name }), h('dd', {}, value));
  return [
    h('div', { class: 'set-me can-select' }, h('span', { class: 'face', 'aria-hidden': 'true', text: me.initials }), h('h2', { text: me.name }), h('p', { text: me.email })),
    h('dl', { class: 'set-card' },
      row('Name', `${me.user}'s Portfolio`),
      row('Built with', 'JavaScript and CSS'),
      row('Source', h('a', { href: me.github, target: '_blank', rel: 'noopener noreferrer', text: 'View on GitHub' }))),
  ];
}

const panes = [
  { id: 'appearance', name: 'Appearance', art: 'paintpalette', fill: appearance },
  { id: 'wallpaper', name: 'Wallpaper', art: 'photo-on-rectangle', fill: wallpaperPane },
  { id: 'displays', name: 'Displays', art: 'sun-max', fill: displays },
  { id: 'about', name: 'About', art: 'info-circle', fill: about },
];

export function build(win, what) {
  let during = null; // aborted when another pane takes over
  win.signal.addEventListener('abort', () => during?.abort());

  const title = h('h1', { class: 'toolbar-title' });
  const inside = h('div', { class: 'set-pane scrolls' });
  const buttons = panes.map((p) => h('button', { type: 'button', on: { click: () => show(p.id) } }, h('i', { class: `set-badge is-${p.id}` }, symbol(p.art)), h('span', { text: p.name })));

  function show(id) {
    const at = panes.findIndex((p) => p.id === id);
    if (at < 0) return;
    during?.abort();
    during = new AbortController();
    title.textContent = panes[at].name;
    buttons.forEach((b, i) => { if (i === at) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    inside.replaceChildren(...[panes[at].fill(during.signal)].flat());
    inside.scrollTop = 0;
  }

  win.body.append(
    h('div', { class: 'side' },
      h('div', { class: 'set-top', 'data-drag': true }),
      h('button', { type: 'button', class: 'set-owner', on: { click: () => show('about') } }, h('span', { class: 'face', 'aria-hidden': 'true', text: me.initials }), h('span', {}, h('strong', { text: me.name }), h('small', { text: me.role }))),
      h('nav', { class: 'side-list', 'aria-label': 'Settings' }, buttons)),
    h('div', { class: 'main' }, toolbar({ title, lights: false }), inside));
  show('appearance');
  show(what);
  return { show };
}
