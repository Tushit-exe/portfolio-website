/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Control Center: the glass panel that opens under its button in the menu bar. */

import '../css/control.css';
import { clamp, h, move, symbol } from './kit.js';
import { hideMenu } from './menu.js';
import { brightness, dark, look, power, searching } from './system.js';
import { open } from './windows.js';

/** The brightness slider. System Settings uses it too. */
export function brightnessSlider(signal) {
  const slider = h('input', { type: 'range', class: 'bright', min: '30', max: '100', step: '5', 'aria-label': 'Brightness',
    on: { input: () => brightness.set(slider.valueAsNumber / 100) } });
  brightness.follow((v) => {
    slider.value = Math.round(v * 100);
    slider.style.setProperty('--at', (slider.valueAsNumber - 30) / 70);
    slider.setAttribute('aria-valuetext', `${slider.value}%`);
  }, signal);
  return slider;
}

/** The whole page if it's ours to ask, or null when the browser can't fill the screen. */
function wholePage() {
  try {
    const page = window.top.document;
    return page.fullscreenEnabled ? page : null;
  } catch { return null; }
}

const tile = (tag, name, art, run) => {
  const state = h('small');
  const round = h('i', { class: 'tile-round' }, symbol(art));
  const el = h(tag, { class: 'tile', type: run && 'button', on: run && { click: run } }, round, h('span', {}, h('strong', { text: name }), state));
  const set = (on, words) => {
    el.classList.toggle('is-on', on);
    state.textContent = words;
  };
  return { el, set, round };
};

function wifi(signal) {
  const { el, set, round } = tile('div', 'Wi-Fi', 'wifi');
  const show = () => {
    set(navigator.onLine, navigator.onLine ? 'Connected' : 'Offline');
    round.replaceChildren(symbol(navigator.onLine ? 'wifi' : 'wifi-slash'));
  };
  for (const what of ['online', 'offline']) window.addEventListener(what, show, { signal });
  show();
  return el;
}

function darkMode(signal) {
  const { el, set, round } = tile('button', 'Dark Mode', 'moon-fill', () => look.set(dark.get() ? 'light' : 'dark'));
  dark.follow((on) => { round.replaceChildren(symbol(on ? 'moon-fill' : 'sun-max-fill')); set(on, on ? 'On' : 'Off'); el.setAttribute('aria-pressed', on); }, signal);
  return el;
}

function fullScreen(signal) {
  const page = wholePage();
  if (!page) return null;
  const { el, set } = tile('button', 'Full Screen', 'arrow-up-left-and-arrow-down-right', () => {
    const asked = page.fullscreenElement ? page.exitFullscreen() : page.documentElement.requestFullscreen();
    asked?.catch(() => {});
  });
  const show = () => { const on = Boolean(page.fullscreenElement); set(on, on ? 'On' : 'Off'); el.setAttribute('aria-pressed', on); };
  page.addEventListener('fullscreenchange', show, { signal });
  show();
  return el;
}

export const controlCentre = () => {
  let shown = null;

  const hide = () => {
    if (!shown) return;
    const { panel, stop } = shown;
    shown = null;
    stop.abort();
    if (panel.contains(document.activeElement)) button.focus({ preventScroll: true });
    panel.remove();
    button.setAttribute('aria-expanded', 'false');
  };

  const show = () => {
    hideMenu();
    const stop = new AbortController();
    const { signal } = stop;
    const paper = tile('button', 'Wallpaper', 'photo', () => { hide(); open('settings', 'wallpaper'); });
    paper.set(false, 'Change…');
    const panel = h('div', { class: 'control', role: 'dialog', 'aria-label': 'Control Center', tabindex: '-1' },
      h('div', { class: 'control-card' }, wifi(signal), darkMode(signal)),
      h('div', { class: 'control-pair' }, [fullScreen(signal), paper.el].map((el) => el && h('div', { class: 'control-card' }, el))),
      h('div', { class: 'control-card is-whole' }, h('strong', { text: 'Display' }), h('div', { class: 'control-bright' }, brightnessSlider(signal), symbol('sun-max'))));
    document.getElementById('mac').append(panel);

    const under = button.getBoundingClientRect();
    panel.style.left = `${clamp(under.right - panel.offsetWidth, 8, innerWidth - panel.offsetWidth - 8)}px`;
    shown = { panel, stop };
    move(panel, {}, { ms: 160, ease: 'cubic-bezier(.2, .9, .3, 1)' }, { size: 0.96, clear: 0 });
    button.setAttribute('aria-expanded', 'true');
    panel.focus({ preventScroll: true });

    const outside = (node) => !panel.contains(node) && !button.contains(node);
    window.addEventListener('pointerdown', (e) => { if (outside(e.target)) hide(); }, { capture: true, signal });
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); } }, { capture: true, signal });
    panel.addEventListener('focusout', (e) => { if (e.relatedTarget && outside(e.relatedTarget)) hide(); }, { signal });
    for (const what of ['blur', 'resize']) window.addEventListener(what, (e) => { if (e.target === window) hide(); }, { signal });
    searching.follow((on) => { if (on) hide(); }, signal);
    power.follow((state) => { if (state !== 'on') hide(); }, signal);
  };

  const button = h('button', { type: 'button', class: 'bar-title bar-control', 'aria-label': 'Control Center', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', on: { click: () => (shown ? hide() : show()), pointerenter: () => { if (!shown && document.querySelector('.bar-menus .is-open')) show(); } } }, symbol('switch-2'));
  return { button, isOpen: () => Boolean(shown), hide };
};
