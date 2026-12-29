/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* How the film follows the scroll. The page itself scrolls as in any browser. Only the film runs after it, like
   something with a little weight: it picks up speed and slows down, and never jerks.

   A trackpad or a finger already moves smoothly, so the film stays close behind. A mouse wheel moves the page in
   jumps, and a cheap one in jumps of all sizes, so there the film takes a little longer to turn them into one move. */

const CLOSE = 24; // how tightly it follows a trackpad or a finger. Higher is tighter
const LOOSE = 11; // and a mouse wheel
const END = 0.0002; // close enough to be there

export function createFollow() {
  let now = 0;
  let speed = 0;
  let jumpy = 0; // how much the last turns of the wheel were like a mouse's, from 0 to 1
  let last = 0;

  return {
    get now() { return now; },
    get speed() { return speed; },
    /** Every turn of the wheel. A trackpad sends them close together, a mouse with a gap after each click. */
    wheel(time, size) {
      const gap = time - last;
      last = time;
      if (gap > 400 || gap <= 0) { if (Math.abs(size) >= 40) jumpy = Math.max(jumpy, 0.7); return; } // the first says little, unless it's big
      if (gap > 24 || Math.abs(size) >= 90) jumpy += (1 - jumpy) * 0.35;
      else jumpy -= jumpy * 0.12;
    },
    touch() { jumpy = 0; },
    jump(to) { now = to; speed = 0; },
    /** Moves on by `ms` towards `goal`. Exact at any frame rate. Returns whether it's still moving. */
    step(goal, ms) {
      const t = ms / 1000;
      const w = CLOSE + (LOOSE - CLOSE) * jumpy;
      const off = now - goal;
      const push = (speed + w * off) * t;
      const fade = Math.exp(-w * t);
      now = goal + (off + push) * fade;
      speed = (speed - w * push) * fade;
      if (Math.abs(now - goal) < END && Math.abs(speed) < 0.004) { now = goal; speed = 0; }
      return now !== goal;
    },
  };
}
