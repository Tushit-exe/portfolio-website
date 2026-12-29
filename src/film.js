/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The film's pictures, in two sizes. A small copy of the whole film comes first, in one file, so there's always the
   right picture to show, even on a first visit over a slow line. The sharp ones take over as they arrive.
   Unpacked, the sharp ones are over 800 MB, so only those around the picture on screen are kept unpacked. */

const SHARP = { ahead: 12, behind: 4, atOnce: 5 };
const SMALL = { ahead: 30, behind: 14, atOnce: 8, far: 7 }; // every 7th small one is always ready, for the fastest scrolls
const SOON = 3; // this many sharp ones in a row have to be ready before they take over during a move

/* ---------- Unpacking, away from the page, so scrolling never waits for it ---------- */

function unpacker() {
  const waiting = new Map();
  const workers = [];
  let id = 0;
  const here = (blobs) => Promise.all(blobs.map((blob) => {
    if (!blob) return null;
    if (window.createImageBitmap) return createImageBitmap(blob);
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    return new Promise((done, fail) => { img.onload = () => done(img); img.onerror = fail; }).finally(() => URL.revokeObjectURL(img.src));
  }));
  const give = (key, bitmaps) => {
    const { blobs, done, fail } = waiting.get(key) ?? {};
    if (!waiting.delete(key)) return;
    if (bitmaps) done(bitmaps);
    else here(blobs).then(done, fail);
  };
  try {
    // One busy worker can't keep up with a fast scroll. More than three would take turns with the page itself.
    const many = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
    for (let n = 0; n < many; n += 1) {
      const worker = new Worker(new URL('./film-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => give(data.id, data.bitmaps);
      worker.onerror = () => { workers.length = 0; for (const key of [...waiting.keys()]) give(key, null); };
      workers.push(worker);
    }
  } catch { /* unpacked on the page instead */ }
  return (blobs) => (workers.length
    ? new Promise((done, fail) => { id += 1; waiting.set(id, { blobs, done, fail }); workers[id % workers.length].postMessage({ id, blobs }); })
    : here(blobs));
}

/* ---------- One size of the film ---------- */

function reel(count, { ahead, behind, atOnce, far }, unpack, onReady) {
  const packed = new Array(count);
  const ready = new Map(); // number -> { img, cut }
  const asked = new Set();
  let at = 0;
  let way = 1;
  let held = -1; // the picture on screen
  let over = false;

  const close = (one) => { one.img.close?.(); one.cut?.close?.(); };
  const wanted = (n) => {
    const d = (n - at) * way;
    return n === held || (d >= -behind && d <= ahead) || (far && (n % far === 0 || n === count - 1));
  };
  function fetchBitmaps(n) {
    if (!packed[n] || ready.has(n) || asked.has(n)) return;
    asked.add(n);
    unpack(packed[n]).then(([img, cut]) => {
      asked.delete(n);
      if (over || !wanted(n)) close({ img, cut });
      else { ready.set(n, { img, cut }); onReady(n); }
      if (!over) fill();
    }, () => asked.delete(n));
  }
  // Only a few at a time, nearest first, so the one needed next never waits behind the others
  function fill() {
    for (let d = 0; d < count && asked.size < atOnce; d += 1) {
      for (const n of [at + d * way, at - d * way]) if (n >= 0 && n < count && wanted(n) && asked.size < atOnce) fetchBitmaps(n);
    }
  }
  return {
    ready,
    add(n, blobs) { packed[n] = blobs; fill(); },
    has: (n) => Boolean(packed[n]),
    go(i) {
      if (i !== at) way = Math.sign(i - at);
      at = i;
      for (const [n, one] of ready) if (!wanted(n)) { close(one); ready.delete(n); }
      fill();
    },
    hold(n) { held = n; },
    /** The next few on the way are ready as well, so it won't run dry */
    runs(i) { for (let d = 0; d < SOON; d += 1) { const n = i + d * way; if (n >= 0 && n < count && !ready.has(n)) return false; } return true; },
    end() { over = true; ready.forEach(close); ready.clear(); },
  };
}

/* ---------- The film ---------- */

/** `onReady` runs when a picture that could be better than the one on screen is ready. */
export function createFilm(count, onReady) {
  const unpack = createFilm.unpack ??= unpacker();
  let at = 0;
  let shown = { n: -1, sharp: false };
  const news = (n) => { if (n === at || shown.n !== at) onReady(); };
  const sharp = reel(count, SHARP, unpack, news);
  const small = reel(count, SMALL, unpack, news);

  return {
    addSharp: sharp.add,
    addSmall: small.add,
    has: sharp.has,
    /** The picture for number i, or the closest one that's ready on the way there. Never past it, and never one step
        back, because that shows as a flicker. `moving` keeps to one size during a move: going to and fro between
        sharp and small would flicker too. */
    get(i, moving) {
      at = i;
      sharp.go(i);
      small.go(i);
      const isSharp = sharp.ready.has(i) && (!moving || shown.sharp || sharp.runs(i));
      if (isSharp) shown = { n: i, sharp: true };
      else if (small.ready.has(i)) shown = { n: i, sharp: false };
      else {
        const all = [...new Set([...sharp.ready.keys(), ...small.ready.keys()])];
        if (!all.length) return null;
        if (!all.includes(shown.n)) shown.n = all.reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a));
        const way = Math.sign(i - shown.n);
        for (let n = i; n !== shown.n; n -= way) if (all.includes(n)) { shown.n = n; break; }
        shown = { n: shown.n, sharp: sharp.ready.has(shown.n) };
      }
      sharp.hold(shown.sharp ? shown.n : -1);
      small.hold(shown.n);
      return { ...shown, ...(shown.sharp ? sharp : small).ready.get(shown.n), under: small.ready.get(shown.n)?.img };
    },
    end() { sharp.end(); small.end(); },
  };
}

/** Takes the file with the small pictures apart (tools/film-small.py makes it). Runs `each(number, blobs)`. */
export async function readSmall(src, each) {
  const answer = await fetch(src);
  if (!answer.ok) throw new Error(src);
  const data = await answer.arrayBuffer();
  const view = new DataView(data);
  const count = view.getUint32(0, true);
  let from = 4 + count * 8;
  const blob = (length) => { const part = length ? new Blob([new Uint8Array(data, from, length)], { type: 'image/webp' }) : null; from += length; return part; };
  for (let n = 0; n < count; n += 1) each(n, [blob(view.getUint32(4 + n * 8, true)), blob(view.getUint32(8 + n * 8, true))]);
}
