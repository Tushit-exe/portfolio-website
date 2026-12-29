/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* My contact card. */

import { h, symbol } from '../kit.js';
import { me } from '../content.js';
import { open, toolbar } from '../windows.js';
import '../../css/contacts.css';

export function build(win) {
  const action = (name, sign, run) => h('button', { type: 'button', on: { click: run } }, h('span', {}, symbol(sign)), name);
  const row = (name, value) => h('div', {}, h('dt', { text: name }), h('dd', {}, value));
  const link = (url) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text: url.replace(/^(mailto:|https:\/\/(www\.)?)/, '') });
  win.body.append(h('div', { class: 'main scrolls' },
    toolbar(),
    h('div', { class: 'card' },
      h('div', { class: 'card-top' },
        h('span', { class: 'face', text: me.initials, 'aria-hidden': 'true' }), h('h1', { text: me.name }), h('p', { text: me.role }),
        h('div', { class: 'card-actions' }, action('mail', 'envelope', () => open('mail')), action('notes', 'note-text', () => open('notes')))),
      h('dl', { class: 'can-select' },
        row('work', me.status), row('focus', me.focus.join(', ')), row('email', link(`mailto:${me.email}`)),
        row('GitHub', link(me.github)), row('LinkedIn', link(me.linkedin)), row('note', me.summary)))));
}
