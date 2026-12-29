/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The few helpers everything here is built with. */

/** h('button', { class: 'x', text: 'Hi', on: { click } }, child, …) makes an element. */
export function h(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'on') for (const [name, run] of Object.entries(value)) node.addEventListener(name, run);
    else if (key === 'style') for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v);
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter((c) => c !== undefined && c !== null && c !== false));
  return node;
}

/** A value others can follow. With `save` it survives a reload; `area` picks local or session storage. */
export function cell(initial, { save, area = 'localStorage' } = {}) {
  let value = initial;
  const key = save && `mac.${save}`;
  if (key) {
    try {
      const kept = window[area].getItem(key);
      if (kept !== null) value = JSON.parse(kept);
    } catch { /* private window: starts fresh */ }
  }
  const followers = new Set();
  return {
    get: () => value,
    set(next) {
      if (Object.is(next, value)) return;
      value = next;
      if (key) { try { window[area].setItem(key, JSON.stringify(next)); } catch { /* not kept */ } }
      for (const run of [...followers]) run(value);
    },
    /** Runs now and on every change, until `signal` is aborted. */
    follow(run, signal) {
      if (signal?.aborted) return;
      followers.add(run);
      signal?.addEventListener('abort', () => followers.delete(run));
      run(value);
    },
  };
}

/** A one-colour picture from public/mac/symbols that takes the text colour. */
export const symbol = (name, cls = '') => h('span', { class: `sym ${cls}`, 'aria-hidden': 'true', style: { '--sym': `url(/mac/symbols/${name}.png)` } });

export const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
export const isPhone = () => window.innerWidth < 768;
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const mix = (a, b, p) => a + (b - a) * p;
export const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });

/* ---------- Movement ---------- */

/** How far along a spring is at every frame, from 0 to 1. */
function springs(stiffness, damping) {
  const at = [0];
  let place = 0;
  let speed = 0;
  while (at.length < 90 && (Math.abs(1 - place) > 0.001 || Math.abs(speed) > 0.02)) {
    for (let n = 0; n < 16; n++) { speed += ((1 - place) * stiffness - speed * damping) / 960; place += speed / 960; }
    at.push(place);
  }
  return [...at, 1];
}

const REST = { x: 0, y: 0, size: 1, clear: 1 };
const moves = new WeakMap(); // element: what is moving it

function poseOf(el) {
  const { opacity, transform } = getComputedStyle(el);
  const m = new DOMMatrix(transform);
  return { x: m.e, y: m.f, size: m.a, clear: Number(opacity) };
}

/** Moves an element to a pose: { x, y, size, clear }, where `clear` is its opacity. It starts from `from`, or from
    wherever the last move has it now. `how` is { ms, ease } or { spring: [stiffness, damping] }. */
export async function move(el, to, how, from) {
  const start = { ...REST, ...(from ?? poseOf(el)) };
  const end = { ...REST, ...to };
  const frame = (p) => ({ opacity: clamp(mix(start.clear, end.clear, p), 0, 1), transform: `translate(${mix(start.x, end.x, p)}px, ${mix(start.y, end.y, p)}px) scale(${mix(start.size, end.size, p)})` });
  const steps = how.spring && !calm() ? springs(...how.spring) : [0, 1];
  const time = calm() ? 0 : how.ms ?? ((steps.length - 1) * 1000) / 60;
  const next = el.animate(steps.map(frame), { duration: time, easing: how.ease ?? 'linear', fill: 'both' });
  moves.get(el)?.cancel();
  moves.set(el, next);
  try { await next.finished; } catch { return false; } // something else took over
  if (moves.get(el) !== next) return false;
  if (Object.keys(REST).every((key) => end[key] === REST[key])) { next.cancel(); moves.delete(el); }
  return true;
}
