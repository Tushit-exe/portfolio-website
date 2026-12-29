/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
// The pushup counter from Only Gains, running on recorded body tracking.
// src/vendor/repcount.js is the app's own file, unchanged.
import '../../../src/vendor/repcount.js';
const ARM = [11, 13, 15]; // shoulder, elbow, wrist on the left. The right is one higher
const LEG = [23, 25, 27];
const FEET_AND_HANDS = [15, 16, 27, 28];
const RED = '#ff4a3d';
const PALE = '#f1ece9';
const FROM = 45000; // the recording starts long before the first pushup
const REST = 1200; // the last moment stays for a second
const mix = (a, b, t) => a + (b - a) * t;
const middle = (a, b) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: (a.z + b.z) / 2,
});
/** Runs every recorded moment through the counter, in order and with its real time */
function count({ frames, joints, aspect }) {
  const { FB } = window;
  const counter = FB.repcount.createCounter();
  return frames
    .map(([ms, values]) => {
    const flat = Array.from({ length: 33 }, () => ({
      x: 0,
      y: 0,
      visibility: 0,
    }));
    const world = flat.map(() => ({ x: 0, y: 0, z: 0 }));
    joints.forEach((joint, k) => {
      const [x, y, v, X, Y, Z] = values.slice(k * 6, k * 6 + 6);
      flat[joint] = { x: x / 1000, y: y / 1000, visibility: v / 100 };
      world[joint] = { x: X / 1000, y: Y / 1000, z: Z / 1000 };
    });
    const counted = counter.push(flat, ms, { world, aspect });
    return { ...counted, ms, world, ground: 0 };
  })
    .filter((moment) => moment.ms >= FROM);
}
/** For drawing only: levels the camera's tilt and stands the body on the floor. Returns the way it points */
function straighten(moments) {
  const mean = (joints, key) => moments.reduce((sum, m) => sum + joints.reduce((s, j) => s + m.world[j][key], 0), 0) /
    moments.length /
    joints.length;
  const dx = mean([27, 28], 'x') - mean([11, 12], 'x');
  const dz = mean([27, 28], 'z') - mean([11, 12], 'z');
  const size = Math.hypot(dx, dz);
  const reach = ((mean([27, 28], 'x') - mean([15, 16], 'x')) * dx +
    (mean([27, 28], 'z') - mean([15, 16], 'z')) * dz) /
    size;
  const slope = (mean([27, 28], 'y') - mean([15, 16], 'y')) / reach;
  const floors = moments.map((m) => {
    m.world = m.world.map((p) => ({
      ...p,
      y: p.y - slope * ((p.x * dx + p.z * dz) / size),
    }));
    return Math.max(...FEET_AND_HANDS.map((j) => m.world[j].y));
  });
  moments.forEach((m, i) => {
    const near = floors.slice(Math.max(0, i - 2), i + 3);
    m.ground = near.reduce((sum, floor) => sum + floor, 0) / near.length;
  });
  return Math.atan2(dz, dx) - 0.2; // almost from the side, head on the left
}
/** Draws the recording on `canvas`. It stands still until play() */
export async function startPushups(canvas, onChange, signal) {
  const response = await fetch('/assets/pushups.json', { signal });
  if (!response.ok)
    throw new Error(`The recording answered ${response.status}`);
  const recording = await response.json();
  signal.throwIfAborted();
  const moments = count(recording);
  let yaw = straighten(moments);
  const begin = moments[0].ms;
  const length = moments[moments.length - 1].ms - begin;
  let time = 0;
  let isPlaying = false;
  let isVisible = true;
  let frame = 0;
  let last = 0;
  const poseAt = (ms) => {
    const after = moments.findIndex((m) => m.ms - begin > ms);
    const i = Math.max(0, (after < 0 ? moments.length : after) - 1);
    const a = moments[i];
    const b = moments[Math.min(i + 1, moments.length - 1)];
    const t = b.ms > a.ms
      ? Math.min(1, Math.max(0, (ms + begin - a.ms) / (b.ms - a.ms)))
      : 0;
    const ground = mix(a.ground, b.ground, t);
    const points = {};
    for (const j of recording.joints)
      points[j] = {
        x: mix(a.world[j].x, b.world[j].x, t),
        y: mix(a.world[j].y, b.world[j].y, t) - ground,
        z: mix(a.world[j].z, b.world[j].z, t),
      };
    return { now: a, p: points };
  };
  const draw = ({ now, p }) => {
    const context = canvas.getContext('2d');
    if (!context)
      return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { clientWidth: width, clientHeight: height } = canvas;
    const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
    if (canvas.width !== pixels[0] || canvas.height !== pixels[1])
      [canvas.width, canvas.height] = pixels;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.lineCap = context.lineJoin = 'round';
    const scale = Math.min(width / 2.1, height / 1.15);
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
    const put = ({ x, y, z }) => {
      const side = x * cos + z * sin;
      const away = z * cos - x * sin;
      const near = 4 / (4 + away);
      return [
        width / 2 + side * scale * near,
        height * 0.78 + (y + away * 0.2) * scale * near,
      ];
    };
    const path = (points, thickness, colour) => {
      context.beginPath();
      points.forEach((point, i) => i ? context.lineTo(...put(point)) : context.moveTo(...put(point)));
      context.lineWidth = thickness;
      context.strokeStyle = colour;
      context.stroke();
    };
    const dot = (point, radius, colour) => {
      context.beginPath();
      context.arc(...put(point), radius, 0, Math.PI * 2);
      context.fillStyle = colour;
      context.fill();
    };
    for (let i = -4; i <= 4; i++) {
      const g = i * 0.3;
      const line = 'rgb(241 236 233 / 0.13)';
      path([
        { x: g, y: 0, z: -1.2 },
        { x: g, y: 0, z: 1.2 },
      ], 1, line);
      path([
        { x: -1.2, y: 0, z: g },
        { x: 1.2, y: 0, z: g },
      ], 1, line);
    }
    const down = (point) => ({ ...point, y: 0 });
    const chest = middle(p[11], p[12]);
    const hips = middle(p[23], p[24]);
    const thick = scale * 0.05;
    const watched = now.side === 'R' ? 1 : 0; // the side the counter is watching
    const limb = (joints, side) => joints.map((j) => p[j + side]);
    path([down(chest), down(hips), down(middle(p[27], p[28]))], thick * 2.4, 'rgb(0 0 0 / 0.5)');
    for (const far of [ARM, LEG])
      path(limb(far, 1 - watched), thick, '#7d7476');
    path([p[11], p[12], p[24], p[23], p[11]], thick, PALE);
    const head = {
      x: mix(hips.x, chest.x, 1.5),
      y: mix(hips.y, chest.y, 1.5),
      z: mix(hips.z, chest.z, 1.5),
    };
    dot(head, scale * 0.1, PALE);
    path(limb(LEG, watched), thick, PALE);
    path(limb(ARM, watched), thick, RED);
    for (const joint of limb(ARM, watched)) {
      dot(joint, thick * 0.85, '#0b0a0c');
      context.lineWidth = 3;
      context.strokeStyle = RED;
      context.stroke();
    }
  };
  const render = () => {
    if (!canvas.clientWidth)
      return;
    const pose = poseAt(time);
    draw(pose);
    const { count: reps, phase, angle } = pose.now;
    onChange({
      time: Math.min(time, length),
      length,
      reps,
      angle,
      isPlaying,
      words: phase === 'up'
        ? 'Arms straight'
        : phase === 'down'
          ? 'Arms bent'
          : 'Getting into position',
    });
  };
  const tick = (now) => {
    frame = 0;
    if (!isPlaying || !isVisible || signal.aborted)
      return;
    time += Math.min(100, now - last);
    last = now;
    if (time > length + REST) {
      isPlaying = false;
      time = length;
    }
    if (time <= length)
      render();
    run();
  };
  const run = () => {
    if (!frame && isPlaying && isVisible)
      frame = requestAnimationFrame(tick);
  };
  const sizes = new ResizeObserver(render);
  sizes.observe(canvas);
  const seen = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting;
    last = performance.now();
    run();
  });
  seen.observe(canvas);
  signal.addEventListener('abort', () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    seen.disconnect();
  });
  render();
  return {
    play(on) {
      isPlaying = on;
      if (on && time >= length)
        time = 0;
      last = performance.now();
      render();
      run();
    },
    goTo(ms) {
      isPlaying = false;
      time = ms;
      render();
    },
    turn(by) {
      yaw += by;
      render();
    },
  };
}
