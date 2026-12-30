/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The opening. Scrolling plays a short film as still pictures on a canvas: the camera goes from
   my face, round behind my head, to the laptop, then into its screen. While I'm in front of the laptop, a picture of
   the desktop as it looks right now (mac/js/portrait.js) is painted into the film itself, on the same canvas, so
   nothing can come between me and it. Once I'm out of the way, the real desktop fades in over that picture and grows
   until it fills the window.
   At the top, a cut-out of the first picture sits exactly over the film. */

import { createFilm, readSmall } from './film.js';
import { createFollow } from './follow.js';
import { CORNERS, FIRST } from './screen.js';

const W = 1600; // the size all positions below are measured in
const H = 900;
const WIDE = { path: '/assets/turn/w/', small: '/assets/turn/w.bin', cuts: '/assets/screen/w/', count: 149, x: 0, w: W };
const TALL = { path: '/assets/turn/m/', small: '/assets/turn/m.bin', cuts: '/assets/screen/m/', count: 75, x: 303, w: 867 }; // phones get the middle only

const HAIR = 0.055; // top of the hair in the first picture
const LEAVE = 0.03; // the first screen has cleared by here: no later than the film starts (TURN)
const TURN = [0.03, 0.88];
const PUSH = [0.65, 0.95]; // starts while the camera is still turning, so the two are one move
const CLEAR = [128, 137]; // up to here I'm in front of part of the screen, and my outline is painted over the desktop
const LIVE = [138, 144]; // then the real desktop fades in over its picture
const LOAD = 0.3; // the desktop loads in a quiet moment. Someone who scrolls straight on gets it by here at the latest
const QUIET = 250; // milliseconds without moving
const SHARP = 1.6; // canvas pixels for each of the page's. The film has no more detail than this
const WHEEL = 160; // milliseconds after which a turn of the wheel is over
const SCREEN = 1.54; // width to height of the laptop's screen

const MAC = '/mac/index.html'; // our own, in mac/

