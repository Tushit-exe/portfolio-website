/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Nody Quest in a window of its own. */

import { h } from '../kit.js';
import { toolbar } from '../windows.js';
import '../../css/game.css';

export function build(win) {
  const opening = h('p', { class: 'game-wait', role: 'status', text: 'Opening the game…' });
  win.body.append(h('div', { class: 'main' },
    toolbar({ title: win.app.name }),
    h('div', { class: 'game-stage' }, opening, h('iframe', {
      src: win.app.url, title: win.app.name, referrerpolicy: 'strict-origin-when-cross-origin', allow: 'clipboard-write; fullscreen',
      sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads allow-modals',
      on: { load: () => opening.remove() },
    }))));
}
