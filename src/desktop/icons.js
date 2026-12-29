/* The desktop's pictures, drawn for this site: the wallpaper, the icons on it and the line icons in the dock.
   The wallpaper also holds the colours the folders use, because an id may be on the page only once. */

const HIDDEN = 'aria-hidden="true" focusable="false"';

// Dark sheets with a lit red edge. Each is painted, then given a soft glow and a sharp line.
const SHEETS = [
  ['M-50 -50H820C700 160 380 250 180 470 60 610 0 760 -50 900Z', 'desk-sheet-top'],
  ['M1650 1050H620C700 800 960 700 1190 520 1390 360 1500 160 1530 -50H1650Z', 'desk-sheet-right'],
  ['M1650 1050H1010C1060 900 1220 830 1380 700 1500 600 1590 470 1650 330Z', 'desk-sheet-low'],
  ['M-50 1050V840C130 800 240 850 330 1050Z', 'desk-sheet-low'],
];

const fade = (id, [x1, y1, x2, y2], stops) => `
  <linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
    ${stops.map(([offset, colour, opacity = 1]) => `<stop offset="${offset}" stop-color="${colour}" stop-opacity="${opacity}"/>`).join('')}
  </linearGradient>`;

export const wallpaper = `
  <svg class="desk-wall" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" ${HIDDEN}>
    <defs>
      ${fade('desk-sheet-top', [0, 0, 1, 1], [[0, '#7a0013'], [0.45, '#1c0207'], [1, '#060507']])}
      ${fade('desk-sheet-right', [0, 1, 1, 0], [[0, '#050406'], [0.55, '#2a0209'], [1, '#8a0016']])}
      ${fade('desk-sheet-low', [1, 0, 0, 1], [[0, '#0a0608'], [0.6, '#30030b'], [1, '#a0001a']])}
      ${fade('desk-edge', [0, 1, 1, 0], [[0, '#ff3347', 0.1], [0.45, '#ff6a78'], [1, '#ff3347', 0.25]])}
      ${fade('desk-folder', [0, 0, 0, 1], [[0, '#e3142f'], [1, '#8e0013']])}
      ${fade('desk-folder-grey', [0, 0, 0, 1], [[0, '#4a4245'], [1, '#231d20']])}
      <filter id="desk-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
    </defs>
    ${SHEETS.map(([d, fill]) => `
      <path d="${d}" fill="url(#${fill})"/>
      <path d="${d}" fill="none" stroke="#ff2038" stroke-width="7" opacity="0.55" filter="url(#desk-glow)"/>
      <path d="${d}" fill="none" stroke="url(#desk-edge)" stroke-width="2.5"/>`).join('')}
  </svg>`;

const folder = (front) => `
  <path d="M2 8a6 6 0 0 1 6-6h14c3 0 4 1 6 3l2 3h28a6 6 0 0 1 6 6v8H2z" fill="#6d0010"/>
  <rect x="2" y="13" width="62" height="39" rx="6" fill="url(#${front})"/>
  <path d="M8 13.6h50" stroke="#ff8a95" stroke-opacity="0.7"/>`;

const FILES = {
  folder: folder('desk-folder'),
  'folder-grey': folder('desk-folder-grey'),
  file: `
    <path d="M15 5a4 4 0 0 1 4-4h20l12 12v36a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4z" fill="#f1ece9"/>
    <path d="M39 1v8a4 4 0 0 0 4 4h8z" fill="#c9c1be"/>
    <path d="M22 22h22M22 29h22M22 36h22M22 43h13" stroke="#6b6462" stroke-width="2.4"/>`,
  envelope: `
    <rect x="3" y="6" width="60" height="43" rx="6" fill="#f1ece9"/>
    <path d="M7 11l26 21 26-21" fill="none" stroke="#d6001c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`,
};

const LINES = {
  projects: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  terminal: '<path d="M5 7l5 5-5 5M12 17h7"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 20c1-5 4-6 8-6s7 1 8 6"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 8l9 6 9-6"/>',
  github: '<path d="M9 19c-4 1-4-2-6-2m12 5v-4c0-1 0-2-.6-2.5 3-.4 5.6-1.5 5.6-6 0-1.5-.5-2.6-1.3-3.5.2-.5.5-1.8-.2-3.3 0 0-1.2-.3-3.5 1.3a12 12 0 0 0-6 0C6.7 1.4 5.5 1.7 5.5 1.7c-.7 1.5-.4 2.8-.2 3.3C4.5 6 4 7 4 8.5c0 4.5 2.6 5.6 5.6 6-.5.5-.6 1.2-.6 2.5v5"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v5M8 8v.01M12 16v-5M12 13c0-3 5-3 5 0v3"/>',
};

export const fileIcon = (name) => `<svg class="file-icon" viewBox="0 0 66 54" ${HIDDEN}>${FILES[name]}</svg>`;
export const lineIcon = (name) => `<svg class="line-icon" viewBox="0 0 24 24" ${HIDDEN}>${LINES[name]}</svg>`;
