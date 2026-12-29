/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The pieces every page of the App Store is built with: icons, pictures, buttons, rows and cards. */

import { h, symbol } from '../kit.js';
import { getApp } from '../apps/index.js';
import { icon } from '../system.js';
import { getFile } from './data.js';
import s from '../../css/store.module.css';

export const cx = (...names) => names.filter(Boolean).join(' ');
const tinted = (project) => ({ '--tint': project.tint });

/** Its own icon, or its sign on its colour. */
export function storeIcon(project, cls = '') {
  const own = getFile(project.id, 'icon.png');
  const app = getApp(project.id);
  return h('span', { class: cx(s.icon, cls), style: tinted(project) },
    own ? h('img', { class: 'icon', src: own, alt: '', draggable: 'false' }) : app ? icon(app.icon)
      : h('span', { class: cx(s.tile, s.tint) }, symbol(project.symbol, s.sign)));
}

const triangle = () => {
  const make = (tag, props) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) el.setAttribute(k, v); return el; };
  const svg = make('svg', { viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' });
  svg.append(make('path', { d: 'M6 4.6v14.8c0 .9 1 1.5 1.8 1l12-7.4c.8-.5.8-1.6 0-2l-12-7.4c-.8-.5-1.8.1-1.8 1Z' }));
  return svg;
};

/** One picture in a project's row. A video shows its still here, and plays once somebody opens it. */
export function shot(project, { file, shows }, enlarge) {
  const isVideo = file.endsWith('.mp4');
  return h('button', { type: 'button', class: cx(s.shot, isVideo && s.clip), 'aria-label': `${isVideo ? 'Play video' : 'Enlarge'}: ${shows}`, on: { click: () => enlarge(file) } },
    h('img', { src: getFile(project.id, isVideo ? 'video.webp' : file), alt: shows, loading: 'lazy', draggable: 'false' }),
    isVideo && h('span', { class: s.play }, triangle()));
}

export const actionButton = (project, act, isMain) => h('button', {
  type: 'button', class: cx(s.pill, isMain && s.main), disabled: project.action.does === 'nothing', 'aria-label': `${project.action.label}, ${project.name}`,
  text: project.action.label, on: { click: () => act(project) },
});

export const row = (project, go, act) => h('li', { class: s.row },
  storeIcon(project, s.rowIcon),
  h('div', { class: s.rowWords }, h('button', { type: 'button', class: s.cover, text: project.name, on: { click: () => go(project.id) } }), h('span', { text: project.line })),
  actionButton(project, act));

export function card(project, go, isBig) {
  const picture = getFile(project.id, 'card.webp');
  return h('article', { class: cx(s.card, isBig && s.big) },
    h('div', { class: cx(s.cardPicture, !picture && s.tint), style: tinted(project) },
      picture ? h('img', { src: picture, alt: 'The big card', loading: 'lazy', draggable: 'false' }) : storeIcon(project, s.placeIcon)),
    h('div', { class: s.cardWords }, h('span', { text: project.eyebrow }),
      h('h2', {}, h('button', { type: 'button', class: s.cover, text: project.headline, on: { click: () => go(project.id) } })), h('p', { text: project.name })));
}
