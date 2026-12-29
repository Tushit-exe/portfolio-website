/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Everything the desktop says about me. The apps read it from here. The App Store has its own words in store/projects.json. */

export const me = {
  name: 'Tushit Audi',
  first: 'Tushit',
  initials: 'TA',
  user: 'tushit',
  host: 'portfolio',
  role: 'Full stack developer',
  status: 'Open to work',
  email: 'tushitaudi666@gmail.com',
  summary: 'I build apps, websites and automations, from the screen you tap to the server behind it.',
  story: [
    "I'm a self-taught full stack developer from Hubballi, India. I learn by building, which is why my projects include a gym app, a game and a machine that finds leads.",
    'I use AI tools to work faster, then test what I make until it holds up.',
  ],
  focus: ['Apps', 'Websites', 'Automations'],
  github: 'https://github.com/Tushit-exe',
  linkedin: 'https://www.linkedin.com/in/tushitaudi',
  playlist: 'https://music.apple.com/in/playlist/website/pl.u-xlyNqRdsJvloA3a',
  home: 'https://nodyquest.tushitaudi.com', // what Safari opens with
};

export const welcome = { title: 'Welcome 👋', body: 'Double-click an icon to open it, or press ⌘K to search.' };

/* The project folders in Finder. Each tag gets the next colour, in the order the tags first appear. */
export const projects = [
  {
    id: 'only-gains', name: 'Only Gains', kind: 'My own app', tags: ['Apps', 'Supabase', 'AI'], url: 'https://only-gains-eight.vercel.app',
    about: 'A gym app for lifting, food and cardio. It works with no signal, needs no account, and counts your pushups through the phone camera.',
  },
  {
    id: 'nody-quest', name: 'Nody Quest', kind: 'My own game', tags: ['Apps', 'Automations', 'AI'], url: 'https://nodyquest.tushitaudi.com',
    about: 'A browser game that teaches workflow automation from zero, with lessons, puzzles and an AI helper. Best on a laptop.',
  },
  {
    id: 'talisman-coffee', name: 'Talisman Coffee', kind: 'Concept, sample data', tags: ['Apps', 'Concept'], url: `${location.origin}/work/talisman-coffee.html`,
    about: 'A concept dashboard for a cafe manager: tables, orders, guests, and an AI assistant designed to take WhatsApp bookings.',
  },
  {
    id: 'lead-finder', name: 'Lead Finder', kind: 'Internal tool', tags: ['Automations', 'n8n'], url: `${location.origin}/work/previews/lead-finder.jpg`,
    about: 'An n8n workflow that finds local businesses, looks up a contact email, skips duplicates and saves the good leads every day.',
  },
  {
    id: 'rose-eros', name: 'Rose & Eros', kind: 'In progress', tags: ['Websites'],
    about: 'An online store for a perfume brand. The case study goes up when the store launches.',
  },
];

export const skills = {
  Front: ['HTML', 'CSS', 'JavaScript', 'TypeScript', 'React'],
  Back: ['Node.js', 'Server functions', 'REST APIs'],
  Databases: ['PostgreSQL', 'Supabase', 'MongoDB', 'MySQL'],
  Automation: ['n8n', 'Webhooks', 'AI models'],
};

export const notes = [
  { id: 'hello', title: 'Hello 👋', label: 'Pinned', preview: me.summary, hello: true },
  { id: 'services', title: 'What I can do for you', label: 'Pinned', preview: 'Mobile apps, web apps, websites, automations', parts: [
    { head: 'Mobile apps', text: 'Apps for Android and iPhone, for your customers or your staff. I build the screens and the server behind them.' },
    { head: 'Web apps', text: 'Tools your customers or staff use in the browser, such as dashboards, booking systems and trackers.', small: 'Node.js, Postgres, Supabase, server functions, automated tests' },
    { head: 'Websites', text: 'A fast site that works on every phone, says clearly what you do, and is set up so Google can find it.', small: 'HTML, CSS, JavaScript, TypeScript, React' },
    { head: 'Automations', text: 'The repetitive work done for you: finding leads, replying to messages, and moving data between your tools.', small: 'n8n, webhooks, REST APIs, AI models' },
  ] },
  { id: 'process', title: 'See it before you pay for it', label: 'Pinned', preview: 'How we work together', lead: 'You get something real to look at first. Then you decide.', parts: [
    { head: '1. We talk', text: "Tell me what you need. I'll say honestly what's possible and what isn't." },
    { head: '2. I build a prototype', text: 'You get a working first version, free. For a website, that takes 24 hours.' },
    { head: '3. You decide', text: "If it's not right, you owe nothing. If it is, we agree the scope, price and dates." },
    { head: '4. I build and launch it', text: 'A standard website takes 5 days. For anything bigger, you get a timeline before I start.' },
  ] },
  { id: 'skills', title: 'Skills', label: 'Always learning', preview: skills.Front.slice(0, 4).join(', '), skills: true },
];

export const wallpapers = [
  ['red-dawn', 'Red Dawn', '#0a0203'],
  ['red-silk', 'Red Silk', '#3a0008'],
  ['red-dunes', 'Red Dunes', '#7a1c14'],
  ['northern-lights', 'Northern Lights', '#04141c'],
  ['blue-silk', 'Blue Silk', '#04123a'],
  ['paper', 'Paper', '#4a070b'],
].map(([id, name, colour]) => ({ id, name, colour, src: `/mac/wallpapers/${id}.webp`, small: `/mac/wallpapers/${id}-small.webp` }));

/* The widget with one of my apps. */
export const featured = { app: 'only-gains', name: 'Only Gains', kind: 'Gym app', status: 'Live', line: 'Lifting, food, cardio and pushups in one free app', picture: '/mac/work/only-gains-wide.webp' };

/* GitHub activity on 26 December 2026, by date, from 1 (a little) to 4 (a lot). Shown when api/github.js can't get today's. */
export const github = { total: 394, joined: '2026-08-16', days: {
  '2026-08-20': 1, '2026-08-21': 1, '2026-08-24': 1, '2026-08-25': 1, '2026-08-26': 1, '2026-08-31': 1, '2026-09-01': 1, '2026-09-02': 1,
  '2026-09-04': 1, '2026-09-05': 1, '2026-09-06': 1, '2026-09-07': 1, '2026-09-08': 1, '2026-09-09': 1, '2026-09-10': 1, '2026-09-15': 1,
  '2026-09-16': 1, '2026-09-17': 1, '2026-09-23': 1, '2026-09-24': 1, '2026-09-25': 2, '2026-09-26': 2, '2026-09-27': 1, '2026-09-28': 1,
  '2026-09-30': 1, '2026-10-05': 1, '2026-10-06': 1, '2026-10-09': 1, '2026-10-14': 1, '2026-10-15': 1, '2026-11-21': 1, '2026-11-22': 1,
  '2026-11-23': 1, '2026-11-26': 1, '2026-11-30': 1, '2026-12-01': 1, '2026-12-07': 1, '2026-12-08': 2, '2026-12-11': 1, '2026-12-15': 1,
  '2026-12-16': 4, '2026-12-18': 3, '2026-12-21': 4, '2026-12-22': 4, '2026-12-24': 1, '2026-12-25': 1,
} };

