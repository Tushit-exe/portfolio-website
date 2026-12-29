/* The visitor's rule runs through the Nody Quest engine in api/run.js. If the server can't be
   reached, the same engine runs in the browser and the page says so. */
import { buildWorkflow, ORDERS, OPS } from './workflow-data.js';

const $ = (id) => document.getElementById(id);
const OP_LABELS = { '>': 'is more than', '<': 'is less than', '=': 'is exactly', '!=': 'is not', contains: 'contains' };
const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

export function initWorkflow(reducedMotion) {
  const board = $('flow');
  const svg = $('flow-lines');
  const form = $('flow-form');
  const status = $('flow-status');
  const runButton = $('flow-run');
  const [field, op, value] = ['flow-field', 'flow-op', 'flow-value'].map($);
  let paths = {};

  const list = (id, items) => $(id).replaceChildren(...items.map((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  }));

  list('flow-orders', ORDERS.map((o) => `${o.name}, ${o.city}, ${rupees(o.amount)}`));

  function setOps() {
    op.replaceChildren(...OPS[field.value].map((key) => new Option(OP_LABELS[key], key)));
    value.value = field.value === 'amount' ? '1000' : 'Hubballi';
    value.inputMode = field.value === 'amount' ? 'numeric' : 'text';
  }

  function drawLines() {
    const base = board.getBoundingClientRect();
    svg.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`);
    const box = (name) => {
      const r = board.querySelector(`[data-node="${name}"]`).getBoundingClientRect();
      return { l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top, cx: (r.left + r.right) / 2 - base.left, cy: (r.top + r.bottom) / 2 - base.top };
    };
    const n = { orders: box('orders'), check: box('check'), team: box('team'), log: box('log') };
    const across = n.check.l >= n.orders.r;
    const line = (a, b, offset) => {
      if (across) {
        const y = a.cy + offset;
        const m = (a.r + b.l) / 2;
        return `M${a.r} ${y} C${m} ${y} ${m} ${b.cy} ${b.l} ${b.cy}`;
      }
      const x = a.cx + offset * 3;
      const m = (a.b + b.t) / 2;
      return `M${x} ${a.b} C${x} ${m} ${b.cx} ${m} ${b.cx} ${b.t}`;
    };
    svg.innerHTML = '';
    paths = {};
    for (const [key, d] of Object.entries({ in: line(n.orders, n.check, 0), yes: line(n.check, n.team, -14), no: line(n.check, n.log, 14) })) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      svg.append(path);
      paths[key] = path;
    }
  }

  // One dot per order, moving down the line it really took
  async function send(key, count) {
    if (reducedMotion || !count) return;
    const path = paths[key];
    const total = path.getTotalLength();
    await Promise.all(Array.from({ length: count }, (_, i) => new Promise((done) => {
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', 5);
      dot.style.opacity = 0;
      svg.append(dot);
      const begin = performance.now() + i * 90;
      const step = (now) => {
        const t = Math.min(1, (now - begin) / 520);
        if (t >= 0) {
          const { x, y } = path.getPointAtLength(total * (1 - (1 - t) ** 2));
          dot.setAttribute('cx', x);
          dot.setAttribute('cy', y);
          dot.style.opacity = 1;
        }
        if (t < 1) requestAnimationFrame(step);
        else { dot.remove(); done(); }
      };
      requestAnimationFrame(step);
    })));
  }

  async function execute(rule) {
    const begin = performance.now();
    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rule),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(String(res.status));
      const result = await res.json();
      const where = result.region === 'local' ? 'local server' : `server in ${result.region}`;
      return { ...result, note: `POST /api/run returned 200 in ${Math.round(performance.now() - begin)} ms. The engine took ${result.ms} ms on the ${where}.` };
    } catch {
      await import('./vendor/engine.js');
      const result = window.NQ.run(buildWorkflow(rule), ORDERS);
      return { ...result, note: "The server didn't answer, so the same engine ran in your browser." };
    }
  }

  async function run() {
    const rule = { field: field.value, op: op.value, value: value.value.trim() };
    runButton.disabled = true;
    status.classList.remove('is-error');
    status.textContent = 'Running';
    list('flow-slack', []);
    list('flow-sheets', []);
    drawLines();
    const result = await execute(rule);
    if (result.errors.length) {
      status.textContent = result.errors[0];
      status.classList.add('is-error');
    } else {
      await send('in', ORDERS.length);
      await Promise.all([send('yes', result.slack.length), send('no', result.sheets.length)]);
      list('flow-slack', result.slack.length ? result.slack.map((m) => m.text.replace(/₹(\d+)/, (_, n) => rupees(n))) : ['Nothing this time']);
      list('flow-sheets', result.sheets.length ? result.sheets.map((r) => `${r.name}, ${r.city}, ${rupees(r.amount)}`) : ['Nothing this time']);
      status.textContent = result.note;
    }
    runButton.disabled = false;
  }

  field.addEventListener('change', setOps);
  form.addEventListener('submit', (e) => { e.preventDefault(); run(); });
  new ResizeObserver(drawLines).observe(board);
  setOps();
  drawLines();
  new IntersectionObserver(([entry], observer) => {
    if (entry.isIntersecting) { observer.disconnect(); run(); }
  }, { threshold: 0.4 }).observe(board);
}
