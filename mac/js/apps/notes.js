/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Notes about me and my work. The words are in content.js. */

import { calm, cell, h, symbol } from '../kit.js';
import { me, notes, skills } from '../content.js';
import { toolbar } from '../windows.js';
import '../../css/notes.css';

const unticked = cell([], { save: 'unticked' }); // skills whose tick was taken off

const outside = (text, url) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text });

const hello = () => [
  h('p', { text: `I'm ${me.name}. ${me.summary}` }),
  ...me.story.map((text) => h('p', { text })),
  h('p', {}, 'Say hi at ', outside(me.email, `mailto:${me.email}`), ' or find me on ', outside('GitHub', me.github), ' and ', outside('LinkedIn', me.linkedin), '.'),
];

const inParts = (note) => [
  note.lead && h('p', { text: note.lead }),
  ...note.parts.map((part) => h('section', {}, h('h2', { text: part.head }), h('p', { text: part.text }), part.small && h('p', { class: 'note-small', text: part.small }))),
];

function tick(name) {
  const box = h('input', { type: 'checkbox', on: { change: () => {
    const others = unticked.get().filter((n) => n !== name);
    unticked.set(box.checked ? others : [...others, name]);
    if (!calm()) box.animate((box.checked ? [0.8, 1.15, 1] : [0.9, 1]).map((v) => ({ transform: `scale(${v})`, easing: 'ease-in-out' })), 250);
  } } });
  box.checked = !unticked.get().includes(name);
  return h('li', {}, h('label', {}, box, h('span', { text: name })));
}
const ticks = () => Object.entries(skills).map(([group, names]) => h('section', {}, h('h2', { text: group }), h('ul', {}, names.map(tick))));

const bodyOf = (note) => (note.hello ? hello() : note.skills ? ticks() : inParts(note)).filter(Boolean);

/** Writes a text with the first place `wanted` is in it marked. */
function light(el, text, wanted) {
  const at = wanted ? text.toLowerCase().indexOf(wanted) : -1;
  if (at < 0) { el.textContent = text; return; }
  const end = at + wanted.length;
  el.replaceChildren(text.slice(0, at), h('mark', { text: text.slice(at, end) }), text.slice(end));
}

export function build(win, what) {
  const entries = notes.map((note) => {
    const el = h('button', { type: 'button', on: { click: () => put(note) } },
      h('strong', { text: note.title }), ' ', h('span', {}, h('b', { text: note.label }), h('span', { text: note.preview })));
    return { note, el, words: `${note.title} ${note.preview}` };
  });
  const shown = () => entries.filter((entry) => !entry.el.hidden);

  const none = h('p', { class: 'notes-none', role: 'status' });
  const field = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search notes', autocomplete: 'off', spellcheck: 'false', on: {
    input: () => {
      const wanted = field.value.toLowerCase();
      for (const { note, el, words } of entries) {
        el.hidden = !words.toLowerCase().includes(wanted);
        light(el.querySelector('strong'), note.title, wanted.trim());
        light(el.querySelector('span > span'), note.preview, wanted.trim());
      }
      none.textContent = shown().length ? '' : 'No Results';
    },
    keydown: (e) => {
      const [first] = shown();
      if (!first || (e.key !== 'ArrowDown' && e.key !== 'Enter') || e.isComposing) return;
      e.preventDefault();
      if (e.key === 'Enter') put(first.note);
      else first.el.focus();
    },
  } });
  const list = h('nav', { class: 'notes-list scrolls', 'aria-label': 'Notes', on: { keydown: move } }, entries.map((entry) => entry.el), none);

  const page = h('article', { class: 'note scrolls', tabindex: '-1' });
  let current;

  function put(note) {
    if (note === current) return;
    current = note;
    for (const { note: other, el } of entries) el.setAttribute('aria-current', String(other === note));
    page.setAttribute('aria-label', note.title);
    page.replaceChildren(h('div', { class: 'note-text can-select' }, h('p', { class: 'note-label', text: note.label }), h('h1', { text: note.title }), ...bodyOf(note)));
    page.scrollTop = 0;
  }

  function move(e) {
    const row = shown();
    const at = row.findIndex((entry) => entry.el === document.activeElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: row.length - 1 }[e.key];
    if (at < 0 || next === undefined) return;
    e.preventDefault();
    if (next < 0) { field.focus(); return; }
    if (!row[next]) return;
    row[next].el.focus();
    put(row[next].note);
  }

  win.body.append(
    h('div', { class: 'side' }, toolbar(), h('label', { class: 'notes-search' }, symbol('magnifyingglass'), field), list),
    h('div', { class: 'main' }, toolbar({ lights: false }), page));

  const show = (id) => { const note = notes.find((n) => n.id === id); if (note) put(note); };
  put(notes[0]);
  show(what);
  return { show };
}
