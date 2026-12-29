/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The ⌘K search: apps, projects and links. */

import { h, move, symbol } from './kit.js';
import { apps } from './apps/index.js';
import { me } from './content.js';
import { file, listing, nameOf, openFile, peeking } from './files.js';
import { icon, launching, newTab, power, searching } from './system.js';
import { front, open } from './windows.js';
import '../css/search.css';

/** Everything that can be found, made fresh so renamed files are right. */
const things = () => [
  ...apps.map((a) => ({ group: 'Applications', name: a.name, line: 'Application', art: () => icon(a.icon), run: () => open(a.id) })),
  ...listing('projects').map(({ id, project: p }) => ({ group: 'Projects', name: nameOf(id), line: `${p.kind} · ${p.tags.join(', ')}`, art: () => icon(file(id).art), run: () => openFile(id) })),
  ...[['GitHub', me.github], ['LinkedIn', me.linkedin]].map(([name, url]) => ({ group: 'Links', name, line: url, art: () => symbol('link', 'found-sign'), run: () => newTab(url) })),
];

function find(text) {
  const wanted = text.trim().toLowerCase();
  return wanted ? things().filter((t) => [t.name, t.line].some((words) => words.toLowerCase().includes(wanted))) : [];
}

/* ---------- The panel ---------- */

/** After opening something: puts the keyboard in its window. */
export function land() {
  const win = front.get();
  if (win && !peeking.get() && !win.el.contains(document.activeElement)) win.el.focus({ preventScroll: true });
}

/** Closes when a press starts and ends on the empty part. */
export function closeOutside(box, isEmpty, close) {
  let began = false;
  box.addEventListener('pointerdown', (e) => { began = isEmpty(e.target); });
  box.addEventListener('click', (e) => { if (began && isEmpty(e.target)) close(); began = false; });
}

export function mount(root) {
  let found = [];
  let at = 0;
  let back = null;

  const field = h('input', {
    type: 'text', role: 'combobox', 'aria-label': 'Search', placeholder: 'Spotlight Search', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': 'found',
    autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go', maxlength: '100',
  });
  const list = h('div', { class: 'found scrolls', id: 'found', role: 'listbox', 'aria-label': 'Results', hidden: true });
  const none = h('p', { class: 'found-none', role: 'status' });
  const panel = h('div', { class: 'search-panel', role: 'dialog', 'aria-label': 'Search', 'aria-modal': 'true' }, h('div', { class: 'search-field' }, symbol('magnifyingglass'), field), list, none);
  const layer = h('div', { class: 'search', hidden: true }, panel);

  const close = () => searching.set(false);
  const choose = (thing) => { close(); thing.run(); land(); };

  function mark(next) {
    at = next;
    const options = [...list.querySelectorAll('[role="option"]')];
    options.forEach((el, i) => el.setAttribute('aria-selected', String(i === at)));
    if (options[at]) { field.setAttribute('aria-activedescendant', options[at].id); options[at].scrollIntoView({ block: 'nearest' }); } else field.removeAttribute('aria-activedescendant');
    if (!at) list.scrollTop = 0;
  }

  function render() {
    const text = field.value;
    found = find(text);
    const option = (thing) => {
      const i = found.indexOf(thing);
      return h('div', { class: 'found-item', role: 'option', id: `found-${i}`, on: { pointermove: () => { if (at !== i) mark(i); }, click: () => choose(thing) } },
        h('span', { class: 'found-art' }, thing.art()), h('span', { class: 'found-text' }, h('strong', { text: thing.name }), h('small', { text: thing.line })));
    };
    list.replaceChildren(...[...new Set(found.map((t) => t.group))].map((group) => h('div', { role: 'group', 'aria-label': group },
      h('div', { class: 'found-group', 'aria-hidden': 'true', text: group }), found.filter((t) => t.group === group).map(option))));
    list.hidden = !found.length;
    field.setAttribute('aria-expanded', String(found.length > 0));
    none.textContent = text.trim() && !found.length ? 'No Results' : '';
    mark(0);
  }

  field.addEventListener('input', render);
  panel.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    const many = found.length;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown' && many) mark(Math.min(at + 1, many - 1));
    else if (e.key === 'ArrowUp' && many) mark(Math.max(at - 1, 0));
    else if (e.key === 'Enter') { if (found[at]) choose(found[at]); } else if (e.key !== 'Tab') return; // Tab stays in the field
    e.preventDefault();
    e.stopPropagation();
  });
  // Pressing a result keeps the keyboard in the field
  panel.addEventListener('mousedown', (e) => { if (e.target !== field) e.preventDefault(); });
  closeOutside(layer, (target) => target === layer, close);
  root.append(layer);

  searching.follow(async (on) => {
    if (on) {
      back = document.activeElement;
      launching.set(false);
      field.value = '';
      render();
      layer.hidden = false;
      layer.inert = false;
      field.focus({ preventScroll: true });
      move(layer, {}, { ms: 120, ease: 'ease-in-out' }, { clear: 0 });
      move(panel, {}, { spring: [550, 30] }, { size: 0.97 });
    } else if (!layer.hidden) {
      layer.inert = true;
      if (back?.isConnected) back.focus({ preventScroll: true });
      back = null;
      if (await move(layer, { clear: 0 }, { ms: 120, ease: 'ease-in-out' })) layer.hidden = true;
    }
  });
  power.follow((state) => { if (state !== 'on') close(); });
}
