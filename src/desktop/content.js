/* All the words on the desktop, in one place. The headline card is in index.html, so it shows at once.
   The pictures are drawn in icons.js. */

export const MENU = [
  { label: 'Desktop', href: '#top' },
  { label: 'Projects', href: '#work' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
];

export const HURRY = 'In a hurry?';
export const PLACE = 'Hubballi';

export const PROJECTS = [
  { label: 'Only Gains', href: '#only-gains' },
  { label: 'Nody Quest', href: '#nody-quest' },
  { label: 'Talisman Coffee', href: '#talisman-coffee' },
  { label: 'Lead Finder', href: '#lead-finder' },
  { label: 'Rose & Eros', href: '#rose-eros', note: 'In progress' },
];

export const FILES = [
  { label: 'About', href: '#about', icon: 'file' },
  { label: 'Contact', href: '#contact', icon: 'envelope' },
];

// An item with a window opens that window. The others are links.
export const DOCK = [
  { label: 'Projects', href: '#work', icon: 'projects' },
  { label: 'Terminal', window: 'terminal', icon: 'terminal' },
  { label: 'About', href: '#about', icon: 'person' },
  { label: 'Contact', href: '#contact', icon: 'mail' },
];

export const PROFILES = [
  { label: 'GitHub', href: 'https://github.com/Tushit-exe', icon: 'github' },
  { label: 'LinkedIn', href: 'https://linkedin.com/in/tushitaudi', icon: 'linkedin' },
];

export const TERMINAL = {
  title: 'Terminal',
  lines: [
    'Full stack developer',
    'Apps, websites and automations',
    'Type a question, or pick one',
  ],
  choices: [
    { label: 'See projects', href: '#work' },
    { label: 'What can you build?', href: '#services' },
    { label: 'How much does it cost?', href: '#process' },
    { label: 'Contact', href: '#contact' },
  ],
  prompt: 'visitor ~ %',
};
