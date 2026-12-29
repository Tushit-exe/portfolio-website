/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The bar along the top: menus on the left, status on the right. */

import { h, symbol } from './kit.js';
import { me } from './content.js';
import { hideMenu, showMenu } from './menu.js';
import { dark, look, newTab, power, searching } from './system.js';
import { closeAll, closeWindow, fillWindow, filling, front, frontName, hideWindow, open, openWindows, showWindow, zoomWindow } from './windows.js';
import { tell } from './notices.js';
import { controlCentre } from './control.js';

const copy = async (text, what) => {
  try { await navigator.clipboard.writeText(text); tell('Copied', `${what} copied to clipboard.`); } catch { tell("Couldn't copy", text); }
};

/** The menus, made fresh each time one opens so they match what's on screen. */
function menus() {
  const win = front.get();
  const name = frontName.get();
  const fixed = !win || win.app.keepShape;
  return {
    Apple: [
      { label: 'About This Mac', run: () => open('about') }, '-',
      { label: 'System Settings…', run: () => open('settings') }, '-',
      { label: 'Sleep', run: () => power.set('asleep') },
      { label: 'Restart…', run: () => { closeAll(); power.set('starting'); } },
      { label: 'Shut Down…', run: () => { closeAll(); power.set('off'); } }, '-',
      { label: 'Lock Screen', run: () => power.set('locked') },
    ],
    [name]: [
      { label: 'About This Portfolio', run: () => open('settings', 'about') }, '-',
      { label: `Hide ${name}`, off: !win, run: () => hideWindow(win) },
      { label: `Quit ${name}`, off: !win, run: () => closeWindow(win) },
    ],
    File: [
      { label: 'New Finder Window', run: () => open('finder') },
      { label: 'New Terminal Window', run: () => open('terminal') },
      { label: 'New Message', run: () => open('mail') }, '-',
      { label: 'Close Window', off: !win, run: () => closeWindow(win) },
    ],
    Edit: [
      { label: 'Copy Email Address', run: () => copy(me.email, 'Email address') },
      { label: 'Copy Portfolio Link', run: () => copy(location.origin, 'Portfolio link') },
    ],
    View: [
      { label: win?.full ? 'Exit Full Screen' : 'Enter Full Screen', off: fixed, run: () => fillWindow(win) }, '-',
      { label: 'Dark Mode', ticked: dark.get(), run: () => look.set(dark.get() ? 'light' : 'dark') },
    ],
    Go: [
      { label: 'Projects', run: () => open('finder', 'projects') },
      { label: 'Documents', run: () => open('finder', 'documents') },
      { label: 'Applications', run: () => open('finder', 'applications') },
      { label: 'Experience', off: true }, '-',
      { label: 'GitHub', run: () => newTab(me.github) },
      { label: 'LinkedIn', run: () => newTab(me.linkedin) },
    ],
    Window: [
      { label: 'Minimize', off: !win || win.full, run: () => hideWindow(win) },
      { label: 'Zoom', off: fixed || win.full, run: () => zoomWindow(win) },
      { label: win?.full ? 'Exit Full Screen' : 'Enter Full Screen', off: fixed, run: () => fillWindow(win) },
      ...(openWindows.get().length ? ['-'] : []),
      ...openWindows.get().map((w) => ({ label: w.title, ticked: w === win, run: () => showWindow(w) })),
    ],
    Help: [
      { label: 'Terminal Commands', run: () => open('terminal') },
      { label: `Contact ${me.first}…`, run: () => open('mail') }, '-',
      { label: 'View Source on GitHub', run: () => newTab(me.github) },
    ],
  };
}

function battery() {
  const spot = h('span', { class: 'bar-battery', role: 'img', hidden: true });
  const charge = symbol('bolt-fill');
  navigator.getBattery?.().then((b) => {
    const show = () => {
      const full = Math.round(b.level * 100);
      spot.hidden = false;
      spot.style.setProperty('--level', b.level);
      charge.hidden = !b.charging;
      spot.classList.toggle('is-low', b.level <= 0.2 && !b.charging);
      spot.setAttribute('aria-label', `Battery ${full}%${b.charging ? ', charging' : ''}`);
      spot.title = `${full}%`;
    };
    for (const what of ['levelchange', 'chargingchange']) b.addEventListener(what, show);
    show();
  }).catch(() => {});
  spot.append(h('i'), charge);
  return spot;
}

export function mount(root) {
  let current = null; // the title whose menu is open
  const control = controlCentre();
  const titles = h('div', { class: 'bar-menus', role: 'menubar' });
  const show = (button) => {
    if (current === button) { hideMenu(); return; }
    const buttons = [...titles.children].filter((b) => b.offsetWidth);
    const mine = button;
    const entries = menus()[button.dataset.menu];
    showMenu(entries, {
      under: button, label: button.dataset.menu,
      onHide: () => { mine.classList.remove('is-open'); mine.setAttribute('aria-expanded', 'false'); if (current === mine) current = null; },
      onSide: (d) => show(buttons[(buttons.indexOf(mine) + d + buttons.length) % buttons.length]),
    });
    current = mine;
    mine.classList.add('is-open');
    mine.setAttribute('aria-expanded', 'true');
  };
  const title = (name, inside) => {
    const button = h('button', { type: 'button', role: 'menuitem', class: `bar-title ${name === 'Apple' ? 'title-apple' : ''}`, 'aria-label': name, 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'data-menu': name,
      on: { click: () => show(button), pointerenter: () => { if ((current && current !== button) || control.isOpen()) { control.hide(); show(button); } } } }, inside ?? name);
    return button;
  };
  frontName.follow((name) => {
    titles.replaceChildren(title('Apple', h('span', { class: 'sym', style: { '--sym': 'url(/mac/symbols/applelogo.png)' } })), ...[name, 'File', 'Edit', 'View', 'Go', 'Window', 'Help'].map((n, i) => { const b = title(n); if (i === 0) b.classList.add('title-app'); return b; }));
    current = null;
  });

  const day = h('span', { class: 'bar-day' });
  const time = h('span');
  const tick = () => {
    const now = new Date();
    day.textContent = now.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
    time.textContent = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
  };
  tick();

  const glass = h('button', { type: 'button', class: 'bar-title bar-search', 'aria-label': 'Spotlight', on: { click: () => { hideMenu(); searching.set(true); } } }, symbol('magnifyingglass'));
  const bar = h('nav', { class: 'bar', 'aria-label': 'Menu bar' }, titles,
    h('div', { class: 'bar-status' }, battery(), glass, control.button, h('button', { type: 'button', class: 'bar-title bar-clock', tabindex: '-1' }, day, time)));
  const edge = h('div', { class: 'bar-edge', on: { pointerenter: () => bar.classList.add('is-peeking') } });
  bar.addEventListener('pointerleave', () => bar.classList.remove('is-peeking'));
  filling.follow((on) => { bar.classList.toggle('is-away', on); bar.classList.remove('is-peeking'); edge.hidden = !on; });
  root.append(edge, bar);
}
