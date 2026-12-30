/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* What the whole desktop agrees on: light or dark, wallpaper, brightness, and whether it's switched on. */

import { cell, h } from './kit.js';
import { wallpapers } from './content.js';

const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

export const look = cell('dark', { save: 'look' }); // 'light', 'dark' or 'auto'
export const dark = cell(true);
export const wallpaper = cell(wallpapers[0].id, { save: 'wallpaper' });
export const brightness = cell(1, { save: 'brightness' }); // 0.3 to 1
export const power = cell('starting'); // 'starting', 'on', 'locked', 'asleep' or 'off'
export const searching = cell(false); // the ⌘K search
export const launching = cell(false); // the Apps screen

if (!wallpapers.some((w) => w.id === wallpaper.get())) wallpaper.set(wallpapers[0].id);

const settle = () => dark.set(look.get() === 'auto' ? systemDark.matches : look.get() === 'dark');
look.follow(settle);
systemDark.addEventListener('change', settle);

/** An app or file icon. Switches picture with light and dark by itself. */
const iconUrl = (name) => (name.includes('/') ? `/mac/icons/${name}.png` : `/mac/icons/${dark.get() ? '' : 'light/'}${name}.png`);
export const icon = (name, cls = '') => h('img', { class: `icon ${cls}`, src: iconUrl(name), alt: '', draggable: 'false', 'data-icon': name });
export function setIcon(img, name) { img.dataset.icon = name; img.src = iconUrl(name); }

dark.follow((on) => {
  document.documentElement.classList.toggle('dark', on);
  for (const img of document.querySelectorAll('img[data-icon]')) img.src = iconUrl(img.dataset.icon);
});

/** The page around us says when its laptop comes into view (awake) and when it fills the window (arrived).
    Without a page around us, that's now. */
export function told(what, signal) {
  let frame = null;
  try { frame = window.frameElement; } catch { /* someone else's page */ }
  if (!frame || frame.dataset[what] === 'yes') return Promise.resolve();
  return new Promise((done) => {
    const watch = new MutationObserver(() => {
      if (frame.dataset[what] !== 'yes') return;
      watch.disconnect();
      done();
    });
    watch.observe(frame, { attributes: true, attributeFilter: [`data-${what}`] });
    signal?.addEventListener('abort', () => watch.disconnect());
  });
}

/** Opens a page: in Safari if it lets itself be framed, otherwise in a new tab. */
const framed = [/^nodyquest\.tushitaudi\.com$/, /^onlygains\.tushitaudi\.com$/, /^only-gains-eight\.vercel\.app$/, /^(www\.)?tushitaudi\.com$/];
export const canFrame = (url) => { try { const u = new URL(url, location.href); return u.origin === location.origin || framed.some((f) => f.test(u.hostname)); } catch { return false; } };
export const newTab = (url) => window.open(url, '_blank', 'noopener,noreferrer');
