/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* A project's own page in the App Store. */

import { h } from '../kit.js';
import { getFile } from './data.js';
import { demos as makers } from './demos.js';
import { mediaRow } from './media.js';
import { actionButton, cx, storeIcon } from './parts.js';
import s from '../../css/store.module.css';

function about([first, ...rest]) {
  const box = h('div', { class: cx(s.text, 'can-select') });
  const more = h('button', { type: 'button', class: s.link, text: 'more', on: { click: () => { more.remove(); box.append(...rest.map((text) => h('p', { text }))); } } });
  box.append(h('p', {}, first, rest.length > 0 && more));
  return box;
}

export function projectPage(project, act, signal) {
  const { facts = [], media = [], about: words = [], features = [], demos = [], hard, info = [], code } = project;
  const shown = media.filter(({ file }) => getFile(project.id, file));
  const pair = (name, ...value) => h('div', {}, h('dt', { text: name }), h('dd', { class: 'can-select' }, ...value));
  const part = (title, ...inside) => h('section', {}, title && h('h2', { text: title }), ...inside);

  return h('article', { class: s.project, 'aria-label': project.name },
    h('header', { class: s.head }, storeIcon(project, s.headIcon), h('div', {}, h('h1', { text: project.name }), h('p', { text: project.line }), actionButton(project, act, true))),
    facts.length > 0 && h('dl', { class: s.facts }, facts.map(({ name, value, note }) => h('div', {}, h('dt', { text: name }), h('dd', {}, h('strong', { text: value }), note && h('span', { text: note }))))),
    shown.length > 0 && mediaRow(project, shown, signal),
    words.length > 0 && part('', about(words)),
    features.length > 0 && part('What it does', h('dl', { class: cx(s.features, 'can-select') }, features.map(({ title, text }) => h('div', {}, h('dt', { text: title }), h('dd', { text }))))),
    demos.map(({ id, title, text }) => part(title, h('p', { class: s.text, text }), makers[id](signal))),
    hard && part('The hard part', h('p', { class: cx(s.text, 'can-select'), text: hard })),
    info.length > 0 && part('Information', h('dl', { class: s.info }, info.map(([name, value]) => pair(name, value)),
      code && pair('Code', h('a', { class: s.link, href: code, target: '_blank', rel: 'noopener noreferrer', text: 'See it on GitHub' })))));
}
