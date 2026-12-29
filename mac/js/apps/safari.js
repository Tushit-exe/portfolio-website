/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* A small browser. Each tab keeps its own page and its own history. */

import { h, move, symbol } from '../kit.js';
import { me, projects } from '../content.js';
import { tell } from '../notices.js';
import { canFrame, launching, newTab, power, searching } from '../system.js';
import { toolbar } from '../windows.js';
import '../../css/safari.css';

const favourites = projects.filter((p) => p.url && canFrame(p.url)).sort((a, b) => (b.id === 'nody-quest') - (a.id === 'nody-quest')); // the page it opens with goes first

const START = ''; // the start page's place in a tab's history

/* ---------- Addresses ---------- */

/** A tidy http(s) address, or null for anything else, such as javascript: or file:. */
function webAddress(text) {
  try {
    const url = new URL(text, location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch { return null; }
}

/** What was typed: an address if it looks like one, otherwise a search. */
function readTyped(text) {
  const typed = text.trim();
  if (!typed) return null;
  const whole = /^https?:\/\//i.test(typed);
  const looksRight = /^(localhost|([\p{L}\d-]+\.)+\p{L}{2,})(:\d+)?([/?#]\S*)?$/iu.test(typed);
  const url = whole ? webAddress(typed) : looksRight && webAddress(`${typed.startsWith('localhost') ? 'http' : 'https'}://${typed}`);
  return url || `https://www.bing.com/search?q=${encodeURIComponent(typed)}`;
}

const bare = (host) => host.replace(/^www\./, '');
const hostOf = (url) => bare(new URL(url).host);
const titleOf = (url) => (url === START ? 'Start Page' : hostOf(url));
const isSearch = (url) => { const u = new URL(url); return u.protocol === 'https:' && bare(u.host) === 'bing.com' && u.pathname === '/search'; };
const fits = (url) => canFrame(url) || isSearch(url);

function frameFor(url) {
  const rules = ['allow-scripts', 'allow-forms', 'allow-popups', 'allow-popups-to-escape-sandbox', 'allow-downloads'];
  // Our own pages don't get our origin, or they could reach the desktop. With or without www, since one leads to the other.
  // except the demos under /work/, which are mine and need their fonts and storage
  const page = new URL(url);
  if (bare(page.hostname) !== bare(location.hostname) || page.pathname.startsWith('/work/')) rules.push('allow-same-origin');
  return h('iframe', { title: hostOf(url), sandbox: rules.join(' '), referrerpolicy: 'strict-origin-when-cross-origin', src: url });
}

/* ---------- The app ---------- */

let count = 0; // for ids

export function build(win, what) {
  const tabs = [];
  let current = null;
  let overview = false;

  const button = (label, sign, run, cls = '') => h('button', { type: 'button', class: cls, 'aria-label': label, title: label, on: { click: run } }, symbol(sign));
  const here = () => current.past[current.at];

  /* The toolbar */
  const sideButton = button('Show Sidebar', 'sidebar-left', () => setSide(places.hidden), 'side-button');
  sideButton.append(symbol('chevron-down', 'small'));
  const back = button('Back', 'chevron-left', () => step(-1));
  const forward = button('Forward', 'chevron-right', () => step(1));
  const share = button('Share', 'square-and-arrow-up', sharePage, 'share');
  const grid = button('Show Tab Overview', 'square-on-square', () => setOverview(!overview));
  const lock = h('span', { class: 'address-sign' });
  const field = h('input', { type: 'text', inputmode: 'url', enterkeyhint: 'go', 'aria-label': 'Address', placeholder: 'Search or enter website name', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '2000' });
  const reload = button('Reload', 'arrow-clockwise', () => (current.loading ? halt(current) : load(current)), 'reload');
  const address = h('div', { class: 'address', 'data-still': true }, lock, field, reload);

  field.addEventListener('focus', () => { field.value = here(); field.select(); address.classList.add('is-typing'); });
  field.addEventListener('blur', () => { address.classList.remove('is-typing'); drawAddress(); });
  // The first click selects it all instead of placing the caret
  field.addEventListener('mousedown', (e) => { if (document.activeElement !== field) { e.preventDefault(); field.focus(); } });
  field.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') { const url = readTyped(field.value); if (url) { go(url); win.el.focus({ preventScroll: true }); } }
    if (e.key === 'Escape') { e.stopPropagation(); win.el.focus({ preventScroll: true }); }
  });

  /* The rest of the window */
  const bar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Tabs' });
  const places = h('nav', { class: 'places scrolls', 'aria-label': 'Favorites', hidden: true }, h('h2', { text: 'Favorites' }),
    favourites.map((p) => h('button', { type: 'button', 'data-url': p.url, on: { click: () => go(p.url) } }, symbol('globe'), h('span', { text: p.name }))));
  const stage = h('div', { class: 'stage' });
  const cards = h('div', { class: 'cards scrolls', role: 'group', 'aria-label': 'Tab Overview', hidden: true });
  cards.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOverview(false); grid.focus(); } });
  const pill = (...inside) => h('div', { class: 'pill' }, ...inside);

  win.body.append(h('div', { class: 'main' },
    toolbar({
      left: [h('div', { class: 'pill side-pill' }, sideButton), pill(back, h('i'), forward)],
      middle: address,
      right: [h('div', { class: 'pill end-pill' }, share, button('New Tab', 'plus', freshTab), grid)],
    }),
    bar, h('div', { class: 'under' }, places, stage, cards)));

  /* ---------- Pages ---------- */

  function startPage() {
    return h('div', { class: 'start scrolls' }, h('div', {}, h('h1', { text: 'Favorites' }), h('div', { class: 'tiles' },
      favourites.map((p) => h('button', { type: 'button', on: { click: () => go(p.url) } }, h('span', { class: 'tile', 'aria-hidden': 'true', text: hostOf(p.url)[0] }), h('span', { text: p.name }))))));
  }

  const message = (title, text, ...buttons) => h('div', { class: 'message' }, symbol('globe'), h('h1', { text: title }), h('p', { text }), h('div', {}, buttons));
  const outside = (url) => h('button', { type: 'button', class: 'button is-blue', text: 'Open in New Tab', on: { click: () => newTab(url) } });

  function load(tab) {
    const url = tab.past[tab.at];
    let page;
    tab.loading = false;
    if (url === START) page = startPage();
    else if (!fits(url)) page = message(`${hostOf(url)} doesn't open inside other pages`, 'You can still visit it in a tab of your real browser.', outside(url));
    else {
      page = frameFor(url);
      tab.loading = true;
      page.addEventListener('load', () => { if (tab.page === page) { tab.loading = false; draw(); } });
    }
    tab.page = page;
    // A new frame each time, so this never adds to the real browser's history
    tab.panel.replaceChildren(page);
    draw();
  }

  function halt(tab) {
    const url = tab.past[tab.at];
    tab.loading = false;
    tab.page = message('This page was stopped', `${hostOf(url)} hadn't finished loading.`, h('button', { type: 'button', class: 'button', text: 'Try Again', on: { click: () => load(tab) } }), outside(url));
    tab.panel.replaceChildren(tab.page);
    draw();
  }

  function go(url) {
    setOverview(false);
    if (url !== here()) {
      current.past.splice(current.at + 1);
      current.past.push(url);
      current.at += 1;
    }
    load(current);
  }

  function step(by) {
    if (current.past[current.at + by] === undefined) return;
    setOverview(false);
    current.at += by;
    load(current);
  }

  async function sharePage() {
    const url = here();
    if (navigator.share) {
      try { await navigator.share({ title: titleOf(url), url }); return; } catch (error) { if (error.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); tell('Link Copied', url); } catch { tell("Couldn't copy the link", url); }
  }

  /* ---------- Tabs ---------- */

  function addTab(url) {
    const id = `safari-page-${++count}`;
    const tab = { past: [url], at: 0, loading: false, page: null };
    tab.name = h('button', { type: 'button', role: 'tab', id: `${id}-tab`, 'aria-controls': id, on: { click: () => { setOverview(false); pick(tab); } } });
    tab.chip = h('div', { class: 'tab', role: 'presentation' }, tab.name, button('Close Tab', 'xmark', () => closeTab(tab), 'tab-close'));
    tab.chip.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    tab.chip.addEventListener('auxclick', (e) => { if (e.button === 1) closeTab(tab); });
    tab.panel = h('div', { class: 'panel', role: 'tabpanel', id, 'aria-labelledby': `${id}-tab` });
    tabs.push(tab);
    bar.append(tab.chip);
    stage.append(tab.panel);
    current = tab;
    load(tab);
    tab.chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function freshTab() {
    setOverview(false);
    addTab(START);
  }

  function pick(tab) {
    current = tab;
    draw();
    tab.chip.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function closeTab(tab) {
    if (tabs.length === 1) { win.close(); return; }
    const at = tabs.indexOf(tab);
    const focused = tab.chip.contains(document.activeElement);
    tabs.splice(at, 1);
    tab.chip.remove();
    tab.panel.remove();
    if (tab === current) current = tabs[Math.min(at, tabs.length - 1)];
    draw();
    if (focused) (tabs.length > 1 ? current.name : win.el).focus({ preventScroll: true });
  }

  bar.addEventListener('keydown', (e) => {
    const at = tabs.findIndex((t) => t.name === e.target);
    if (at < 0) return;
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (e.key === 'Delete' || e.key === 'Backspace') closeTab(tabs[at]);
    else if (to !== undefined) { const next = tabs[(to + tabs.length) % tabs.length]; pick(next); next.name.focus(); } else return;
    e.preventDefault();
  });

  /* ---------- Drawing ---------- */

  function setSide(on) {
    places.hidden = !on;
    sideButton.setAttribute('aria-pressed', String(on));
  }

  function setOverview(on) {
    if (on === overview) return;
    overview = on;
    draw();
    if (on) cards.querySelector('.is-current')?.focus();
  }

  function drawAddress() {
    const url = here();
    const typing = document.activeElement === field;
    if (!typing) field.value = url === START ? '' : hostOf(url);
    address.classList.toggle('is-empty', url === START);
    for (const el of places.querySelectorAll('button')) if (new URL(el.dataset.url).host === (url && new URL(url).host)) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    lock.replaceChildren(symbol(url === START ? 'magnifyingglass' : url.startsWith('https:') ? 'lock-fill' : 'globe'));
    reload.hidden = url === START;
    const label = current.loading ? 'Stop' : 'Reload';
    reload.setAttribute('aria-label', label);
    reload.title = label;
    reload.replaceChildren(symbol(current.loading ? 'xmark' : 'arrow-clockwise'));
  }

  function draw() {
    for (const tab of tabs) {
      const on = tab === current;
      const url = tab.past[tab.at];
      tab.name.textContent = titleOf(url);
      tab.name.title = url;
      tab.name.tabIndex = on ? 0 : -1;
      tab.name.setAttribute('aria-selected', String(on));
      tab.chip.classList.toggle('is-current', on);
      tab.panel.classList.toggle('is-current', on);
      tab.panel.classList.toggle('is-loading', tab.loading);
      tab.panel.setAttribute('aria-busy', String(tab.loading));
    }
    bar.hidden = tabs.length < 2;
    back.disabled = current.at === 0;
    forward.disabled = current.at === current.past.length - 1;
    share.disabled = here() === START;
    drawAddress();
    grid.setAttribute('aria-expanded', String(overview));
    if (overview && cards.hidden) { cards.hidden = false; move(cards, {}, { ms: 180, ease: 'ease-in-out' }, { size: 1.04, clear: 0 }); }
    cards.hidden = !overview;
    stage.inert = overview;
    places.inert = overview;
    if (overview) drawCards();
  }

  function drawCards() {
    const card = (title, inside, cls, run) => h('button', { type: 'button', class: `card ${cls}`, 'aria-label': title, on: { click: run } }, h('span', { class: 'card-face' }, inside), h('span', { class: 'card-name', text: cls === 'is-new' ? '' : title }));
    cards.replaceChildren(...tabs.map((tab) => {
      const title = titleOf(tab.past[tab.at]);
      const el = card(title, title[0].toUpperCase(), tab === current ? 'is-current' : '', () => { setOverview(false); pick(tab); });
      if (tab === current) el.setAttribute('aria-current', 'true');
      return el;
    }), card('New Tab', symbol('plus'), 'is-new', freshTab));
  }

  window.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || !win.active.get() || searching.get() || launching.get() || power.get() !== 'on') return;
    const key = e.key.toLowerCase();
    if (key === 'l') { if (document.activeElement === field) field.select(); else field.focus(); } else if (key === 'r') load(current); else if (key === 't') freshTab(); else return;
    e.preventDefault();
  }, { signal: win.signal });

  setSide(false);
  // Inside my website it starts on its own page: opening my game straight away would be a lot at once
  addTab((what && webAddress(what)) || (window.parent === window ? me.home : START));

  return {
    show(url) {
      const next = webAddress(url);
      if (!next) return;
      if (here() === START) go(next);
      else { setOverview(false); addTab(next); }
    },
  };
}
