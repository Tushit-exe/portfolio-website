/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* A project's video and pictures: the row with a button at each end that has more, and the large view. */

import { calm, h, symbol } from '../kit.js';
import { getFile } from './data.js';
import { cx, shot } from './parts.js';
import s from '../../css/store.module.css';

export function mediaRow(project, media, signal) {
  const enlarge = (file) => showLarge(project, media, file, signal);
  const strip = h('div', { class: cx(s.media, project.shape === 'phone' && s.phones), role: 'group', 'aria-label': 'Pictures and video' }, media.map((one) => shot(project, one, enlarge)));

  // Moves on by as many whole pictures as fit
  const go = (way) => {
    const [first, second] = strip.children;
    if (!second) return;
    const step = second.offsetLeft - first.offsetLeft;
    const room = strip.clientWidth - 2 * parseFloat(getComputedStyle(strip).paddingLeft);
    const fits = Math.max(1, Math.floor((room + 14) / step));
    strip.scrollTo({ left: (Math.round(strip.scrollLeft / step) + way * fits) * step, behavior: calm() ? 'auto' : 'smooth' });
  };
  const pager = (name, sign, cls, way) => h('button', { type: 'button', class: cx(s.pager, cls), 'aria-label': name, disabled: true, on: { click: () => go(way) } }, symbol(sign));
  const back = pager('Previous pictures', 'chevron-left', s.pagerBack, -1);
  const on = pager('Next pictures', 'chevron-right', s.pagerOn, 1);

  const look = () => {
    back.disabled = strip.scrollLeft <= 8;
    on.disabled = strip.scrollLeft >= strip.scrollWidth - strip.clientWidth - 8;
  };
  strip.addEventListener('scroll', look, { passive: true });
  const size = new ResizeObserver(look);
  size.observe(strip);
  signal.addEventListener('abort', () => size.disconnect());
  return h('div', { class: s.mediaBox }, strip, back, on);
}

/** Plays with sound, because somebody asked for it. Stops when nobody can see it. */
function player({ id }, shows, signal) {
  const video = h('video', { src: getFile(id, 'video.mp4'), poster: getFile(id, 'video.webp'), 'aria-label': shows, controls: true, autoplay: true, preload: 'auto', playsinline: true },
    h('track', { kind: 'captions', src: getFile(id, 'video.vtt'), srclang: 'en', label: 'English' }));
  document.addEventListener('visibilitychange', () => { if (document.hidden) video.pause(); }, { signal });
  const seen = new IntersectionObserver(([{ isIntersecting }]) => { if (!isIntersecting) video.pause(); });
  seen.observe(video);
  signal.addEventListener('abort', () => { seen.disconnect(); video.pause(); });

  // Safari can start again from zero when a paused video plays again. Remember the place, and go back to it if that happens
  let place = 0;
  let playedAt = 0;
  const keep = () => {
    const now = video.currentTime;
    if (Date.now() - playedAt < 1500 && place > 2 && now < 1) video.currentTime = place;
    else place = now;
  };
  const events = { play: () => { playedAt = Date.now(); }, pause: () => { playedAt = 0; }, ended: () => { place = 0; }, playing: keep, seeking: keep, timeupdate: keep };
  for (const [name, run] of Object.entries(events)) video.addEventListener(name, run, { signal });
  return video;
}

/** One picture or the video, large. Arrows go to the next one. */
function showLarge(project, media, file, leaving) {
  let at = 0;
  let shown = null;
  let during = null; // aborted when another picture takes over
  const close = () => box.close();
  const button = (name, sign, run) => h('button', { type: 'button', 'aria-label': name, on: { click: run } }, symbol(sign));
  const back = button('Previous', 'chevron-left', () => step(-1));
  const on = button('Next', 'chevron-right', () => step(1));
  const buttons = [button('Close', 'xmark', close), back, on];
  const box = h('dialog', { class: s.large, tabindex: '-1', on: {
    click: (e) => { if (e.target === box) close(); },
    close: () => { during.abort(); box.remove(); },
    keydown: (e) => {
      if (e.key === 'Escape') e.stopPropagation();
      if (e.target instanceof HTMLVideoElement) return; // the arrows belong to the video while it has the focus
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    },
  } });

  function put(next) {
    during?.abort();
    during = new AbortController();
    at = next;
    const { file: name, shows } = media[at];
    box.setAttribute('aria-label', shows);
    back.disabled = at === 0;
    on.disabled = at === media.length - 1;
    const fresh = name === 'video.mp4' ? player(project, shows, during.signal) : h('img', { src: getFile(project.id, name), alt: shows });
    if (shown) shown.replaceWith(fresh); else box.append(fresh, ...buttons);
    shown = fresh;
    // A button that just went off, or a video that left, can't keep the keyboard
    if (box.open && !box.contains(document.activeElement)) box.focus();
  }
  function step(by) { if (media[at + by]) put(at + by); }

  put(media.findIndex((one) => one.file === file));
  document.querySelector(`.${s.store}`).append(box);
  leaving.addEventListener('abort', () => { if (box.open) close(); });
  box.showModal();
  box.focus(); // or the video takes the focus, with a ring around it
}
