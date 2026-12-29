/* The desktop the site opens on: menu bar, icons, dock and the terminal window, built around the
   headline card that is already in index.html. windows.js moves the windows. */

import { DOCK, FILES, HURRY, MENU, PLACE, PROFILES, PROJECTS, TERMINAL } from './content.js';
import { fileIcon, lineIcon, wallpaper } from './icons.js';
import { createWindows } from './windows.js';

const list = (items, draw) => items.map((item) => `<li>${draw(item)}</li>`).join('');

const barItem = (item) => `<a class="bar-item" href="${item.href}">${item.label}</a>`;

const deskIcon = ({ label, href, note, icon = note ? 'folder-grey' : 'folder' }) => `
  <a class="desk-icon" href="${href}">
    ${fileIcon(icon)}
    <span class="desk-label">${label.replace('&', '&amp;')}</span>
    ${note ? `<span class="desk-note">${note}</span>` : ''}
  </a>`;

// The name is always there for screen readers. Pointing or tabbing shows it.
function dockItem(item) {
  const inside = `${lineIcon(item.icon)}<span class="dock-name">${item.label}</span>`;
  if (item.window) return `<button type="button" class="dock-item" data-window="${item.window}">${inside}</button>`;
  const away = item.href.startsWith('https:') ? ' target="_blank" rel="noopener"' : '';
  return `<a class="dock-item" href="${item.href}"${away}>${inside}</a>`;
}

function terminalBody() {
  const [first, second, ask] = TERMINAL.lines;
  const body = document.createElement('div');
  body.className = 'term';
  body.innerHTML = `
    <p class="term-first">${first}</p>
    <p class="term-second">${second}</p>
    <p>${ask}</p>
    <ul class="term-choices" role="list">${list(TERMINAL.choices, (choice) => `<a href="${choice.href}">${choice.label}</a>`)}</ul>
    <p class="term-prompt">${TERMINAL.prompt} <span class="term-cursor" aria-hidden="true"></span></p>`;
  return body;
}

export function initDesktop() {
  const desktop = document.getElementById('desktop');
  const card = desktop.querySelector('.desk-card');

  card.insertAdjacentHTML('beforebegin', `
    ${wallpaper}
    <nav class="desk-bar" aria-label="Desktop">
      <ul role="list">${list(MENU, barItem)}</ul>
      <div class="bar-right">
        <button type="button" class="bar-item bar-hurry" data-hurry>${HURRY}</button>
        <p class="bar-time"><span class="bar-place">${PLACE} </span><time data-local-time></time></p>
      </div>
    </nav>`);
  card.insertAdjacentHTML('afterend', `
    <ul class="desk-icons" role="list">${list([...PROJECTS, ...FILES], deskIcon)}</ul>
    <div class="desk-area"></div>
    <nav class="desk-dock" aria-label="Dock">
      <ul role="list">${list(DOCK, dockItem)}</ul>
      <ul role="list">${list(PROFILES, dockItem)}</ul>
    </nav>`);

  const area = desktop.querySelector('.desk-area');
  const icons = desktop.querySelector('.desk-icons');
  const button = desktop.querySelector('[data-window="terminal"]');

  // The area is placed so that its middle is clear of the card and the icons.
  // A maximised window fills the whole desktop, so desktop.css has to know where the area is.
  const measure = () => {
    area.style.setProperty('--area-x', `${area.offsetLeft}px`);
    area.style.setProperty('--area-y', `${area.offsetTop}px`);
    area.style.setProperty('--desk-w', `${desktop.clientWidth}px`);
    area.style.setProperty('--desk-h', `${desktop.clientHeight}px`);
  };
  measure();
  const sizes = new ResizeObserver(measure);
  sizes.observe(desktop);
  sizes.observe(area);

  // Red, with a dot, while the terminal is open or minimised
  let windows = null;
  const showRunning = () => {
    if (windows) button.classList.toggle('is-running', windows.state('terminal') !== 'closed');
  };

  // The terminal fits between the card and the icons where it is beside them.
  // Where it is below the card, the area itself is the limit.
  const room = () => {
    const beside = area.offsetTop < card.offsetTop + card.offsetHeight;
    return beside ? Math.min(716, icons.offsetLeft - card.offsetLeft - card.offsetWidth - 40) : 716;
  };

  windows = createWindows(area, showRunning);
  windows.add({
    id: 'terminal',
    title: TERMINAL.title,
    body: terminalBody(),
    width: room,
    height: 460,
    opener: () => button,
  });
  windows.open('terminal', { focus: false });

  button.addEventListener('click', () => windows.open('terminal', { focus: true }));
}
