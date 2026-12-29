/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Only Gains, the real app, in a window shaped like a phone. */

import { h, isPhone, symbol } from '../kit.js';
import { icon } from '../system.js';
import '../../css/phone.css';

const DRAWN = 390; // the app is drawn this wide, then made to fit

export function build(win) {
  const frame = h('iframe', {
    src: win.app.url, title: win.app.name, referrerpolicy: 'strict-origin-when-cross-origin', allow: 'camera; fullscreen',
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads',
    on: { load: () => opening.remove() },
  });
  const opening = h('div', { class: 'phone-wait', role: 'status' }, icon(win.app.icon), 'Opening…');
  const glass = h('div', { class: 'phone-glass' }, frame, opening);
  win.body.append(
    h('div', { class: 'phone-bar', 'data-drag': true }, h('span', { class: 'toolbar-title', text: win.app.name }), h('i', { class: 'phone-island' }), symbol('battery-100percent-bolt', 'phone-battery')),
    glass);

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
