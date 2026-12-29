/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Finder: looks through the pretend disk, as icons or as a list. */

import { cell, clamp, h, plural, symbol } from '../kit.js';
import { canTrash, disk, emptyTrash, file, inTrash, listing, nameOf, openFile, peeking, placeName, putBack, rename, tagColour, tags, toTrash } from '../files.js';
import { showMenu } from '../menu.js';
import { ask } from '../sheet.js';
import { icon } from '../system.js';
import { toolbar } from '../windows.js';
import '../../css/finder.css';

const DRAG = 'text/mac-files';
const SIZES = [40, 112];

const isPlace = (id) => ['recents', 'trash'].includes(id) || tags.some((t) => id === `tag:${t}`) || file(id)?.type === 'folder';
const dot = (tag) => h('i', { class: 'f-dot', style: { background: tagColour(tag) } });

export function build(win, what = 'home') {
  const view = cell('icons'); // 'icons' or 'list'
  const size = cell(64);
  let trail = ['home'];
  let at = 0;
  let files = []; // what's on screen, in order
  let chosen = new Set();
  let anchor = null; // where a Shift selection starts
  let cursor = null; // where the arrow keys are
  let sorting = { by: null, down: false };
  let sweeping = false;
  let finger = false;
  let press = { id: null, time: -1000, x: 0, y: 0 };
  let free = '';
  const place = () => trail[at];

  /* ---------- Sidebar ---------- */

  const spot = (id, name, sign) => h('button', { type: 'button', 'data-place': id, on: { click: () => go(id) } }, sign, h('span', { text: name }));
  const known = (id) => spot(id, placeName(id), symbol(file(id).symbol));
  const bin = spot('trash', 'Trash', symbol('trash'));
  const side = h('nav', { class: 'side', 'aria-label': 'Sidebar', tabindex: '-1' },
    h('div', { class: 'toolbar', 'data-drag': true }),
    h('div', { class: 'side-list scrolls' },
      spot('recents', 'Recents', symbol('clock')),
      h('h2', { text: 'Favorites' }), ['applications', 'desktop', 'documents', 'downloads', 'projects'].map(known),
      h('h2', { text: 'Locations' }), known('home'), bin,
      h('h2', { text: 'Tags' }), tags.map((t) => spot(`tag:${t}`, t, dot(t)))));
  const carriesFiles = (e) => e.dataTransfer.types.includes(DRAG);
  bin.addEventListener('dragover', (e) => { if (carriesFiles(e)) { e.preventDefault(); bin.classList.add('is-target'); } });
  bin.addEventListener('dragleave', () => bin.classList.remove('is-target'));
  bin.addEventListener('drop', (e) => { e.preventDefault(); bin.classList.remove('is-target'); toTrash(JSON.parse(e.dataTransfer.getData(DRAG) || '[]')); });

  /* ---------- Toolbar and status line ---------- */

  const tool = (name, sign, run) => h('button', { type: 'button', 'aria-label': name, title: name, on: { click: run } }, symbol(sign));
  const back = tool('Back', 'chevron-left', () => walk(-1));
  const forward = tool('Forward', 'chevron-right', () => walk(1));
  const asIcons = tool('Icons', 'square-grid-2x2', () => view.set('icons'));
  const asList = tool('List', 'list-bullet', () => view.set('list'));
  const title = h('div', { class: 'toolbar-title' });
  const query = h('input', { type: 'search', 'aria-label': 'Search this folder', placeholder: 'Search', hidden: true, autocomplete: 'off', on: { input: () => render() } });
  const searchButton = tool('Search', 'magnifyingglass', () => setSearch(query.hidden));
  const search = h('div', { class: 'pill f-search' }, searchButton, query);
  function setSearch(on) {
    query.hidden = !on;
    search.classList.toggle('is-open', on);
    searchButton.setAttribute('aria-expanded', String(on));
    query.value = '';
    render();
    (on ? query : searchButton).focus({ preventScroll: true });
  }
  query.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setSearch(false);
    else if (e.key === 'ArrowDown' || e.key === 'Enter') { if (files.length) land(0); } else return;
    e.preventDefault();
    e.stopPropagation();
  });

  const status = h('span', { class: 'f-count', role: 'status' });
  const slider = h('input', { type: 'range', min: SIZES[0], max: SIZES[1], 'aria-label': 'Icon size', on: { input: () => size.set(Number(slider.value)) } });
  navigator.storage?.estimate?.().then(({ quota, usage }) => {
    if (quota) { free = `, ${((quota - usage) / 1e9).toFixed(1)} GB available`; count(); }
  }).catch(() => { /* left out */ });
  const count = () => { status.textContent = (chosen.size ? `${chosen.size} of ${files.length} selected` : plural(files.length, 'item')) + free; };

  /* ---------- Files ---------- */

  const emptyButton = h('button', { type: 'button', class: 'button', text: 'Empty', on: { click: askToEmpty } });
  let asking = false;
  async function askToEmpty() {
    if (asking) return;
    asking = true;
    const yes = await ask(main, { art: 'files/trash-full', title: 'Are you sure you want to permanently erase the items in the Trash?', text: "You can't undo this action.", yes: 'Empty Trash' }, win.signal);
    asking = false;
    if (yes) emptyTrash();
    list.focus({ preventScroll: true });
  }
  const strip = h('div', { class: 'f-strip' }, h('span', { text: 'Trash' }), emptyButton);
  const column = (by, name) => h('button', { type: 'button', 'data-by': by, on: { click: () => { sorting = { by, down: sorting.by === by && !sorting.down }; render(); } } }, name, symbol('chevron-up'));
  const heads = h('div', { class: 'f-heads' }, column('name', 'Name'), column('kind', 'Kind'));
  const list = h('div', { class: 'f-list', role: 'listbox', 'aria-multiselectable': 'true', tabindex: '-1' });
  const note = h('p', { class: 'f-note' });
  const lasso = h('div', { class: 'lasso', hidden: true });
  const area = h('div', { class: 'f-area scrolls' }, heads, list, note, lasso);
  const details = h('aside', { class: 'f-details scrolls', 'aria-label': 'Details', hidden: true });

  const items = () => [...list.querySelectorAll('.f-item')];
  const item = (id) => items().find((el) => el.dataset.file === id);

  function sorted(found) {
    if (view.get() !== 'list' || !sorting.by) return found;
    const byName = (a, b) => nameOf(a.id).localeCompare(nameOf(b.id));
    const order = sorting.by === 'name' ? byName : (a, b) => a.kind.localeCompare(b.kind) || byName(a, b);
    return [...found].sort((a, b) => (sorting.down ? -order(a, b) : order(a, b)));
  }

  function render() {
    const held = list.contains(document.activeElement);
    const here = place();
    const wanted = query.value.trim().toLowerCase();
    const listed = view.get() === 'list';
    files = sorted(listing(here).filter((f) => nameOf(f.id).toLowerCase().includes(wanted)));
    const has = (id) => files.some((f) => f.id === id);
    chosen = new Set([...chosen].filter(has));
    if (!has(cursor)) cursor = null;
    if (!has(anchor)) anchor = null;

    title.textContent = placeName(here);
    back.disabled = at === 0;
    forward.disabled = at === trail.length - 1;
    for (const el of side.querySelectorAll('[data-place]')) {
      if (el.dataset.place === here) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
    }
    asIcons.setAttribute('aria-pressed', String(!listed));
    asList.setAttribute('aria-pressed', String(listed));
    slider.hidden = listed;
    heads.hidden = !listed;
    for (const el of heads.children) {
      const on = el.dataset.by === sorting.by;
      el.className = on ? `is-on ${sorting.down ? 'is-down' : ''}` : '';
      el.setAttribute('aria-label', `${el.textContent}${on ? `, sorted ${sorting.down ? 'Z to A' : 'A to Z'}` : ''}`);
    }
    strip.hidden = here !== 'trash';
    emptyButton.disabled = !listing('trash').length;

    list.className = `f-list ${listed ? 'is-list' : 'is-icons'}`;
    list.setAttribute('aria-label', placeName(here));
    list.replaceChildren(...files.map((f) => h('div', { class: 'f-item', role: 'option', 'aria-label': nameOf(f.id), draggable: 'true', 'data-file': f.id },
      h('span', { class: 'f-art' }, icon(f.art)), h('span', { class: 'f-name', text: nameOf(f.id) }), listed && h('span', { class: 'f-kind', text: f.kind }))));
    note.hidden = files.length > 0;
    note.textContent = wanted ? `No results for "${query.value.trim()}"` : '';
    mark();
    if (held) (item(cursor) ?? list).focus({ preventScroll: true });
  }

  function mark() {
    const stop = cursor ?? files[0]?.id; // the one Tab reaches
    for (const el of items()) {
      const on = chosen.has(el.dataset.file);
      el.classList.toggle('is-chosen', on);
      el.setAttribute('aria-selected', String(on));
      el.tabIndex = el.dataset.file === stop ? 0 : -1;
    }
    count();
    if (!sweeping) describe();
  }

  function describe() {
    const f = chosen.size === 1 ? file([...chosen][0]) : null;
    const p = place() === 'trash' ? null : f?.project ?? (f?.about && { kind: f.kind, about: f.about, tags: [] });
    details.hidden = !p;
    if (!p) { details.replaceChildren(); return; }
    details.replaceChildren(...[
      h('div', { class: 'f-big' }, icon(f.art)),
      h('h3', { text: nameOf(f.id) }), h('p', { class: 'f-soft', text: p.kind }),
      h('p', { class: 'f-about', text: p.about }),
      p.tags.length && h('div', { class: 'f-tags' }, p.tags.map((t) => h('button', { type: 'button', on: { click: () => go(`tag:${t}`) } }, dot(t), t))),
      h('button', { type: 'button', class: 'button is-blue', text: f.project ? 'View in App Store' : 'Open', on: { click: () => openFile(f.id) } }),
    ].filter(Boolean));
  }

  /* ---------- Going places ---------- */

  function arrive() {
    chosen = new Set();
    cursor = anchor = null;
    press.id = null;
    query.value = '';
    query.hidden = true;
    search.classList.remove('is-open');
    searchButton.setAttribute('aria-expanded', 'false');
    render();
    area.scrollTop = 0;
  }
  function go(id) {
    if (!isPlace(id) || id === place()) return;
    trail = [...trail.slice(0, at + 1), id];
    at += 1;
    arrive();
  }
  function walk(by) {
    at = clamp(at + by, 0, trail.length - 1);
    arrive();
  }
  function openOne(id) {
    if (inTrash(id)) return;
    if (file(id)?.type === 'folder') go(id);
    else openFile(id);
  }

  /* ---------- Choosing ---------- */

  const spotOf = (id) => files.findIndex((f) => f.id === id);
  const upTo = (id) => {
    const [a, b] = [Math.max(0, spotOf(anchor)), spotOf(id)].sort((x, y) => x - y);
    return files.slice(a, b + 1).map((f) => f.id);
  };
  function pick(ids, on = ids[0] ?? null) {
    chosen = new Set(ids);
    anchor = cursor = on;
    mark();
  }
  const reveal = (id) => { const el = item(id); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'nearest' }); };
  function land(n, extend) {
    const { id } = files[clamp(n, 0, files.length - 1)];
    if (extend) { chosen = new Set(upTo(id)); cursor = id; mark(); } else pick([id]);
    reveal(id);
  }

  // Choosing one brings in the details and can move the icons, so the second click of a double-click counts for the first one's file
  const again = (e) => !finger && press.id && e.timeStamp - press.time < 900 && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6;
  const middle = h('div', { class: 'f-middle' }, area, details);

  middle.addEventListener('pointerdown', (e) => {
    finger = e.pointerType === 'touch';
    const second = again(e);
    if (finger || e.button || (!second && (e.target.closest('input, button') || details.contains(e.target)))) return;
    const id = second ? press.id : e.target.closest('.f-item')?.dataset.file ?? null;
    press = { id, time: e.timeStamp, x: e.clientX, y: e.clientY };
    if (!id) { sweep(e); return; }
    if (e.shiftKey) { chosen = new Set(upTo(id)); cursor = id; mark(); } else if (e.metaKey || e.ctrlKey) {
      const next = new Set(chosen);
      if (!next.delete(id)) next.add(id);
      pick([...next], id);
    } else if (!chosen.has(id)) pick([id]);
    item(id)?.focus({ preventScroll: true });
  });

  details.addEventListener('mousedown', (e) => { if (again(e)) e.preventDefault(); }); // keeps the focus on the file
  details.addEventListener('click', (e) => { if (again(e)) e.stopPropagation(); }, true);
  area.addEventListener('click', (e) => {
    if (e.target.closest('input, button')) return;
    const id = e.target.closest('.f-item')?.dataset.file;
    if (!finger) {
      if (id && chosen.size > 1 && !(e.metaKey || e.ctrlKey || e.shiftKey)) pick([id]);
      return;
    }
    pick(id ? [id] : []);
    // A tap opens, except where the description would never be seen otherwise
    if (!id) return;
    if (details.checkVisibility?.() ?? details.offsetParent) reveal(id);
    else openOne(id);
  });
  // A click on the name of a file that was already chosen renames it, unless it turns out to be a double-click
  let renaming = 0;
  let wasChosen = false;
  middle.addEventListener('pointerdown', (e) => { wasChosen = chosen.size === 1 && chosen.has(e.target.closest('.f-item')?.dataset.file); clearTimeout(renaming); }, true);
  area.addEventListener('click', (e) => {
    const id = e.target.closest('.f-name') && e.target.closest('.f-item')?.dataset.file;
    if (finger || !id || !wasChosen || e.detail > 1 || inTrash(id) || !canTrash(id)) return;
    renaming = setTimeout(() => { if (chosen.size === 1 && chosen.has(id)) startRename(id); }, 500);
  });
  middle.addEventListener('dblclick', (e) => { clearTimeout(renaming); if (!finger && press.id && !e.target.closest('input, button')) openOne(press.id); });

  function sweep(e) {
    const edge = area.getBoundingClientRect();
    if (e.clientX > edge.left + area.clientWidth) return; // the scroll bar
    const kept = e.metaKey || e.ctrlKey || e.shiftKey ? [...chosen] : [];
    pick(kept);
    e.preventDefault();
    list.focus({ preventScroll: true });
    sweeping = true;
    const stop = new AbortController();
    const { signal } = stop;
    const from = { x: e.clientX, y: e.clientY + area.scrollTop };
    area.setPointerCapture(e.pointerId);
    area.addEventListener('pointermove', (m) => {
      const y = clamp(m.clientY, edge.top, edge.bottom);
      const x = clamp(m.clientX, edge.left, edge.right);
      const [l, r] = [from.x, x].sort((a, b) => a - b);
      const [t, b] = [from.y - area.scrollTop, y].sort((a, c) => a - c);
      const top = Math.max(t, edge.top);
      lasso.hidden = false;
      Object.assign(lasso.style, { left: `${l}px`, top: `${top}px`, width: `${r - l}px`, height: `${b - top}px` });
      const over = items().filter((el) => { const q = el.getBoundingClientRect(); return q.left < r && q.right > l && q.top < b && q.bottom > t; });
      pick([...new Set([...kept, ...over.map((el) => el.dataset.file)])]);
    }, { signal });
    const end = () => { stop.abort(); lasso.hidden = true; sweeping = false; describe(); };
    area.addEventListener('pointerup', end, { signal });
    area.addEventListener('pointercancel', end, { signal });
  }

  list.addEventListener('dragstart', (e) => {
    const id = e.target.closest?.('.f-item')?.dataset.file;
    if (!id) return;
    if (!chosen.has(id)) pick([id]);
    e.dataTransfer.setData(DRAG, JSON.stringify([...chosen]));
    e.dataTransfer.effectAllowed = 'move';
  });

  /* ---------- Right-click, renaming and keys ---------- */

  /** The nearest file in the row above or below, wherever the rows end. */
  function rowOver(id, way) {
    const from = item(id)?.getBoundingClientRect();
    if (!from) return -1;
    const rest = items().map((el) => ({ id: el.dataset.file, r: el.getBoundingClientRect() })).filter(({ r }) => (way === 'down' ? r.top > from.top + 4 : r.top < from.top - 4));
    const row = way === 'down' ? Math.min(...rest.map(({ r }) => r.top)) : Math.max(...rest.map(({ r }) => r.top));
    const [best] = rest.filter(({ r }) => Math.abs(r.top - row) < 4).sort((a, b) => Math.abs(a.r.left - from.left) - Math.abs(b.r.left - from.left));
    return best ? spotOf(best.id) : -1;
  }

  function menuFor(id) {
    const many = [...chosen];
    const look = { label: `Quick Look “${nameOf(id)}”`, run: () => peeking.set(id) };
    if (inTrash(id)) return [{ label: 'Put Back', run: () => putBack(many) }, '-', look];
    const url = file(id).project?.url;
    return [
      { label: 'Open', run: () => many.forEach(openOne) }, '-',
      { label: 'Move to Trash', off: !many.some(canTrash), run: () => toTrash(many) }, '-',
      { label: 'Get Info', run: () => pick([id]) },
      { label: 'Rename', off: file(id).fixed || many.length > 1, run: () => startRename(id) },
      look,
      url && '-', url && { label: 'Copy Link', run: () => navigator.clipboard?.writeText(url).catch(() => { /* not allowed */ }) },
    ];
  }
  area.addEventListener('contextmenu', (e) => {
    if (e.target.closest('input')) return;
    e.preventDefault();
    const id = e.target.closest('.f-item')?.dataset.file;
    if (id && !chosen.has(id)) pick([id]);
    if (!id) pick([]);
    (item(id) ?? list).focus({ preventScroll: true });
    showMenu(id ? menuFor(id) : [
      ...(place() === 'trash' ? [{ label: 'Empty Trash', off: !listing('trash').length, run: askToEmpty }, '-'] : []),
      { label: 'as Icons', ticked: view.get() === 'icons', run: () => view.set('icons') },
      { label: 'as List', ticked: view.get() === 'list', run: () => view.set('list') },
    ], { x: e.clientX, y: e.clientY, label: id ? nameOf(id) : 'View' });
  });

  function startRename(id) {
    const el = item(id);
    if (!el) return;
    const field = h('input', { class: 'name-field', value: nameOf(id), 'aria-label': 'New name', maxlength: '60' });
    let done = false;
    const end = (keep, stay) => {
      if (done) return;
      done = true;
      if (keep) rename(id, field.value);
      render();
      if (stay) reveal(id);
    };
    field.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter' && !e.isComposing) end(true, true);
      if (e.key === 'Escape') end(false, true);
    });
    field.addEventListener('blur', () => end(true));
    el.draggable = false; // so the text can be selected with the mouse
    el.querySelector('.f-name').replaceWith(field);
    field.focus({ preventScroll: true });
    field.select();
  }

  win.el.addEventListener('keydown', (e) => {
    if (e.target.closest('input, button, a') || side.contains(e.target)) return;
    const command = e.metaKey || e.ctrlKey;
    const focused = document.activeElement?.dataset?.file;
    const many = chosen.size ? [...chosen] : focused ? [focused] : [];
    const now = spotOf(cursor);
    const listed = view.get() === 'list';
    const step = { ArrowLeft: !listed && -1, ArrowRight: !listed && 1, ArrowUp: listed ? -1 : 'up', ArrowDown: listed ? 1 : 'down' }[e.key];
    if (command && e.key.toLowerCase() === 'a') {
      chosen = new Set(files.map((f) => f.id));
      mark();
    } else if (command && e.key === 'Backspace') toTrash(many);
    else if (command && (e.key === 'ArrowDown' || e.key === 'o')) many.forEach(openOne);
    else if (command && e.key === 'ArrowUp') walk(-1);
    else if (command || e.altKey) return;
    else if (step) {
      if (!files.length) return;
      const next = typeof step === 'string' ? rowOver(cursor, step) : now + step;
      if (now < 0) land(focused ? spotOf(focused) : 0);
      else if (files[next]) land(next, e.shiftKey);
    } else if (e.key === 'Home' || e.key === 'End') { if (files.length) land(e.key === 'Home' ? 0 : files.length - 1, e.shiftKey); } else if (e.key === 'Enter') { if (many.length === 1 && !inTrash(many[0]) && canTrash(many[0])) startRename(many[0]); }
    else if (e.key === ' ') { if (many.length) peeking.set(chosen.has(cursor) ? cursor : many[0]); } else return;
    e.preventDefault();
  });

  /* ---------- Together ---------- */

  const main = h('div', { class: 'main' },
    toolbar({
      title, lights: false,
      left: [h('div', { class: 'pill f-walk' }, back, h('i'), forward)],
      right: [h('div', { class: 'pill f-views', role: 'group', 'aria-label': 'View' }, asIcons, asList), search],
    }),
    strip, middle,
    h('div', { class: 'f-foot' }, status, slider));
  win.body.append(side, main);

  size.follow((v) => {
    const px = clamp(Number(v) || 64, ...SIZES);
    slider.value = px;
    list.style.setProperty('--art', `${px}px`);
  }, win.signal);
  view.follow(render, win.signal);
  disk.follow(render, win.signal);

  /** A place, or a place and what to do there: 'trash/empty'. */
  function show(where) {
    const [id, then] = String(where).split('/');
    go(id);
    if (then === 'empty') askToEmpty();
  }
  show(what);
  return { show };
}
