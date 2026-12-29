/* Replays recorded 3D body tracking through the pushup counter from Only Gains.
   vendor/repcount.js is the app's own file, unchanged. */
import './vendor/repcount.js';

const { repcount } = window.FB;
const L = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 };
const LIVE = '#FF3347';
const CREAM = '#F1ECE9';
const $ = (id) => document.getElementById(id);
const mix = (a, b, t) => a + (b - a) * t;

export async function initPushup(reducedMotion) {
  const data = await (await fetch('/assets/pushups.json')).json();
  const canvas = $('pushup-canvas');
  const chart = $('pushup-chart');
  const slider = $('pushup-time');
  const button = $('pushup-play');

  // Every recorded frame goes through the counter, in order, with its real timestamp
  const counter = repcount.createCounter();
  const all = data.frames.map(([ms, values]) => {
    const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
    const world = lm.map(() => ({ x: 0, y: 0, z: 0 }));
    data.joints.forEach((joint, k) => {
      const [x, y, v, X, Y, Z] = values.slice(k * 6, k * 6 + 6);
      lm[joint] = { x: x / 1000, y: y / 1000, visibility: v / 100 };
      world[joint] = { x: X / 1000, y: Y / 1000, z: Z / 1000 };
    });
    const { count, phase, angle, side, event } = counter.push(lm, ms, { world, aspect: data.aspect });
    return { ms, world, count, phase, angle, side, event };
  });
  // Show the part with pushups in it. The lead-in still went through the counter above.
  const frames = all.filter((f) => f.ms >= 45000);
  const start = frames[0].ms;
  const length = frames.at(-1).ms - start;

  // For drawing only: find which way the body points, and level out the tilt of the camera that filmed it
  const total = (joints, key) => frames.reduce((sum, f) => sum + joints.reduce((s, j) => s + f.world[j][key], 0), 0) / frames.length / joints.length;
  const dx = total([27, 28], 'x') - total([11, 12], 'x');
  const dz = total([27, 28], 'z') - total([11, 12], 'z');
  const size = Math.hypot(dx, dz);
  const along = (p) => (p.x * dx + p.z * dz) / size;
  const spread = (total([27, 28], 'x') - total([15, 16], 'x')) * dx / size + (total([27, 28], 'z') - total([15, 16], 'z')) * dz / size;
  const slope = (total([27, 28], 'y') - total([15, 16], 'y')) / spread;
  for (const f of frames) f.world = f.world.map((p) => ({ x: p.x, y: p.y - slope * along(p), z: p.z }));

  // Tracking is centred on the hips. Stand the body on the floor instead: lowest hand or foot = 0.
  for (const f of frames) f.floor = Math.max(...[15, 16, 27, 28].map((j) => f.world[j].y));
  frames.forEach((f, i) => {
    const near = frames.slice(Math.max(0, i - 2), i + 3);
    f.ground = near.reduce((sum, n) => sum + n.floor, 0) / near.length;
  });

  let yaw = Math.atan2(dz, dx) - 0.2; // almost side-on, head to the left
  let time = 0;
  let playing = !reducedMotion;
  let visible = false;
  let last = 0;

  function fit(el) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(el.clientWidth * dpr);
    const h = Math.round(el.clientHeight * dpr);
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    const ctx = el.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
    return [ctx, el.clientWidth, el.clientHeight];
  }

  function poseAt(ms) {
    let i = frames.findIndex((f) => f.ms - start > ms) - 1;
    if (i < 0) i = frames.length - 1;
    const a = frames[i];
    const b = frames[Math.min(i + 1, frames.length - 1)];
    const t = b.ms > a.ms ? Math.min(1, (ms + start - a.ms) / (b.ms - a.ms)) : 0;
    const ground = mix(a.ground, b.ground, t);
    const point = (j) => ({
      x: mix(a.world[j].x, b.world[j].x, t),
      y: mix(a.world[j].y, b.world[j].y, t) - ground,
      z: mix(a.world[j].z, b.world[j].z, t),
    });
    return { frame: a, point };
  }

  function drawBody({ frame, point }) {
    const [ctx, w, h] = fit(canvas);
    const scale = Math.min(w / 2.1, h / 1.15);
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const project = ({ x, y, z }) => {
      const rx = x * cos + z * sin;
      const rz = z * cos - x * sin;
      const depth = 4 / (4 + rz);
      return [w / 2 + rx * scale * depth, h * 0.76 + (y + rz * 0.2) * scale * depth];
    };
    const path = (points, width, colour) => {
      ctx.beginPath();
      points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...project(p)));
      ctx.lineWidth = width;
      ctx.strokeStyle = colour;
      ctx.stroke();
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = -4; i <= 4; i++) {
      const g = i * 0.3;
      path([{ x: g, y: 0, z: -1.2 }, { x: g, y: 0, z: 1.2 }], 1, 'rgba(241,236,233,.13)');
      path([{ x: -1.2, y: 0, z: g }, { x: 1.2, y: 0, z: g }], 1, 'rgba(241,236,233,.13)');
    }

    const p = Object.fromEntries(data.joints.map((j) => [j, point(j)]));
    const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
    const flat = (q) => ({ ...q, y: 0 });
    const chest = mid(p[11], p[12]);
    const hips = mid(p[23], p[24]);
    const thick = scale * 0.05;

    path([flat(chest), flat(hips), flat(mid(p[27], p[28]))], thick * 2.4, 'rgba(0,0,0,.5)');

    const tracked = frame.side === 'R' ? 1 : 0;
    const limbs = (o) => [[L.shoulder, L.elbow, L.wrist], [L.hip, L.knee, L.ankle]].map((l) => l.map((j) => p[j + o]));
    for (const limb of limbs(1 - tracked)) path(limb, thick, '#7D7476');
    path([p[11], p[12], p[24], p[23], p[11]], thick, CREAM);
    const reach = 1.5;
    const head = project({ x: mix(hips.x, chest.x, reach), y: mix(hips.y, chest.y, reach), z: mix(hips.z, chest.z, reach) });
    ctx.beginPath();
    ctx.arc(...head, scale * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = CREAM;
    ctx.fill();
    const [arm, leg] = limbs(tracked);
    path(leg, thick, CREAM);
    path(arm, thick, LIVE);
    for (const q of arm) {
      ctx.beginPath();
      ctx.arc(...project(q), thick * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = '#070608';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = LIVE;
      ctx.stroke();
    }
  }

  function drawChart(ms) {
    const [ctx, w, h] = fit(chart);
    const x = (t) => (t / length) * w;
    const y = (deg) => h - 6 - ((deg - 40) / 140) * (h - 12);
    ctx.fillStyle = 'rgba(241,236,233,.09)';
    ctx.fillRect(0, y(140), w, y(115) - y(140));
    const line = (until, colour) => {
      ctx.beginPath();
      let on = false;
      for (const f of frames) {
        if (f.ms - start > until) break;
        if (f.angle == null) { on = false; continue; }
        ctx[on ? 'lineTo' : 'moveTo'](x(f.ms - start), y(f.angle));
        on = true;
      }
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = colour;
      ctx.stroke();
    };
    line(length, 'rgba(241,236,233,.3)');
    line(ms, LIVE);
    for (const f of frames) {
      if (f.event !== 'rep') continue;
      ctx.beginPath();
      ctx.arc(x(f.ms - start), y(f.angle), 5, 0, Math.PI * 2);
      ctx.fillStyle = f.ms - start <= ms ? LIVE : '#7D7476';
      ctx.fill();
    }
    ctx.fillStyle = CREAM;
    ctx.fillRect(Math.min(w - 1, x(ms)), 0, 1, h);
  }

  function render() {
    const pose = poseAt(time);
    const { count, phase, angle } = pose.frame;
    drawBody(pose);
    drawChart(time);
    $('pushup-count').textContent = count;
    $('pushup-angle').textContent = angle == null ? '--' : `${Math.round(angle)}°`;
    $('pushup-phase').textContent = { up: 'Arms straight', down: 'Arms bent' }[phase] || 'Getting into position';
    slider.value = Math.round((time / length) * 1000);
    slider.setAttribute('aria-valuetext', `${(time / 1000).toFixed(0)} seconds, ${count} pushups`);
  }

  function tick(now) {
    if (!playing || !visible) return;
    time += Math.min(100, now - last);
    last = now;
    if (time > length + 1200) time = 0;
    if (time > length) { requestAnimationFrame(tick); return; } // hold the last frame for a moment
    render();
    requestAnimationFrame(tick);
  }
  const run = () => { last = performance.now(); requestAnimationFrame(tick); };
  const setPlaying = (on) => {
    const was = playing;
    playing = on;
    button.textContent = on ? 'Pause' : 'Play';
    if (on && time >= length) time = 0;
    if (on && !was) run();
  };

  button.addEventListener('click', () => setPlaying(!playing));
  slider.addEventListener('input', () => {
    setPlaying(false);
    time = (slider.value / 1000) * length;
    render();
  });

  canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
  canvas.addEventListener('pointermove', (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return;
    yaw -= e.movementX * 0.01;
    render();
  });
  canvas.addEventListener('keydown', (e) => {
    const turn = { ArrowLeft: 0.15, ArrowRight: -0.15 }[e.key];
    if (!turn) return;
    e.preventDefault();
    yaw += turn;
    render();
  });

  if (reducedMotion) time = length;
  setPlaying(playing);
  new ResizeObserver(render).observe(canvas);
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was && playing) run();
  }).observe(canvas);
}
