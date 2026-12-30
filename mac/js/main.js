/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Puts the desktop together, and listens to the page around it. */

import { h } from './kit.js';
import { brightness, power, searching } from './system.js';
import { open, windowLayer } from './windows.js';
import { fetchAhead } from './apps/index.js';
import * as desktop from './desktop.js';
import * as dock from './dock.js';
import * as menubar from './menubar.js';
import * as launcher from './launcher.js';
import * as search from './search.js';
import * as quicklook from './quicklook.js';
import * as notices from './notices.js';
import * as screens from './screens.js';
import * as portrait from './portrait.js';

const mac = document.getElementById('mac');
mac.dataset.madeBy = 'Tushit Audi, tushitaudi.com';
desktop.mount(mac);
mac.append(windowLayer);
for (const part of [dock, launcher, menubar, quicklook, search, notices, screens, portrait]) part.mount(mac);

const shade = h('div', { class: 'shade' });
mac.append(shade);
brightness.follow((v) => { shade.style.opacity = (1 - v) * 0.8; });

window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && power.get() === 'on') { e.preventDefault(); searching.set(!searching.get()); }
});

/* The menu on the page around this desktop asks for one of these by name. Nothing else can be opened from outside. */
const doors = { work: ['app-store', 'discover'], about: ['about'], services: ['notes', 'services'], process: ['notes', 'process'] };
if (window.parent !== window) {
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || e.origin !== location.origin || e.data?.type !== 'desktop-open' || !Object.hasOwn(doors, e.data.what)) return;
    const go = new AbortController();
    power.follow((state) => {
      if (state === 'starting' || go.signal.aborted) return;
      go.abort();
      if (state !== 'on') power.set('on');
      open(...doors[e.data.what]);
    }, go.signal);
  });
  window.parent.postMessage({ type: 'desktop-ready' }, location.origin);
}

if (document.readyState === 'complete') fetchAhead(); else window.addEventListener('load', fetchAhead, { once: true });
