/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The parts of a project page you can try. Each one gets a signal that says when the page is left. */

import { calm, clamp, h, symbol } from '../kit.js';
import { buildWorkflow, OPS, ORDERS } from '../../../src/workflow-data.js';
import { startPushups } from './pushup-engine.js';
import { cx } from './parts.js';
import s from '../../css/store.module.css';

/* ---------- The pushup counter from Only Gains ---------- */

function pushup(signal) {
  let controls = null;
  let reading = null;
  const canvas = h('canvas', { tabindex: '0', role: 'img', 'aria-label': 'The tracked body doing pushups. Arrow keys turn it.', on: {
    pointerdown: (e) => canvas.setPointerCapture(e.pointerId),
    pointermove: (e) => { if (canvas.hasPointerCapture(e.pointerId)) controls?.turn(e.movementX * -0.01); },
    keydown: (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      controls?.turn(e.key === 'ArrowLeft' ? 0.15 : -0.15);
    },
  } });
  const count = h('strong', { text: '0' });
  const unit = document.createTextNode(' pushups');
  const words = document.createTextNode('Loading the recording…');
  const elbow = h('span', { hidden: true });
  const button = h('button', { type: 'button', class: s.pill, text: 'Play', disabled: true, on: { click: () => controls?.play(!reading.isPlaying) } });
  const slider = h('input', { type: 'range', min: '0', max: '1', value: '0', disabled: true, 'aria-label': 'Place in the recording', on: { input: () => controls?.goTo(Number(slider.value)) } });
  const seconds = h('span', { class: s.seconds, text: '0 s' });
  const box = h('div', { 'aria-busy': 'true' },
    h('div', { class: s.stage }, canvas, h('p', { class: s.reps }, count, unit), h('p', { class: s.reading }, words, elbow)),
    h('div', { class: s.controls }, button, slider, seconds));

  const draw = (now) => {
    reading = now;
    const at = Math.round(now.time / 1000);
    const name = now.reps === 1 ? 'pushup' : 'pushups';
    box.setAttribute('aria-busy', 'false');
    button.disabled = slider.disabled = false;
    count.textContent = now.reps;
    unit.data = ` ${name}`;
    words.data = now.words;
    elbow.hidden = now.angle == null;
    elbow.textContent = now.angle == null ? '' : `Elbow ${Math.round(now.angle)}°`;
    button.textContent = now.isPlaying ? 'Pause' : 'Play';
    slider.max = Math.round(now.length);
    slider.value = Math.round(now.time);
    slider.setAttribute('aria-valuetext', `${at} seconds, ${now.reps} ${name}`);
    seconds.textContent = `${at} s`;
  };
  // Once it's on the page, because it draws at the size it finds there
  requestAnimationFrame(() => startPushups(canvas, draw, signal).then((made) => { controls = made; }).catch(() => {
    if (!signal.aborted) { words.data = "The recording didn't load."; box.setAttribute('aria-busy', 'false'); }
  }));
  return box;
}

/* ---------- How the Swastik website opens: an empty room that becomes a kitchen ---------- */

const LAST = 12;
const BUILD_MS = 2800;

