/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* A picture of the desktop as it looks right now, for the page around it: the film shows it on the laptop while the
   real desktop is still hidden. Browsers can't photograph a page, so this draws the wallpaper, the widgets, the icons,
   the menu bar and the dock again on a canvas, each exactly where it is. Open windows are left out. */

import { disk } from './files.js';
import { dark, wallpaper } from './system.js';

const loaded = new Map(); // address: a promise of the picture
function picture(src) {
  if (!loaded.has(src)) {
    const img = new Image();
    img.src = src;
    loaded.set(src, img.decode().then(() => img, () => null));
  }
  return loaded.get(src);
}

/** Fills a box with a picture like `object-fit`, from the middle or from the top. */
function fit(ctx, img, x, y, w, h, { whole = false, top = false } = {}) {
  const [iw, ih] = [img.naturalWidth, img.naturalHeight];
  const s = Math[whole ? 'min' : 'max'](w / iw, h / ih);
  ctx.drawImage(img, x + (w - iw * s) / 2, top ? y : y + (h - ih * s) / 2, iw * s, ih * s);
}

const isClear = (colour) => /^(transparent|rgba\(.*, 0\))$/.test(colour);
const round = (ctx, r, radius) => { ctx.beginPath(); ctx.roundRect(r.x, r.y, r.width, r.height, Math.min(radius, r.width / 2, r.height / 2)); };

/** Every word where the browser put it, so lines break and letters sit as they do on the page. */
function words(ctx, node, style) {
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  ctx.fillStyle = style.color;
  const shadow = /^(rgba?\([^)]+\)) (\S+)px (\S+)px (\S+)px$/.exec(style.textShadow);
  if (shadow) [ctx.shadowColor, ctx.shadowOffsetY, ctx.shadowBlur] = [shadow[1], Number(shadow[3]) * ctx.getTransform().a, Number(shadow[4]) * ctx.getTransform().a];
  const range = document.createRange();
  for (const { index, 0: word } of node.textContent.matchAll(/\S+/g)) {
    range.setStart(node, index);
    range.setEnd(node, index + word.length);
    const r = range.getBoundingClientRect();
    if (!r.width) continue;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = ctx.measureText(word);
    ctx.fillText(word, r.x, r.y + (r.height - up - down) / 2 + up);
  }
  ctx.shadowColor = 'transparent';
}

/** What an element shows, then what's inside it. */
async function draw(ctx, el) {
  const style = getComputedStyle(el);
  if (el.hidden || style.display === 'none' || el.matches('.dock-name, .is-moving, .lasso')) return;
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const radius = parseFloat(style.borderTopLeftRadius) || 0;

  const sign = el.classList.contains('sym') && /url\("?([^")]+)"?\)/.exec(style.maskImage || style.webkitMaskImage)?.[1];
  if (sign) { // a one-colour picture that takes the text's colour
    const img = await picture(sign);
    if (!img) return;
    const s = ctx.getTransform().a;
    const layer = document.createElement('canvas');
    [layer.width, layer.height] = [Math.ceil(r.width * s), Math.ceil(r.height * s)];
    const pen = layer.getContext('2d');
    fit(pen, img, 0, 0, layer.width, layer.height, { whole: true });
    pen.globalCompositeOperation = 'source-in';
    pen.fillStyle = style.backgroundColor;
    pen.fillRect(0, 0, layer.width, layer.height);
    ctx.drawImage(layer, r.x, r.y, r.width, r.height);
    return;
  }

  ctx.save();
  if (el.classList.contains('w-dot')) { // the ring around the green light
    ctx.fillStyle = 'rgb(50 215 75 / .2)';
    ctx.beginPath();
    ctx.arc(r.x + r.width / 2, r.y + r.height / 2, r.width / 2 + 6, 0, 7);
    ctx.fill();
  }
  // The page leaves out the blur behind the widgets while they're small, and makes them darker instead (widgets.css)
  const fill = el.classList.contains('widget') ? getComputedStyle(document.documentElement).getPropertyValue('--far') : style.backgroundColor;
  if (!isClear(fill)) { ctx.fillStyle = fill; round(ctx, r, radius); ctx.fill(); }
  if (parseFloat(style.borderTopWidth)) { ctx.strokeStyle = style.borderTopColor; ctx.lineWidth = 1; round(ctx, { x: r.x + 0.5, y: r.y + 0.5, width: r.width - 1, height: r.height - 1 }, radius); ctx.stroke(); }
  if (style.overflow !== 'visible') { round(ctx, r, radius); ctx.clip(); }

  if (el.tagName === 'IMG') {
    const img = await picture(el.currentSrc || el.src);
    if (img) fit(ctx, img, r.x, r.y, r.width, r.height, { whole: style.objectFit === 'contain', top: style.objectPosition.endsWith(' 0%') });
  }
  for (const node of [...el.childNodes]) {
    if (node.nodeType === 3 && node.textContent.trim()) words(ctx, node, style);
    else if (node.nodeType === 1) await draw(ctx, node);
  }
  if (el.classList.contains('w-status')) { ctx.fillStyle = '#32d74b'; ctx.beginPath(); ctx.arc(r.x + 4.5, r.y + r.height / 2, 4.5, 0, 7); ctx.fill(); }
  if (el.classList.contains('is-open')) { ctx.fillStyle = 'rgb(255 255 255 / .75)'; ctx.beginPath(); ctx.arc(r.x + r.width / 2, r.bottom + 2.5, 2.5, 0, 7); ctx.fill(); }
  if (el.matches('.widget, .dock')) { // the thin light along the edge of the glass
    ctx.strokeStyle = 'rgb(255 255 255 / .28)';
    ctx.lineWidth = 0.75;
    round(ctx, { x: r.x + 0.4, y: r.y + 0.4, width: r.width - 0.8, height: r.height - 0.8 }, radius);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws the desktop on a canvas of w by h, `sharp` pixels for each of the page's. A wider one than this window shows
    more wallpaper at the sides, as on upright screens. */
async function paint(w, h, sharp) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.round(w * sharp), Math.round(h * sharp)];
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(sharp, sharp);
  const paper = document.querySelector('.paper .sheet:last-child img');
  const img = paper && await picture(paper.src);
  if (img) fit(ctx, img, 0, 0, w, h);
  await document.fonts.ready;
  ctx.translate((w - innerWidth) / 2, 0);
  for (const el of document.querySelectorAll('.widget, .desk-icon, .bar, .dock, .fold')) if (el.checkVisibility?.() ?? true) await draw(ctx, el);
  return canvas;
}

/** Lets the page around this desktop ask for the picture, and tells it when there's a new one to ask for. */
export function mount() {
  window.desktopPicture = paint;
  let timer = 0;
  const changed = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // Not while the dock is swollen under the pointer, or away because a window fills the screen
      if (document.querySelector('.dock:hover, .bar.is-away')) changed();
      else window.dispatchEvent(new Event('desktop-changed'));
    }, 300);
  };
  for (const cell of [wallpaper, dark, disk]) cell.follow(changed);
  // The clock, the number on GitHub, the battery, icons that were moved, and the wallpaper once it's there
  const watch = new MutationObserver((all) => { if (all.some(({ target }) => target.nodeType === 3 || !target.closest('.dock-item'))) changed(); });
  for (const part of ['.paper', '.desk', '.widgets', '.bar-status', '.dock']) {
    const el = document.querySelector(part);
    if (el) watch.observe(el, { childList: true, subtree: true, characterData: true, attributeFilter: part === '.desk' ? ['style'] : ['src', 'class', 'hidden'] });
  }
}
