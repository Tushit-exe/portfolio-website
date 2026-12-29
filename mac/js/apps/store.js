/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The App Store: my projects, laid out like Apple's. The words are in store/projects.json. */

import { h, symbol } from '../kit.js';
import { discover, findProjects, getProject, inSection } from '../store/data.js';
import { projectPage } from '../store/page.js';
import { card, cx, row } from '../store/parts.js';
import { open, toolbar } from '../windows.js';
import s from '../../css/store.module.css';

const PAGES = [
  { id: 'discover', name: 'Discover', sign: 'star-fill' },
  { id: 'arcade', name: 'Arcade', sign: 'gamecontroller-fill' },
  { id: 'apps', name: 'Apps', sign: 'square-stack-3d-up-fill' },
  { id: 'websites', name: 'Websites', sign: 'globe' },
  { id: 'automations', name: 'Automations', sign: 'bolt-fill' },
  { id: 'coming-soon', name: 'Coming Soon', sign: 'clock-fill' },
];
const pageOf = (id) => PAGES.find((page) => page.id === id);
const isPlace = (id) => Boolean(pageOf(id) || getProject(id));

export function build(win, what) {
  const trail = [{ place: pageOf(what) ? what : 'discover', top: 0 }]; // `top` is how far down each visited page was
  if (getProject(what)) trail.push({ place: what, top: 0 }); // opened at a project: Back leads to Discover
  let at = trail.length - 1;
  let query = '';
  let during = null; // aborted when the page is left
  win.signal.addEventListener('abort', () => during?.abort());

  /* ---------- Around the page ---------- */

  const field = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search the App Store', on: {
    input: () => { if (!query) leave(); query = field.value; draw(0); },
    keydown: (e) => { if (e.key === 'Escape' && query) { e.stopPropagation(); clear(); draw(trail[at].top); } },
  } });
  const button = (page, inside) => h('button', { type: 'button', 'data-page': page.id, on: { click: () => go(page.id) } }, ...inside);
  const side = h('aside', { class: 'side', 'aria-label': 'Sidebar' }, h('div', { class: 'toolbar', 'data-drag': true }),
    h('div', { class: s.sideTop }, h('label', { class: s.search }, symbol('magnifyingglass'), field)),
    h('div', { class: 'side-list scrolls' }, PAGES.map((page) => button(page, [symbol(page.sign), h('span', { text: page.name })]))));
  const tabs = h('nav', { class: s.tabs, 'aria-label': 'App Store pages' }, PAGES.map((page) => button(page, [page.name])));
  const back = h('div', { class: 'pill', hidden: true }, h('button', { type: 'button', 'aria-label': 'Back', title: 'Back', on: { click: goBack } }, symbol('chevron-left')));
  const scroll = h('div', { class: cx(s.scroll, 'scrolls') });
  win.body.classList.add(s.store);
  win.body.append(side, h('section', { class: 'main' }, toolbar({ lights: false, left: [back] }), tabs, scroll));

  /* ---------- Going places ---------- */

  const clear = () => { query = field.value = ''; };
  function leave() { trail[at].top = scroll.scrollTop; }
  function go(place) {
    if (!query) leave();
    const same = !query && trail[at].place === place;
    clear();
    if (same) return;
    trail.splice(at + 1);
    trail.push({ place, top: 0 });
    at += 1;
    draw(0);
  }
  function goBack() {
    if (query) clear(); else at -= 1;
    draw(trail[at].top);
  }
  function act({ action, name, url }) {
    if (action.does === 'open') open(action.app);
    if (action.does === 'ask') open('mail', name);
    if (action.does === 'browse') open('safari', url);
  }

  /* ---------- Pages ---------- */

  const rows = (list) => h('ul', { class: s.rows }, list.map((one) => row(one, go, act)));
  const cards = (list, isBig, cls) => h('div', { class: cx(s.cards, cls) }, list.map((one) => card(one, go, isBig)));

  const shelves = () => discover.map(({ title, look, projects }) => {
    const list = projects.map(getProject);
    return h('section', { class: s.shelf }, title && h('h2', { text: title }), look === 'rows' ? rows(list) : cards(list, look === 'big'));
  });
  function inside(page) {
    if (query) {
      const found = findProjects(query);
      return [found.length ? rows(found) : h('p', { class: s.nothing, text: 'Nothing found. Try an app’s name, or “website”.' })];
    }
    if (page.id === 'discover') return shelves();
    return [page.id === 'arcade' && cards([inSection('arcade')[0]], true, s.shelf), rows(inSection(page.id))];
  }

  function draw(top) {
    during?.abort();
    during = new AbortController();
    const { place } = trail[at];
    const project = query ? null : getProject(place);
    // While a project is open, the sidebar keeps the page it was opened from
    const page = pageOf(trail.slice(0, at + 1).reverse().find((one) => pageOf(one.place))?.place ?? 'discover');
    for (const [box, on] of [[side, query ? '' : page.id], [tabs, page.id]]) {
      for (const el of box.querySelectorAll('[data-page]')) if (el.dataset.page === on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    }
    back.hidden = at === 0 && !query;
    const box = h('div', { class: cx(s.page, project && s.slides), role: 'region', 'aria-label': query ? 'Search' : project ? project.name : page.name });
    if (project) box.append(projectPage(project, act, during.signal));
    else box.append(...[h('h1', { class: s.title, text: query ? `Results for “${query.trim()}”` : page.name }), ...inside(page)].filter(Boolean));
    scroll.replaceChildren(box);
    scroll.scrollTop = top;
  }

  draw(0);
  return { show: (place) => { if (isPlace(place)) go(place); } };
}