function room(signal) {
  let step = 1; // 1 is the empty room, 12 the finished kitchen
  let frame = 0;
  const layers = Array.from({ length: LAST }, (_, i) => h('img', { src: `/mac/work/swastik-room-${String(i + 1).padStart(2, '0')}.webp`, alt: '', draggable: 'false' }));
  const stage = h('div', { class: cx(s.stage, s.room), role: 'img', 'aria-label': 'An empty room that turns into a finished kitchen' }, layers);
  const slider = h('input', { type: 'range', min: '1', max: String(LAST), step: 'any', value: '1', 'aria-label': 'Build the kitchen', on: { input: () => goTo(Number(slider.value)) } });
  const button = h('button', { type: 'button', class: s.pill, on: { click: () => (frame ? stop() : build()) } });
  const done = h('span', { class: s.seconds });

  function draw() {
    const under = Math.floor(step);
    const built = Math.round(((step - 1) / (LAST - 1)) * 100);
    // Between two pictures, the next one fades in over the one before
    layers.forEach((img, i) => { img.style.opacity = i + 1 === under ? 1 : i === under ? step - under : 0; });
    slider.value = step;
    slider.setAttribute('aria-valuetext', `${built}% built`);
    done.textContent = `${built}%`;
    button.textContent = frame ? 'Pause' : 'Build it';
  }
  function stop() { cancelAnimationFrame(frame); frame = 0; draw(); }
  function goTo(next) { step = clamp(next, 1, LAST); stop(); }
  function build() {
    if (calm()) { goTo(LAST); return; }
    const from = step >= LAST ? 1 : step;
    const begin = performance.now();
    frame = requestAnimationFrame(function move(now) {
      step = clamp(from + ((now - begin) / BUILD_MS) * (LAST - 1), from, LAST);
      if (step < LAST) frame = requestAnimationFrame(move); else frame = 0;
      draw();
    });
    draw();
  }
  const follow = (e) => {
    const { left, width } = stage.getBoundingClientRect();
    goTo(1 + ((e.clientX - left - 20) / (width - 40)) * (LAST - 1));
  };
  stage.addEventListener('pointerdown', (e) => { if (e.button) return; stage.setPointerCapture(e.pointerId); follow(e); });
  stage.addEventListener('pointermove', (e) => { if (stage.hasPointerCapture(e.pointerId)) follow(e); });
  signal.addEventListener('abort', () => cancelAnimationFrame(frame));
  draw();
  return h('div', {}, stage, h('div', { class: s.controls }, button, slider, done));
}

/* ---------- An order the way staff say it. The example comes from the stock app's own instructions ---------- */

const UNDERSTOOD = [['Board', 'MDF'], ['Thickness', '12 mm'], ['Size', '7 x 4 ft'], ['Sheets', '10']];

const spoken = () => h('div', { class: s.spoken }, h('p', { text: '“MDF barah mm saat chaar das”' }), symbol('chevron-right', s.turn),
  h('dl', {}, UNDERSTOOD.map(([name, value]) => h('div', {}, h('dt', { text: name }), h('dd', { text: value })))));

/* ---------- A small automation the visitor can change ----------
   It runs through the Nody Quest engine in api/run.js. If the server can't be reached, the same engine runs here, and the line under it says so. */

const SAYS = { '>': 'is more than', '<': 'is less than', '=': 'is exactly', '!=': 'is not', contains: 'contains' };
const START = { amount: '1000', city: 'Pune' };
const rupees = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;
const orderLine = ({ name, city, amount }) => `${name}, ${city}, ${rupees(amount)}`;
const svg = (tag, props = {}) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(props)) el.setAttribute(k, v); return el; };

