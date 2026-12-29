/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* My Apple Music playlist, in Apple's own player. */

import { h } from '../kit.js';
import { me } from '../content.js';
import { dark } from '../system.js';
import { toolbar } from '../windows.js';
import '../../css/music.css';

export function build(win) {
  const address = new URL(me.playlist);
  address.hostname = 'embed.music.apple.com';
  address.search = `?theme=${dark.get() ? 'dark' : 'light'}`; // stays as it was on opening: a new address would stop the song
  const loading = h('p', { class: 'music-wait', role: 'status', text: 'Loading the playlist…' });
  win.body.append(h('div', { class: 'main' },
    toolbar({ title: 'Music', right: [h('a', { class: 'music-link', href: me.playlist, target: '_blank', rel: 'noopener noreferrer', text: 'Listen on Apple Music' })] }),
    h('div', { class: 'music-stage scrolls' }, loading, h('iframe', {
      src: address.href, title: 'My playlist on Apple Music', height: '450',
      allow: 'autoplay *; encrypted-media *; clipboard-write',
      sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-storage-access-by-user-activation',
      on: { load: () => loading.remove() },
    }))));
}