const clamp = (v) => Math.min(1, Math.max(0, v));
const part = (p, [a, b]) => clamp((p - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/* The camera moves twice as far between some pictures as between the others. Those get twice the scrolling, so the
   turn runs evenly. STOPS says how far into the turn each picture comes, from 0 to 1. */
const STOPS = (() => {
  const middle = (c) => (c[0] + c[2] + c[4] + c[6]) / 4;
  const moved = CORNERS.map((c, n) => (n ? Math.abs(middle(c) - middle(CORNERS[n - 1])) : 0));
  const usual = moved.map((_, n) => moved.slice(Math.max(1, n - 4), n + 5).sort((a, b) => a - b).at(2));
  const stops = [0];
  for (let i = 1; i < WIDE.count; i += 1) {
    const n = i - FIRST;
    stops.push(stops[i - 1] + (n > 0 && moved[n] > 4 ? Math.min(2, Math.max(1, moved[n] / usual[n])) : 1));
  }
  return stops.map((v) => v / stops.at(-1));
})();
/** Which picture belongs to a point in the turn, with the part of the way to the next one */
function pictureAt(t) {
  let i = 1;
  while (i < STOPS.length - 1 && STOPS[i] < t) i += 1;
  return i - 1 + (t - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]);
}

export function initHero(reducedMotion) {
  const track = document.getElementById('top');
  const hero = track.querySelector('.hero');
  const canvas = document.getElementById('turn');
  const cover = document.createElement('canvas'); // never on the page: me, cut out of the film where I hide the screen
  const front = document.getElementById('front');
  const desktop = document.getElementById('desktop');
  const hold = document.getElementById('desktop-hold');
  const frame = desktop.querySelector('iframe');
  const header = document.getElementById('site-header');
  const ctx = canvas.getContext('2d', { alpha: false });
  const top = cover.getContext('2d');
  const still = reducedMotion || navigator.connection?.saveData === true;
  if (still) {
    // No camera move: the desktop is simply the next thing on the page
    track.classList.add('is-still');
    track.after(desktop);
    desktop.inert = false;
    desktop.classList.add('is-flat');
    frame.dataset.awake = 'yes';
    frame.loading = 'lazy';
    frame.src = MAC;
  }

  let vw = 0;
  let vh = 0;
  let sw = 0; // the desktop is as wide as the window, or wider on upright screens, where the sides are cut off
  let set = null;
  let film = null; // the pictures, each with the part of the laptop's screen that shows
  let painted = ''; // what's on the canvases, so nothing is drawn twice
  let rest = 0; // how far down the picture starts
  let length = 0; // how much scrolling the film takes
  let now = 0;
  let goal = 0;
  let running = 0;
  const follow = createFollow();
  let clearing = 1; // a sharp picture fading in over the small one, from 0 to 1
  let drawn_ = null; // the picture drawn last: { n, sharp }
  let desk = null; // the picture of the desktop
  let glow = 0; // the laptop's screen comes on, from 0 to 1, once the desktop has started up
  let typing = null; // where the page was when someone began to type on the desktop
  let last = 0;

  /* ---------- Pictures ---------- */

  // A small copy of the whole film first, so every scroll has the right picture. Then the sharp ones, nearest first.
  function load(next) {
    set = next;
    film?.end();
    const mine = film = createFilm(next.count, wake);
    const left = new Set(still ? [0] : Array.from({ length: next.count }, (_, i) => i));
    /** The closest one that's still missing, first the way someone scrolls down */
    const nearest = () => {
      const here = Math.round(pictureAt(part(goal, TURN)) / (next === TALL ? 2 : 1));
      let best;
      let least = Infinity;
      for (const i of left) { const far = i >= here ? i - here : (here - i) * 3; if (far < least) { least = far; best = i; } }
      left.delete(best);
      return best;
    };
    const get = async (src) => {
      const answer = await fetch(src);
      if (!answer.ok) throw new Error(src);
      return answer.blob();
    };
    const one = () => {
      const i = nearest();
      if (i === undefined || mine !== film) return;
      const name = `${String(i).padStart(3, '0')}.webp`;
      const at = next === TALL ? i * 2 : i;
      Promise.all([get(next.path + name), !still && at >= FIRST && at < CLEAR[1] ? get(next.cuts + name) : null]).then((blobs) => {
        if (mine !== film) return;
        mine.addSharp(i, blobs);
        one();
      }, one);
    };
    one();
    if (still) return;
    readSmall(next.small, (n, blobs) => { if (mine === film) mine.addSmall(n, blobs); }).catch(() => {}).then(() => {
      for (let k = 0; k < 5; k += 1) one();
      soonLoadDesktop();
    });
  }

  /* ---------- The desktop ---------- */

  // Starting it takes the browser a moment, and that would show as a hitch in the film. So it waits until nobody scrolls.
  let quiet = 0;
  function loadDesktop() { clearTimeout(quiet); if (!frame.src) frame.src = MAC; }
  function soonLoadDesktop() { if (!frame.src) { clearTimeout(quiet); quiet = setTimeout(() => { if (running) soonLoadDesktop(); else loadDesktop(); }, QUIET); } }

  // Its picture for the film, drawn again whenever it looks different, also in a quiet moment
  let redraw = 0;
  function photograph() {
    clearTimeout(redraw);
    redraw = setTimeout(async () => {
      if (running && desk) { photograph(); return; }
      const mine = redraw;
      try {
        const made = await frame.contentWindow.desktopPicture(sw, vh, Math.min(2, 1700 / sw));
        if (mine === redraw) { desk = made; painted = ''; wake(); }
      } catch { /* the laptop stays dark until the real one shows */ }
    }, desk ? 120 : 0);
  }

  /* ---------- Layout ---------- */

  function measure() {
    vw = hero.clientWidth;
    vh = hero.clientHeight;
    sw = Math.max(vw, Math.round(vh * SCREEN));
    if (!still) {
      desktop.style.width = `${sw}px`;
      desktop.style.left = `${(vw - sw) / 2}px`;
    }
    length = hold.offsetTop - vh;
    const dpr = Math.min(window.devicePixelRatio || 1, SHARP);
    for (const [c, pen] of [[canvas, ctx], [cover, top]]) {
      const [w, h] = [Math.round(vw * dpr), Math.round(vh * dpr)];
      // Setting the size wipes the picture, so only when it's new
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; painted = ''; }
      pen.setTransform(dpr, 0, 0, dpr, 0, 0);
      pen.imageSmoothingQuality = 'high';
    }
    const next = vw <= vh ? TALL : WIDE;
    if (next !== set) load(next);
    if (desk) photograph();
    // Room above the hair, more on bigger screens
    const hair = 64 + vh * (set === TALL ? 0.03 : 0.015) + 0.56 * Math.min(vw * 0.154, vh * 0.3);
    rest = Math.max(0, hair - HAIR * H * scale());
  }

  // On phones the picture leaves room for the words, fills the screen for the turn,
  // then steps back so the whole laptop fits
  function scale(p = 0) {
    if (set !== TALL) return Math.max(vw / W, vh / H);
    const tall = still ? 0.76 : mix(mix(0.76, 0.87, ease(part(p, [0.03, 0.2]))), 0.62, ease(part(p, [0.42, 0.74])));
    return Math.max((vh * tall) / H, vw / 780);
  }

  // Where the whole 1600 by 900 picture goes for a given progress
  function place(p) {
    const s = scale(p);
    const focus = set === TALL ? mix(0.49, 0.37, ease(part(p, [0.42, 0.74]))) : 0.5;
    let x = vw / 2 - focus * W * s;
    x = Math.min(-set.x * s, Math.max(vw - (set.x + set.w) * s, x));
    const foot = set === TALL ? vh - H * s : 0;
    const y = still ? rest : mix(rest, foot, ease(part(p, [0, 0.16])));
    return { s, x, y };
  }

  /* ---------- Never trap the scroll ---------- */

  // A frame keeps the wheel and touches to itself. Hand them to the page when they come from the empty desktop, the
  // menu bar or the dock. Over a window they stay in the window, also at its end, so nobody falls out of the Mac.
  let glide = 0; // the roll after a swipe
  window.addEventListener('touchstart', () => { cancelAnimationFrame(glide); follow.touch(); }, { passive: true });
  let turned = -Infinity; // the last turn of the wheel
  const turn = (e) => {
    turned = performance.now();
    if (!e.ctrlKey) follow.wheel(turned, sizeOf(e));
  };
  // The page stands still while someone is at the desktop (style.css). It still moves when it's told to, with by()
  const root = document.documentElement;
  const fills = () => part(goal, PUSH) === 1; // the desktop fills the window here, or will in a moment
  const isHome = () => root.classList.contains('at-desktop');
  const setHome = (on) => root.classList.toggle('at-desktop', on);
  const by = (dy) => { stopTyping(); window.scrollBy({ top: dy, behavior: 'instant' }); };
  const sizeOf = (e) => e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? vh : 1);
  /** The keys that move a page up, which a page that stands still no longer does by itself */
  const keyUp = (e) => {
    if (!isHome() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (frame.contentDocument?.querySelector('.win:not(.is-hidden)')) return; // no way out while a window is open
    const far = { ArrowUp: 40, PageUp: vh * 0.9, Home: length + vh, ' ': e.shiftKey ? vh * 0.9 : 0 }[e.key];
    if (!far || e.target.closest?.('input, textarea, button, a, select')) return;
    e.preventDefault();
    by(-far);
  };
  window.addEventListener('keydown', keyUp);
  frame.addEventListener('load', () => {
    const inside = frame.contentWindow;
    if (inside.desktopPicture) { inside.addEventListener('desktop-changed', photograph); photograph(); }
    const own = (el, dy) => {
      for (let e = el; e?.nodeType === 1; e = e.parentElement) {
        const room = e.scrollHeight - e.clientHeight;
        if (room > 1 && /auto|scroll/.test(inside.getComputedStyle(e).overflowY) && (dy > 0 ? e.scrollTop < room - 1 : e.scrollTop > 0)) return true;
      }
      return false;
    };
    // Focusing a field or showing the newest line would also drag this page along. Keep it in the frame.
    const { focus } = inside.HTMLElement.prototype;
    inside.HTMLElement.prototype.focus = function quiet(options) { focus.call(this, { ...options, preventScroll: true }); };
    inside.Element.prototype.scrollIntoView = function within() {
      for (let e = this.parentElement; e; e = e.parentElement) {
        if (e.scrollHeight - e.clientHeight < 2 || !/auto|scroll/.test(inside.getComputedStyle(e).overflowY)) continue;
        const [mine, box] = [this.getBoundingClientRect(), e.getBoundingClientRect()];
        if (mine.bottom > box.bottom) e.scrollTop += mine.bottom - box.bottom;
        else if (mine.top < box.top) e.scrollTop -= box.top - mine.top;
        return;
      }
    };
    // With a window open, Space and the arrows belong to the desktop
    inside.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || !/^( |Arrow(Up|Down)|Page(Up|Down)|Home|End)$/.test(e.key)) return;
      if (e.target.closest?.('input, textarea, button, a, select')) return;
      if (inside.document.querySelector('[role="dialog"]') && !own(e.target, /Up|Home/.test(e.key) ? -1 : 1)) e.preventDefault();
    });

    // Browsers move the page to show the field someone types in, phones most of all. The desktop stays put, and the
    // page goes back where it was once they're done.
    const field = (e) => e.target.matches?.('input:not([type="range"], [type="checkbox"], [type="radio"]), textarea');
    inside.addEventListener('focusin', (e) => { if (field(e) && !typing && now === 1) typing = { y: window.scrollY }; });
    inside.addEventListener('focusout', (e) => { if (field(e)) setTimeout(() => { if (!inside.document.activeElement?.matches('input, textarea')) stopTyping(); }); });

    const inWindow = (el) => Boolean(el.closest?.('.win, [role="dialog"], .scrolls'));
    // One push of the wheel belongs to whatever it began on, so one that began in a window never moves the page
    let pushed = 0;
    let owner = '';
    let isHeld = false; // the mouse button is down: a window is being moved
    for (const [name, on] of [['pointerdown', true], ['pointerup', false], ['pointercancel', false]]) inside.addEventListener(name, () => { isHeld = on; }, true);
    const push = (e, who) => {
      const time = e.view.performance.timeOrigin + e.timeStamp;
      if (time - pushed > 200) owner = who();
      pushed = time;
      return owner;
    };
    window.addEventListener('wheel', (e) => { if (push(e, () => 'page') === 'page' && isHome() && !e.ctrlKey) by(sizeOf(e)); }, { passive: true });
    inside.addEventListener('wheel', turn, { passive: true });
    inside.addEventListener('wheel', (e) => {
      // Sideways belongs to the row of pictures under the pointer
      if (e.defaultPrevented || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (isHeld) { e.preventDefault(); return; }
      const mine = own(e.target, e.deltaY);
      if (push(e, () => (mine || inWindow(e.target) ? 'window' : 'page')) === 'window') {
        if (!mine) e.preventDefault();
        return;
      }
      e.preventDefault();
      by(sizeOf(e));
    }, { passive: false });

    // Measured on the glass, because the frame itself moves and shrinks as the page scrolls
    const at = (e) => e.touches[0].screenY;
    let from = null;
    let speed = 0; // pixels in a millisecond
    let moved = 0;
    inside.addEventListener('touchstart', (e) => {
      cancelAnimationFrame(glide);
      follow.touch();
      const held = e.target.closest?.('[role="dialog"], [role="slider"], input, [data-icon-id], [data-launcher], nav');
      from = e.touches.length === 1 && !held ? at(e) : null;
      speed = 0;
      moved = e.timeStamp;
    }, { passive: true });
    inside.addEventListener('touchmove', (e) => {
      if (from === null) {
        // Swiping on from a window takes the page along, so typing is over
        if (typing && Math.abs(window.scrollY - typing.y) > 40) inside.document.activeElement?.blur();
        return;
      }
      const to = at(e);
      const dy = from - to;
      from = to;
      speed = mix(speed, dy / Math.max(4, e.timeStamp - moved), 0.5);
      moved = e.timeStamp;
      if (e.cancelable) e.preventDefault();
      by(dy);
    }, { passive: false });
    inside.addEventListener('touchend', (e) => {
      if (from === null) return;
      from = null;
      if (e.timeStamp - moved > 80) return; // held still first
      let before = performance.now();
      const roll = (time) => {
        const dt = Math.min(50, Math.max(0, time - before));
        before = time;
        speed *= Math.exp(-dt / 325);
        if (Math.abs(speed) < 0.03) return;
        if (dt) by(speed * dt);
        glide = requestAnimationFrame(roll);
      };
      glide = requestAnimationFrame(roll);
    });
  });

  /* ---------- Menu links: go to the desktop and open a window there ---------- */

  let ready = false; // the desktop says when it can take a request (mac/js/main.js)
  let wanted = null;
  let entering = false; // move the keyboard focus along once we're there
  function ask() {
    if (!ready || !wanted) return;
    frame.contentWindow.postMessage({ type: 'desktop-open', what: wanted }, window.location.origin);
    wanted = null;
  }
  window.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow || e.origin !== window.location.origin || e.data?.type !== 'desktop-ready') return;
    ready = true;
    ask();
  });
  function openWindow(what) {
    wanted = what;
    entering = !still;
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    if (still) frame.focus({ preventScroll: true });
    ask();
  }

  /* ---------- Into the screen ---------- */

  // Where the four screen corners should be. Starts at where they are in the picture and ends with
  // the screen square to the viewer and exactly the size of the desktop. Size grows by an even percentage
  // and the centre moves with the size, which is what a camera moving straight in looks like.
  function aim(from, t) {
    const xs = [from[0], from[2], from[4], from[6]];
    const ys = [from[1], from[3], from[5], from[7]];
    const mean = (v) => (v[0] + v[1] + v[2] + v[3]) / 4;
    const cx = mean(xs);
    const cy = mean(ys);
    const half = (from[5] + from[7] - from[1] - from[3]) / 4;
    const full = vh / 2;
    const size = half * (full / half) ** t;
    const along = (size - half) / (full - half);
    const square = ease(clamp(t * 1.15));
    const mx = mix(cx, vw / 2, along);
    const my = mix(cy, vh / 2, along);
    const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    return signs.flatMap(([sx, sy], n) => [
      mx + mix((xs[n] - cx) / half, (sx * sw) / vh, square) * size,
      my + mix((ys[n] - cy) / half, sy, square) * size,
    ]);
  }

  // The eight numbers that take four points to four others, perspective included
  function solve(from, to) {
    const m = [];
    for (let n = 0; n < 4; n += 1) {
      const [x, y, u, v] = [from[n * 2], from[n * 2 + 1], to[n * 2], to[n * 2 + 1]];
      m.push([x, y, 1, 0, 0, 0, -x * u, -y * u, u], [0, 0, 0, x, y, 1, -x * v, -y * v, v]);
    }
    for (let c = 0; c < 8; c += 1) {
      let best = c;
      for (let r = c + 1; r < 8; r += 1) if (Math.abs(m[r][c]) > Math.abs(m[best][c])) best = r;
      [m[c], m[best]] = [m[best], m[c]];
      for (let r = 0; r < 8; r += 1) {
        if (r === c) continue;
        const k = m[r][c] / m[c][c];
        for (let q = c; q < 9; q += 1) m[r][q] -= k * m[c][q];
      }
    }
    return m.map((row, n) => row[8] / row[n]);
  }
  function matrix(from, to) {
    const h = solve(from, to);
    return `matrix3d(${[h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, 1].map((n) => n.toFixed(9)).join(',')})`;
  }

  // The picture of the desktop, painted onto the laptop's screen in small tiles, because a canvas has no perspective
  function paintDesk(corners) {
    const [w, h, across, down] = [desk.width, desk.height, 8, 5];
    const k = solve([0, 0, 1, 0, 1, 1, 0, 1], corners);
    const at = (u, v) => { const d = k[6] * u + k[7] * v + 1; return [(k[0] * u + k[1] * v + k[2]) / d, (k[3] * u + k[4] * v + k[5]) / d]; };
    const [tw, th] = [w / across, h / down];
    ctx.save();
    ctx.beginPath();
    // The corners of the screen are a little round
    for (let n = 0; n < 4; n += 1) {
      const [u, v] = [[0, 0], [1, 0], [1, 1], [0, 1]][n];
      const [a, b] = [0.012 * (u ? -1 : 1), 0.018 * (v ? -1 : 1)];
      const [p, q] = n % 2 ? [at(u + a, v), at(u, v + b)] : [at(u, v + b), at(u + a, v)];
      ctx.lineTo(...p);
      ctx.quadraticCurveTo(...at(u, v), ...q);
    }
    ctx.clip();
    ctx.globalAlpha = glow;
    for (let c = 0; c < across; c += 1) {
      for (let d = 0; d < down; d += 1) {
        const [o, a, b] = [at(c / across, d / down), at((c + 1) / across, d / down), at(c / across, (d + 1) / down)];
        // A little over the ones beside it on every side, so no seam shows
        const [l, t] = [c ? 2 : 0, d ? 2 : 0];
        const [mw, mh] = [Math.min(tw + 2, w - c * tw) + l, Math.min(th + 2, h - d * th) + t];
        ctx.save();
        ctx.transform((a[0] - o[0]) / tw, (a[1] - o[1]) / tw, (b[0] - o[0]) / th, (b[1] - o[1]) / th, o[0], o[1]);
        ctx.drawImage(desk, c * tw - l, d * th - t, mw, mh, -l, -t, mw, mh);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  let settling = 0;
  const far = (on) => {
    try {
      const inside = frame.contentDocument;
      if (!inside?.documentElement.classList.toggle('is-far', on)) return;
      // Nobody can stop a video on a laptop across the room
      for (const video of inside.querySelectorAll('video, audio')) if (!video.paused && !video.muted) video.pause();
    } catch { /* still loading */ }
  };
  // Black while it starts up. Then its picture comes on, and the wallpaper carries on past its sides (upright screens)
  let settle = 0;
  let starting = 0;
  function lightUp() {
    if (desktop.classList.contains('is-on')) return;
    let isUp = false;
    try { isUp = Boolean(sessionStorage.getItem('booted')); } catch { /* stays black */ }
    if (isUp) { desktop.classList.add('is-on'); clearInterval(starting); wake(); } else starting ||= setInterval(lightUp, 300);
  }

  // Tiny on the laptop, then the size of the window, where it needs no matrix and can be used
  function placeDesktop(screen, live, arrived) {
    if (still) return;
    desktop.style.visibility = arrived || (screen && live) ? 'visible' : 'hidden';
    desktop.style.opacity = arrived ? '' : live.toFixed(3);
    if (arrived) desktop.style.transform = '';
    else if (screen) {
      const left = (vw - sw) / 2;
      desktop.style.transform = matrix([0, 0, sw, 0, sw, vh, 0, vh], screen.map((v, n) => (n % 2 ? v : v - left)));
    }
    canvas.style.visibility = arrived ? 'hidden' : '';
    // A turn of the wheel stays with whatever it began on. Taking that away halfway makes Safari drop the rest of it.
    const turning = performance.now() - turned < WHEEL;
    if (desktop.inert === arrived && turning) { clearTimeout(settle); settle = setTimeout(wake, WHEEL); }
    if (!arrived && !desktop.inert && turning) desktop.style.visibility = 'visible';
    if (desktop.inert === arrived && !turning) {
      desktop.inert = !arrived;
      if (!arrived && !(screen && live)) desktop.style.visibility = 'hidden';
      // Keys belong to the page again
      if (!arrived && document.activeElement === frame) frame.blur();
    }
    if (arrived && fills() && !desktop.inert) setHome(true);
    if (arrived && entering) { entering = false; frame.focus({ preventScroll: true }); }
    desktop.classList.toggle('is-moving', !arrived);
    // The desktop leaves out its blur while it's small and moving, and takes it back once it has settled
    if (!arrived) {
      clearTimeout(settling);
      settling = 0;
      far(true);
    } else settling ||= setTimeout(() => far(false), 200);
    // It starts up when the screen lights, not before
    if (now > LOAD || goal > LOAD) loadDesktop();
    if (arrived || screen) frame.dataset.awake = 'yes';
    if (arrived) frame.dataset.arrived = 'yes';
    lightUp();
    // The desktop has its own menu bar
    header.classList.toggle('is-away', part(now, PUSH) > 0.4 && !header.classList.contains('is-solid'));
  }

  /* ---------- Drawing ---------- */

  function draw() {
    const { s, x, y } = place(now);
    const exact = pictureAt(part(now, TURN)); // out of the 149
    const i = Math.round(exact / (set === TALL ? 2 : 1));
    const moving = now !== goal;
    const picture = film.get(i, moving);
    const img = picture?.img;
    // Once it stands still the sharp picture fades in over the small one. During a move nobody sees the change.
    if (picture) {
      if (!moving && picture.sharp && drawn_ && !drawn_.sharp && drawn_.n === picture.n && picture.under) clearing = 0;
      else if (moving || drawn_?.n !== picture.n || !picture.under) clearing = 1;
      drawn_ = { n: picture.n, sharp: picture.sharp };
    }
    const push = still ? 0 : part(now, PUSH);
    let screen = null; // where the laptop's screen is, once we move towards it
    let live = 0; // how much of the real desktop shows over its picture
    canvas.dataset.frame = String(i);
    if (picture) canvas.dataset.drawn = String(picture.n);
    if (img) {
      const drawn = picture.n;
      const paint = [drawn, s, x, y, vw, vh, Boolean(picture.cut), glow, Boolean(desk), picture.sharp, clearing, moving].join();
      const isNew = paint !== painted;
      painted = paint;
      if (isNew) {
        // Finer drawing takes several times as long, and nobody sees it in a move
        ctx.imageSmoothingQuality = moving ? 'low' : 'high';
        top.imageSmoothingQuality = ctx.imageSmoothingQuality;
        if (set === TALL || still) { ctx.fillStyle = '#070608'; ctx.fillRect(0, 0, vw, vh); } // the wide one covers everything
        // Stretch the top edge upwards to fill the room above the picture
        for (const [one, clear] of clearing < 1 ? [[picture.under, 1], [img, clearing]] : [[img, 1]]) {
          ctx.globalAlpha = clear;
          if (y > 0) ctx.drawImage(one, 0, 0, one.width, 2, x + set.x * s, 0, set.w * s, y + 1);
          ctx.drawImage(one, x + set.x * s, y, set.w * s, H * s);
        }
        ctx.globalAlpha = 1;
      }

      // The phone set has every second picture. Use the corners of the picture actually drawn.
      const shown = Math.min(WIDE.count - 1, drawn * (set === TALL ? 2 : 1));
      if (!still && shown >= FIRST) {
        const corners = CORNERS[shown - FIRST].map((v, n) => (n % 2 ? y : x) + v * s);
        screen = aim(corners, push ** 1.3);
        live = part(Math.min(shown, exact), LIVE);
        canvas.style.transform = push ? matrix(corners, screen) : '';
        if (isNew && desk && glow) {
          paintDesk(corners);
          const over = 1 - part(shown, CLEAR); // how much of my outline still lies over the desktop
          if (picture.cut && over) {
            const xs = corners.filter((v, n) => n % 2 === 0);
            const ys = corners.filter((v, n) => n % 2);
            const [l, t] = [Math.min(...xs) - 2, Math.min(...ys) - 2];
            const at = [x + set.x * s, y, set.w * s, H * s];
            const box = [l, t, Math.max(...xs) + 2 - l, Math.max(...ys) + 2 - t];
            top.clearRect(...box);
            top.save();
            top.beginPath();
            top.rect(...box);
            top.clip();
            top.drawImage(img, ...at);
            top.globalCompositeOperation = 'destination-out';
            top.drawImage(picture.cut, ...at);
            top.restore();
            ctx.globalAlpha = over;
            const dpr = cover.width / vw;
            ctx.drawImage(cover, ...box.map((v) => v * dpr), ...box);
            ctx.globalAlpha = 1;
          }
        }
      } else {
        canvas.style.transform = '';
      }
    }
    hero.style.backgroundImage = img ? 'none' : '';
    placeDesktop(screen, live, push === 1);
    const leaving = still ? 0 : part(now, [0, LEAVE]);
    hero.style.setProperty('--leave', leaving.toFixed(3));
    // The fade at the foot stays until the picture has moved down over it (phones)
    hero.style.setProperty('--foot', still ? 1 : (1 - part(now, [0.12, 0.17])).toFixed(3));
    // Faded words must not catch clicks or the Tab key
    hero.classList.toggle('is-past', leaving === 1);
    front.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
    // Once the turn starts the canvas carries on alone
    front.style.visibility = i === 0 ? 'visible' : 'hidden';
  }

  /* ---------- Loop: runs only while something moves ---------- */

  function step(time) {
    const dt = Math.min(50, Math.max(0, time - last) || 16); // a frame can carry an earlier time than the scroll before it
    last = time;
    follow.step(goal, dt);
    now = clamp(follow.now);
    if (clearing < 1) clearing = Math.min(1, clearing + dt / 180);
    const isComing = !still && glow < 1 && desktop.classList.contains('is-on');
    if (isComing) glow = Math.min(1, glow + dt / 400);
    draw();
    running = follow.now !== goal || clearing < 1 || (isComing && glow < 1) ? requestAnimationFrame(step) : 0;
  }
  function wake() {
    if (running) return;
    last = performance.now();
    running = requestAnimationFrame(step);
  }

  function stopTyping() {
    if (!typing) return;
    const { y } = typing;
    typing = null;
    if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' });
    onScroll();
  }

  function onScroll() {
    goal = typing ? 1 : still || length <= 0 ? 0 : clamp(window.scrollY / length);
    if (still) setHome(window.scrollY >= root.scrollHeight - window.innerHeight - 1);
    else if (!fills()) setHome(false);
    header.classList.toggle('is-solid', still && window.scrollY > track.offsetHeight - vh + 1); // with the film, only Safari's bounce gets there
    // Without the film the header would cover the top of the desktop, now the last thing on the page
    if (still) header.classList.toggle('is-away', window.scrollY > vh / 2);
    wake();
  }

  measure();
  onScroll();
  try { if (sessionStorage.getItem('booted')) glow = 1; } catch { /* comes on later */ }
  now = goal; // no film when the page opens further down
  follow.jump(goal);
  if (goal) loadDesktop();
  window.addEventListener('wheel', turn, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  new ResizeObserver(() => {
    measure();
    if (isHome() && !typing) window.scrollTo({ top: root.scrollHeight, behavior: 'instant' }); // a bigger window is no reason to leave
    onScroll();
    draw(); // at once, or the film blinks
  }).observe(hero);
  document.fonts?.ready.then(() => { measure(); draw(); });
  return openWindow;
}
