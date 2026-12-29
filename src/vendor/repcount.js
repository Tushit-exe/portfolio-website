/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Camera pushup counter and form check: pure logic. Takes MediaPipe Pose landmarks and counts full reps.
   Angles come from the 3D "world" landmarks when there are any, so a phone that isn't exactly side-on still works. Without them it
   uses the picture's x/y, corrected for the picture's shape (x and y both run 0..1, which bends every angle on a non-square video).
   A rep = arms straight ("up") -> bent ("down") -> straight again, in a plank, with the hands under the shoulders.
   The limits were set on recordings of real pushups (test/fixtures/pose-*.json). */
(function () {
  'use strict';
  const g = typeof window !== 'undefined' ? window : globalThis;
  const FB = (g.FB = g.FB || {});
  const R = (FB.repcount = {});

  // MediaPipe Pose landmark indices
  R.LM = {
    L: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
    R: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
  };

  const sub = (a, b) => [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
  const len = (v) => Math.hypot(...v);
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const DEG = 180 / Math.PI;

  // Angle at b (degrees) between b->a and b->c.
  R.angle = (a, b, c) => {
    const u = sub(a, b), v = sub(c, b), n = len(u) * len(v);
    return n ? Math.acos(Math.max(-1, Math.min(1, dot(u, v) / n))) * DEG : null;
  };

  const V = (p) => (p && typeof p.visibility === 'number' ? p.visibility : 1); // some builds omit visibility
  const inside = (p) => p.x > 0 && p.x < 1 && p.y > 0 && p.y < 1; // the model also guesses joints outside the picture
  R.armVis = (lm, side) => { const s = R.LM[side]; return (V(lm[s.shoulder]) + V(lm[s.elbow]) + V(lm[s.wrist])) / 3; };

  /* One frame. view: { world: 3D landmarks, aspect: video width / height, side: 'L' | 'R' (default: the arm seen best) }
     elbow: degrees. tilt: shoulder to hip against the floor, 0 = flat. reach: how far the wrist is below the shoulder, as a share of
     the arm (about 1 with the hands under you, under 0.45 lying down with the arms spread).
     body: hip angle between shoulder and ankle, 180 = straight (knee pushups: to the knee); null when it can't be seen.
     hips: 'low' or 'high', the side of the straight line the hips are on. */
  R.frame = (lm, view = {}) => {
    if (!lm || lm.length < 25) return { ok: false, reason: 'nobody' };
    const side = view.side || (R.armVis(lm, 'L') >= R.armVis(lm, 'R') ? 'L' : 'R'), s = R.LM[side];
    if (R.armVis(lm, side) < 0.5) return { ok: false, reason: 'arm', side };
    const w = view.world && view.world.length >= 25 ? view.world : null, ax = view.aspect || 1;
    const P = (i) => (w ? w[i] : lm[i] && { x: lm[i].x * ax, y: lm[i].y });
    const sh = P(s.shoulder), el = P(s.elbow), wr = P(s.wrist), hip = P(s.hip), arm = len(sub(sh, el)) + len(sub(el, wr));
    const elbow = R.angle(sh, el, wr);
    const seen = (i) => !!lm[i] && V(lm[i]) >= 0.5 && inside(lm[i]);
    const torso = sub(hip, sh);
    const f = { ok: elbow != null, side, elbow, reach: arm ? (wr.y - sh.y) / arm : 0, tilt: V(lm[s.hip]) >= 0.5 ? Math.atan2(Math.abs(torso[1]), Math.hypot(torso[0], torso[2])) * DEG : null, body: null, hips: null };
    if (seen(s.hip) && seen(s.knee) && seen(s.ankle)) {
      const kneeling = R.angle(hip, P(s.knee), P(s.ankle)) < 135, end = P(kneeling ? s.knee : s.ankle);
      f.body = R.angle(sh, hip, end);
      const line = sub(end, sh), k = dot(torso, line) / (dot(line, line) || 1);
      f.hips = hip.y > sh.y + k * line[1] ? 'low' : 'high';
    }
    return f;
  };

  R.HINTS = {
    nobody: 'Get your whole body in the picture: phone on the floor, side-on, 2 m away.',
    arm: 'Turn side-on so the camera sees your shoulder, elbow and wrist.',
    upright: 'Get into a plank. Reps only count when your body is horizontal.',
    start: 'Straighten your arms to start.',
    dark: 'The picture is black. Turn on a light, check nothing covers the lens, or switch camera.',
  };
  // What the form check can say. `say` shows during the set, `sum` in the line under the video.
  R.FORM = {
    good: { say: 'Good rep', sum: 'clean' },
    low: { say: 'Hips up', sum: 'hips sagging' },
    high: { say: 'Hips down', sum: 'hips too high' },
    fast: { say: 'Slow down', sum: 'too fast' },
    shallow: { say: 'Go lower', sum: 'not low enough' },
    short: { say: 'Arms straight at the top', sum: 'arms not straight' },
  };

  /* push(landmarks, ms, view) -> { count, phase, angle, side, hint, event }
     event 'rep': counted, `form` lists what to fix (empty = clean). event 'miss': not counted, `form` says why. */
  R.createCounter = (opts = {}) => {
    const o = { downDeg: 115, upDeg: 140, halfDeg: 127, maxTilt: 45, minReach: 0.65, bodyDeg: 155, minMs: 350, fastMs: 700, smoothMs: 80, lostMs: 800, sideMs: 500, bodyMs: 300, ...opts };
    let reps, misses, phase, smooth, last, lastRep, badSince, side, sideSince, low, startAt, body, rose;
    const newRep = () => { low = Infinity; startAt = null; body = { low: 0, high: 0 }; };
    const reset = () => { reps = []; misses = []; phase = null; smooth = null; last = null; lastRep = -Infinity; badSince = null; side = null; sideSince = null; newRep(); rose = false; };
    reset();
    const out = (x) => ({ count: reps.length, phase, angle: smooth, side, event: null, form: [], hint: '', ...x });
    const miss = (why) => { misses.push(why); return { event: 'miss', form: [why] }; };
    // keep to one arm; change only when the other has been seen clearly better for a while
    const pickSide = (lm, t) => {
      const l = R.armVis(lm, 'L'), r = R.armVis(lm, 'R');
      if (!side) { side = l >= r ? 'L' : 'R'; return; }
      if ((side === 'L' ? r - l : l - r) < 0.2) { sideSince = null; return; }
      if (sideSince == null) sideSince = t;
      if (t - sideSince >= o.sideMs) { side = side === 'L' ? 'R' : 'L'; sideSince = null; smooth = null; }
    };
    return {
      push(lm, t, view = {}) {
        if (lm && lm.length >= 25) pickSide(lm, t);
        const f = R.frame(lm, { ...view, side }), dt = last == null ? 0 : Math.max(0, t - last);
        last = t;
        const bad = !f.ok ? f.reason || 'arm' : f.tilt != null && f.tilt > o.maxTilt ? 'upright' : null;
        if (bad) { // a bad frame or two mid-rep is normal: only a longer gap drops the rep
          if (badSince == null) badSince = t;
          if (phase && t - badSince < o.lostMs) return out();
          phase = null; smooth = null; newRep();
          return out({ hint: R.HINTS[bad] });
        }
        badSince = null;
        smooth = smooth == null ? f.elbow : smooth + (1 - Math.exp(-dt / o.smoothMs)) * (f.elbow - smooth);
        const up = smooth > o.upDeg && f.reach > o.minReach;
        if (phase === null) { if (up) { phase = 'up'; newRep(); } return out({ hint: phase ? '' : R.HINTS.start }); }

        if (startAt == null && smooth < o.upDeg) startAt = t;
        low = Math.min(low, smooth);
        if (startAt != null && f.body != null && f.body < o.bodyDeg) body[f.hips] += Math.min(dt, 200);

        if (phase === 'up') {
          if (smooth < o.downDeg) { phase = 'down'; rose = false; }
          else if (up && startAt != null) { const half = low < o.halfDeg; newRep(); if (half) return out(miss('shallow')); }
          return out();
        }
        // on the way up: straight arms finish the rep; bending again first means the arms never got straight
        if (up) {
          phase = 'up';
          const ms = startAt == null ? Infinity : t - startAt, b = body;
          newRep(); rose = false;
          if (t - lastRep < o.minMs) return out();
          lastRep = t;
          const form = [];
          if (Math.max(b.low, b.high) >= Math.max(o.bodyMs, 0.35 * Math.min(ms, 4000))) form.push(b.low >= b.high ? 'low' : 'high');
          if (ms < o.fastMs) form.push('fast');
          reps.push(form);
          return out({ event: 'rep', form });
        }
        if (smooth > o.upDeg) rose = null; // straight, but not under you: lying down with the arms spread, so nothing to correct
        else if (rose === false && smooth > o.halfDeg && f.reach > o.minReach) rose = true;
        else if (smooth < o.downDeg) { const short = rose; rose = false; if (short) return out(miss('short')); }
        return out();
      },
      get count() { return reps.length; },
      // { reps, clean, notes: [[key, how many], ...] most common first }
      summary() {
        const n = {};
        for (const k of [...reps.flat(), ...misses]) n[k] = (n[k] || 0) + 1;
        return { reps: reps.length, clean: reps.filter((r) => !r.length).length, notes: Object.entries(n).sort((a, b) => b[1] - a[1]) };
      },
      reset,
    };
  };

  // "8 of 10 clean · 2 hips sagging · 1 not low enough"
  R.summaryText = (s) => [s.reps ? `${s.clean} of ${s.reps} clean` : '', ...s.notes.map(([k, n]) => `${n} ${R.FORM[k].sum}`)].filter(Boolean).join(' · ');

  // ----- saved with a camera set: { clean: 7, notes: { low: 2, shallow: 1 } }. The set's own `reps` is how many were counted. -----
  R.formOf = (s) => ({ clean: s.clean, notes: Object.fromEntries(s.notes) });
  // from a backup file it can be anything: known notes and sensible numbers only, or null
  R.cleanForm = (form, reps) => {
    if (!form || typeof form !== 'object' || Array.isArray(form)) return null;
    const count = (v) => Number.isInteger(v) && v >= 0 && v <= 2000;
    if (!count(form.clean) || form.clean > reps) return null;
    const src = form.notes && typeof form.notes === 'object' ? form.notes : {}, notes = {};
    for (const k of Object.keys(R.FORM)) if (k !== 'good' && Object.hasOwn(src, k) && count(src[k]) && src[k]) notes[k] = src[k];
    return { clean: form.clean, notes };
  };
  const sorted = (notes) => Object.entries(notes).sort((a, b) => b[1] - a[1]);
  R.formText = (e) => { const f = R.cleanForm(e.form, e.reps); return f ? R.summaryText({ reps: e.reps, clean: f.clean, notes: sorted(f.notes) }) : ''; };
  // every camera set from one day to another, added up; null when there are none
  R.formBetween = (pushups, from, to) => {
    const out = { sets: 0, reps: 0, clean: 0, notes: {} };
    for (const e of pushups || []) {
      const f = e.date >= from && e.date <= to ? R.cleanForm(e.form, e.reps) : null; if (!f) continue;
      out.sets++; out.reps += e.reps; out.clean += f.clean;
      for (const [k, n] of Object.entries(f.notes)) out.notes[k] = (out.notes[k] || 0) + n;
    }
    return out.sets ? { ...out, pct: Math.round((out.clean / out.reps) * 100), notes: sorted(out.notes) } : null;
  };
  R.TREND_REPS = 20; // fewer camera reps than this in a week say nothing about a change
  // one plain sentence for the weekly review
  R.formLine = (now, prev) => {
    if (!now) return '';
    const top = now.notes[0], enough = prev && now.reps >= R.TREND_REPS && prev.reps >= R.TREND_REPS, d = enough ? now.pct - prev.pct : 0;
    return `${now.clean} of ${now.reps} camera reps clean (${now.pct}%)${top ? `, most often ${R.FORM[top[0]].sum}` : ''}. ${!enough ? 'Not enough data yet to compare weeks.' : d ? `${Math.abs(d)} points ${d > 0 ? 'better' : 'lower'} than the week before.` : 'Same as the week before.'}`;
  };

  // rgba bytes of a small copy of the picture: true when there is nothing to see in it
  R.isBlack = (px) => { let s = 0; for (let i = 0; i < px.length; i += 4) s += 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]; return px.length > 0 && s / (px.length / 4) < 12; };

  // Lines to draw for the side in use: [[from, to], ...] landmark indices.
  R.bones = (side) => { const s = R.LM[side || 'L']; return [[s.shoulder, s.elbow], [s.elbow, s.wrist], [s.shoulder, s.hip], [s.hip, s.knee], [s.knee, s.ankle]]; };

  R.MP_VERSION = '1.4.0';
  R.MP_BUNDLE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${R.MP_VERSION}/vision_bundle.mjs`;
  R.MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${R.MP_VERSION}/wasm`;
  R.MP_CACHE = `og-pose-${R.MP_VERSION}`; // sw.js keeps the files above and the model in it, so the camera works offline (same names there)
  R.MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

  if (typeof module !== 'undefined' && module.exports) module.exports = R;
})();