async function execute(rule) {
  const begin = performance.now();
  try {
    const res = await fetch('/api/run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rule), signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    const result = await res.json();
    return { ...result, note: `Answered by my server in ${Math.round(performance.now() - begin)} ms.` };
  } catch {
    await import('../../../src/vendor/engine.js');
    return { ...window.NQ.run(buildWorkflow(rule), ORDERS), note: "The server didn't answer, so the same engine ran in your browser." };
  }
}

function rule(signal) {
  const list = (items) => h('ul', {}, items.map((text) => h('li', { text })));
  const boxed = (name, title, inside) => h('div', { class: s.box, 'data-box': name }, h('h3', { text: title }), inside);
  const field = h('select', { 'aria-label': 'What to look at', on: { change: () => setField() } }, Object.keys(START).map((name) => h('option', { text: name })));
  const op = h('select', { 'aria-label': 'How to compare' });
  const value = h('input', { 'aria-label': 'Compare with', maxlength: '40', autocomplete: 'off', spellcheck: 'false' });
  const button = h('button', { type: 'submit', class: cx(s.pill, s.main), text: 'Run it' });
  const [team, sheet] = [list([]), list([])];
  const orders = boxed('orders', 'New orders', list(ORDERS.map(orderLine)));
  const check = h('form', { class: cx(s.box, s.check), on: { submit: (e) => { e.preventDefault(); run(); } } }, h('h3', { text: "If the order's" }), field, op, value, button);
  const yes = boxed('yes', 'Yes: message the team', team);
  const no = boxed('no', 'No: add to the sheet', sheet);
  const lines = svg('svg', { 'aria-hidden': 'true' });
  const board = h('div', { class: s.board }, lines, orders, check, h('div', { class: s.ends }, yes, no));
  const status = h('p', { role: 'status', class: s.status, text: 'Press Run it to send the orders.' });

  function setField() {
    op.replaceChildren(...OPS[field.value].map((key) => h('option', { value: key, text: SAYS[key] })));
    value.value = START[field.value];
    value.inputMode = field.value === 'amount' ? 'numeric' : 'text';
  }

  /* The lines between the boxes, as they are placed now */
  let paths = {};
  function connect() {
    const base = board.getBoundingClientRect();
    if (!base.width) return;
    const place = (el) => { const r = el.getBoundingClientRect(); return { left: r.left - base.left, right: r.right - base.left, top: r.top - base.top, bottom: r.bottom - base.top, x: (r.left + r.right) / 2 - base.left, y: (r.top + r.bottom) / 2 - base.top }; };
    const [a, c, y, n] = [orders, check, yes, no].map(place);
    const across = c.left >= a.right;
    const line = (from, to, off) => {
      if (across) { const [half, up] = [(from.right + to.left) / 2, from.y + off]; return `M${from.right} ${up} C${half} ${up} ${half} ${to.y} ${to.left} ${to.y}`; }
      const [half, x] = [(from.bottom + to.top) / 2, from.x + off * 3];
      return `M${x} ${from.bottom} C${x} ${half} ${to.x} ${half} ${to.x} ${to.top}`;
    };
    lines.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`);
    paths = { in: svg('path', { d: line(a, c, 0) }), yes: svg('path', { d: line(c, y, -14) }) };
    if (across) paths.no = svg('path', { d: line(c, n, 14) }); // stacked, it would run across the box before it
    lines.replaceChildren(...Object.values(paths));
  }

  /** One dot for each order, along the line it really took. */
  function send(name, many) {
    const path = paths[name];
    if (!path || calm()) return Promise.resolve();
    const length = path.getTotalLength();
    return Promise.all(Array.from({ length: many }, async (_, i) => {
      const dot = svg('circle', { r: 5 });
      lines.append(dot);
      const moving = dot.animate(Array.from({ length: 21 }, (_, k) => {
        const spot = path.getPointAtLength(length * (1 - (1 - k / 20) ** 2));
        return { transform: `translate(${spot.x}px, ${spot.y}px)` };
      }), { duration: 520, delay: i * 90, fill: 'backwards' });
      signal.addEventListener('abort', () => moving.cancel());
      await moving.finished.catch(() => {});
      dot.remove();
    }));
  }

  async function run() {
    if (button.disabled) return;
    button.disabled = true;
    status.textContent = 'Running…';
    team.replaceChildren();
    sheet.replaceChildren();
    const result = await execute({ field: field.value, op: op.value, value: value.value.trim() });
    if (signal.aborted) return;
    button.disabled = false;
    if (result.errors.length) { status.textContent = result.errors[0]; return; }
    button.disabled = true;
    await send('in', ORDERS.length);
    await Promise.all([send('yes', result.slack.length), send('no', result.sheets.length)]);
    if (signal.aborted) return;
    const fill = (ul, items) => ul.replaceChildren(...list(items.length ? items : ['Nothing this time']).children);
    fill(team, result.slack.map(({ text }) => text.replace(/₹(\d+)/, (_, amount) => rupees(amount))));
    fill(sheet, result.sheets.map(orderLine));
    status.textContent = result.note;
    button.disabled = false;
  }

  setField();
  const sizes = new ResizeObserver(connect);
  sizes.observe(board);
  signal.addEventListener('abort', () => sizes.disconnect());
  return h('div', {}, board, status);
}

export const demos = { pushup, room, spoken, rule };
