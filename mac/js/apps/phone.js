/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Only Gains, the real app, in a window shaped like a phone. */

import { h, isPhone, symbol } from '../kit.js';
import { icon } from '../system.js';
import '../../css/phone.css';

const DRAWN = 402; // the app is drawn as wide as an iPhone 17 Pro's screen, then made to fit

export function build(win) {
  const frame = h('iframe', {
    src: win.app.url, title: win.app.name, referrerpolicy: 'strict-origin-when-cross-origin', allow: 'camera; fullscreen',
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads',
    on: { load: () => setTimeout(() => opening.remove(), 1200) }, // once the app has faded in (phone.css)
  });
  // It lies behind the app, which covers it as soon as it has something to show
  const opening = h('div', { class: 'phone-wait', role: 'status' }, icon(win.app.icon), 'Opening…');
  const glass = h('div', { class: 'phone-glass' }, opening, frame);
  const time = h('span', { class: 'phone-time' });
  win.body.append(
    h('div', { class: 'phone-bar', 'data-drag': true }, h('span', { class: 'toolbar-title', text: win.app.name }), h('i', { class: 'phone-island' }),
      h('div', { class: 'phone-status', 'aria-hidden': 'true' }, time, h('i', { class: 'phone-signal' }), symbol('wifi', 'phone-wifi'), symbol('battery-100percent-bolt', 'phone-battery'))),
    glass);

  // The time as an iPhone shows it, changing with the minute
  let next = 0;
  const tick = () => {
    const now = new Date();
    time.textContent = `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`;
    next = setTimeout(tick, 60000 - (now % 60000) + 20);
  };
  tick();
  win.signal.addEventListener('abort', () => clearTimeout(next));

  const fit = () => {
    if (!glass.clientWidth) return;
    const scale = isPhone() ? 1 : glass.clientWidth / DRAWN;
    frame.style.width = isPhone() ? '100%' : `${DRAWN}px`;
    frame.style.height = `${glass.clientHeight / scale}px`;
    frame.style.transform = scale === 1 ? '' : `scale(${scale})`;
  };
  const sizes = new ResizeObserver(fit);
  sizes.observe(glass);
  win.signal.addEventListener('abort', () => sizes.disconnect());
}
