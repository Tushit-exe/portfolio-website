/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The widgets on the desktop: open to work, my GitHub activity, and one of my apps. */

import { h, isPhone } from './kit.js';
import { featured, github, me } from './content.js';
import { icon, newTab, told } from './system.js';
import { front, open, openWindows, windowLayer } from './windows.js';
import '../css/widgets.css';

const WEEKS = 19;

/* ---------- GitHub ---------- */

function calendar(days) {
  const today = new Date();
  const start = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay() - (WEEKS - 1) * 7));
  const box = h('span', { class: 'w-days', 'aria-hidden': 'true' });
  for (let i = 0; i < WEEKS * 7; i++) {
    const day = new Date(start.getTime() + i * 864e5).toISOString().slice(0, 10);
    box.append(h('i', { class: days[day] ? `l${days[day]}` : '' }));
  }
  return box;
}

function activity() {
  const button = h('button', { type: 'button', class: 'widget w-small w-git', on: { click: () => newTab(me.github) } });
  const draw = ({ total, days }) => {
    // Everything so far happened since I joined, until that's more than a year ago
    const joined = new Date(github.joined);
    const all = Date.now() - joined.getTime() < 365 * 864e5;
    const since = all ? `since ${joined.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })}` : 'in the last year';
    button.setAttribute('aria-label', `${total} GitHub contributions ${since}. Opens my GitHub.`);
    button.replaceChildren(calendar(days), h('span', {}, h('strong', { text: total.toLocaleString('en') }), h('span', { class: 'w-soft' }, 'GitHub contributions', h('br'), since)));
  };
  draw(github);
  told('awake').then(() => fetch('/api/github', { signal: AbortSignal.timeout(9000) })).then((res) => res.json())
    .then((now) => { if (now.total >= 1 && now.days) draw(now); }).catch(() => { /* keeps the numbers it has */ });
  return button;
}

/* ---------- One of my apps ---------- */

const show = () => h('button', { type: 'button', class: 'widget w-show', 'aria-label': `${featured.name}, ${featured.status}. ${featured.line}.`, on: { click: () => open(featured.app) } },
  h('span', { class: 'w-art' }, h('img', { src: featured.picture, alt: '', draggable: 'false' })),
  h('span', { class: 'w-row' },
    h('span', { class: 'w-icon' }, icon(featured.app)),
    h('span', { class: 'w-name' }, h('strong', { text: featured.name }), h('span', { class: 'w-soft', text: featured.kind })),
    h('span', { class: 'w-status', text: featured.status })));

/* ---------- Together ---------- */

export function widgets() {
  const work = h('button', { type: 'button', class: 'widget w-small w-work', 'aria-label': `${me.status}. ${me.role}. How to reach me.`, on: { click: () => open('about') } },
    h('i', { class: 'w-dot' }), h('span', {}, h('strong', { text: me.status }), h('span', { class: 'w-soft', text: me.role })));
  const box = h('div', { class: 'widgets', role: 'group', 'aria-label': 'Widgets' }, work, activity(), show());

  /* A widget steps back while a window covers part of it */
  let frame = 0;
  const check = () => {
    frame = 0;
    // Where things are laid out, not where an animation has them for a moment
    const place = (el, left = 0, top = 0) => ({ l: left + el.offsetLeft, t: top + el.offsetTop, r: left + el.offsetLeft + el.offsetWidth, b: top + el.offsetTop + el.offsetHeight });
    const windows = isPhone() ? [] : openWindows.get().filter((w) => !w.hidden).map((w) => place(w.el));
    for (const el of box.children) {
      const r = place(el, box.offsetLeft, box.offsetTop);
      const under = windows.some((w) => w.l < r.r && w.r > r.l && w.t < r.b && w.b > r.t);
      el.classList.toggle('is-under', under);
      el.inert = under;
    }
  };
  const soon = () => { if (!frame) frame = requestAnimationFrame(() => { frame = requestAnimationFrame(check); }); };
  openWindows.follow(soon);
  front.follow(soon);
  // Moving, resizing, zooming and full screen all change these windows' places
  const places = new MutationObserver(soon);
  places.observe(windowLayer, { attributes: true, attributeFilter: ['style', 'class'], subtree: true });
  window.addEventListener('resize', soon);
  return box;
}
