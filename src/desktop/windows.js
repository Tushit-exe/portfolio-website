/* The desktop's windows: open, drag, bring to front, minimise, maximise and close.
   A window's width can be a function, asked again each time the window is placed. */

const GAP_X = 24; // room left around a window that would otherwise fill the desktop
const GAP_Y = 16;
const STEP = 28; // each further window opens this much lower and to the right
const NUDGE = 24; // one press of an arrow key
const GRIP = 140; // how much of the bar always stays on the desktop, sideways
const SLOP = 3; // a hand shakes this much during a plain click
const PHONE = 768;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));

function make(tag, className, attributes = {}) {
  const el = document.createElement(tag);
  el.className = className;
  for (const [name, value] of Object.entries(attributes)) el.setAttribute(name, value);
  return el;
}

export function createWindows(area, onChange = () => {}) {
  const wins = new Map();
  const stack = []; // back to front

  const state = (id) => wins.get(id)?.state ?? 'closed';

  /* ---------- Place ---------- */

  // The one place that writes position and size. x and y are kept while maximised, for restoring
  function place(win) {
    const W = area.clientWidth;
    const H = area.clientHeight;
    if (!W || !H) return;
    const w = Math.min(typeof win.width === 'function' ? win.width() : win.width, W - GAP_X);
    const h = Math.min(win.height, H - GAP_Y);
    if (!win.moved) {
      win.x = Math.min((W - w) / 2 + win.slot * STEP, W - w);
      win.y = Math.min((H - h) / 2 + win.slot * STEP, H - h);
    }
    const grip = Math.min(GRIP, w);
    win.x = Math.round(clamp(win.x, grip - w, W - grip));
    win.y = Math.round(clamp(win.y, 0, Math.max(0, H - win.bar.offsetHeight - win.el.clientTop)));
    const [x, y, wide, high] = win.max ? [0, 0, W, H] : [win.x, win.y, w, h];
    Object.assign(win.el.style, { left: `${x}px`, top: `${y}px`, width: `${wide}px`, height: `${high}px` });
  }

  function moveTo(win, x, y) {
    Object.assign(win, { x, y, moved: true });
    place(win);
  }

  function maximise(win, on) {
    win.max = on;
    win.el.classList.toggle('is-max', on);
    win.maxButton.setAttribute('aria-label', `${on ? 'Restore' : 'Maximise'} ${win.title}`);
    place(win);
  }

  /* ---------- Order ---------- */

  // Numbered from 1 each time, so a window can never climb above the dock
  function front(win) {
    if (win) stack.push(...stack.splice(stack.indexOf(win), 1));
    const top = stack.findLast((w) => w.state === 'open');
    stack.forEach((w, i) => {
      w.el.style.zIndex = i + 1;
      w.el.classList.toggle('is-front', w === top);
    });
  }

  /* ---------- Open, minimise, close ---------- */

  function setState(win, next) {
    win.state = next;
    win.el.dataset.state = next;
    win.el.hidden = next !== 'open';
    front(next === 'open' ? win : null);
    onChange(win.id, next);
  }

  function open(id, { focus = true } = {}) {
    const win = wins.get(id);
    if (!win) return;
    if (win.state === 'closed') {
      // The first free step, so two windows never open exactly on top of each other
      const taken = stack.filter((w) => w.state !== 'closed').map((w) => w.slot);
      win.slot = 0;
      while (taken.includes(win.slot)) win.slot += 1;
      win.moved = false;
      maximise(win, false);
    }
    if (win.state === 'open') front(win);
    else {
      setState(win, 'open');
      place(win); // once it's visible, so its bar can be measured
    }
    if (focus) win.el.focus({ preventScroll: true });
  }

  function leave(id, next) {
    const win = wins.get(id);
    if (!win || win.state === next || win.state === 'closed') return;
    setState(win, next);
    win.opener?.()?.focus({ preventScroll: true });
  }

  const minimise = (id) => leave(id, 'minimised');
  const close = (id) => leave(id, 'closed');

  /* ---------- Bar ---------- */

  function listen(win) {
    const { el, bar } = win;
    let drag = null;
    el.addEventListener('pointerdown', () => front(win));
    el.addEventListener('focusin', () => front(win));

    bar.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !e.isPrimary || win.max || e.target.closest('button')) return;
      // On a phone a swipe has to scroll the page
      if (e.pointerType === 'touch' && area.clientWidth < PHONE) return;
      drag = { id: e.pointerId, fromX: e.clientX, fromY: e.clientY, x: win.x, y: win.y, moving: false };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || win.max) return;
      const dx = e.clientX - drag.fromX;
      const dy = e.clientY - drag.fromY;
      if (!drag.moving && Math.hypot(dx, dy) < SLOP) return;
      drag.moving = true;
      moveTo(win, drag.x + dx, drag.y + dy);
    });
    bar.addEventListener('lostpointercapture', () => { drag = null; }); // let go, or cancelled

    bar.addEventListener('dblclick', (e) => {
      if (!e.target.closest('button')) maximise(win, !win.max);
    });
    bar.addEventListener('keydown', (e) => {
      const arrow = ARROWS[e.key];
      // With a modifier these are the browser's own shortcuts
      if (!arrow || e.target !== bar || win.max || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      moveTo(win, win.x + arrow[0] * NUDGE, win.y + arrow[1] * NUDGE);
    });
  }

  function add({ id, title, body, width, height, opener }) {
    const el = make('section', 'win', {
      id: `win-${id}`, role: 'dialog', 'aria-labelledby': `win-${id}-title`, tabindex: '-1', 'data-state': 'closed',
    });
    const bar = make('header', 'win-bar', {
      tabindex: '0', role: 'group', 'aria-label': `Move the ${title} window with the arrow keys`,
    });
    const lights = make('div', 'win-lights');
    const light = (name, label) => make('button', `win-light ${name}`, { type: 'button', 'aria-label': `${label} ${title}` });
    const closeButton = light('win-close', 'Close');
    const minButton = light('win-min', 'Minimise');
    const maxButton = light('win-max', 'Maximise');
    const heading = make('h2', 'win-title', { id: `win-${id}-title` });
    const inside = make('div', 'win-body');
    heading.textContent = title;
    lights.append(closeButton, minButton, maxButton);
    bar.append(lights, heading);
    inside.append(body);
    el.append(bar, inside);
    el.hidden = true;
    bar.style.userSelect = bar.style.webkitUserSelect = 'none'; // or a drag selects the title

    const win = {
      id, title, el, bar, maxButton, width, height, opener, state: 'closed', x: 0, y: 0, slot: 0, moved: false, max: false,
    };
    closeButton.addEventListener('click', () => close(id));
    minButton.addEventListener('click', () => minimise(id));
    maxButton.addEventListener('click', () => maximise(win, !win.max));
    listen(win);
    wins.set(id, win);
    stack.push(win);
    touch(win);
    area.append(el);
    return el;
  }

  /* ---------- Resize ---------- */

  function touch(win) {
    win.bar.style.touchAction = area.clientWidth < PHONE ? '' : 'none';
  }

  new ResizeObserver(() => {
    for (const win of wins.values()) {
      touch(win);
      if (win.state !== 'closed') place(win);
    }
  }).observe(area);

  return { add, open, minimise, close, state };
}
