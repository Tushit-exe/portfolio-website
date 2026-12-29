/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The film's pictures. Packed they're about 9 MB, unpacked over 1 GB, so only the ones around the picture on
   screen are kept unpacked, and a few further apart for fast scrolls. */

const AHEAD = 8;
const BEHIND = 5;
const FAR = 14; // every 14th picture is always ready

function unpacker() {
  const waiting = new Map();
  let worker = null;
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
    worker = new Worker(new URL('./film-worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => give(data.id, data.bitmaps);
    worker.onerror = () => { worker = null; for (const key of [...waiting.keys()]) give(key, null); };
  } catch { /* unpacked on the page instead */ }
  return (blobs) => (worker
    ? new Promise((done, fail) => { id += 1; waiting.set(id, { blobs, done, fail }); worker.postMessage({ id, blobs }); })
    : here(blobs));
}

export function createFilm(count, onReady) {
  const packed = new Array(count);
  const ready = new Map(); // number -> { img, cut }
  const asked = new Set();
  const unpack = createFilm.unpack ??= unpacker();
  let at = 0;
  let ahead = 1;
  let held = -1; // the picture on screen
  let over = false;

  const close = (one) => { one.img.close?.(); one.cut?.close?.(); };
  const wanted = (n) => {
    const d = (n - at) * ahead;
    return n === held || (d >= -BEHIND && d <= AHEAD) || n % FAR === 0 || n === count - 1;
  };
  function fetchBitmaps(n) {
    if (!packed[n] || ready.has(n) || asked.has(n)) return;
    asked.add(n);
    unpack(packed[n]).then(([img, cut]) => {
      asked.delete(n);
      if (over || !wanted(n)) { close({ img, cut }); return; }
      ready.set(n, { img, cut });
      onReady();
    }, () => asked.delete(n));
  }
  function around(i) {
    if (i !== at) ahead = Math.sign(i - at);
    at = i;
    for (const [n, one] of ready) if (!wanted(n)) { close(one); ready.delete(n); }
    // Only a few at a time, nearest first, so the one needed next never waits behind the others
    for (let d = 0; d < count && asked.size < 4; d += 1) {
      for (const n of [i + d * ahead, i - d * ahead]) if (n >= 0 && n < count && wanted(n) && asked.size < 4) fetchBitmaps(n);
    }
  }
  return {
    add(n, blobs) { packed[n] = blobs; around(at); },
    /** The closest picture that's ready on the way to number i. Never past it, and never one step back, because
        that shows as a flicker. */
    get(i) {
      around(i);
      if (!ready.size) return null;
      if (!ready.has(held)) held = [...ready.keys()].reduce((a, b) => (Math.abs(b - i) < Math.abs(a - i) ? b : a));
      const way = Math.sign(i - held);
      for (let n = i; n !== held; n -= way) if (ready.has(n)) { held = n; break; }
      return { n: held, ...ready.get(held) };
    },
    end() { over = true; ready.forEach(close); ready.clear(); },
  };
}
