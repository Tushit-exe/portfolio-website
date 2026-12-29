/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* A small terminal for finding things out about me by typing. */

import { h, isPhone } from '../kit.js';
import { me, projects, skills } from '../content.js';
import { newTab } from '../system.js';
import { open, toolbar } from '../windows.js';
import '../../css/terminal.css';

const LOGO = String.raw`
        .:'
    __ :'__
 .'${'`'}__${'`'}-'__${'`'}${'`'}.
:__________.-'
:_________:
 :_________${'`'}-;
  ${'`'}.__.-.__.'`.slice(1);

/* Pieces of a line: plain strings, or one of these. */
const paint = (name) => (text) => h('span', { class: name, text });
const [cyan, green, blue, dim] = ['t-cyan', 't-green', 't-blue', 't-dim'].map(paint);
const links = { email: me.email, github: me.github, linkedin: me.linkedin };
const stamp = (now) => `${now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).replace(' ', ' ')}, ${now.toLocaleTimeString('en-GB')}`;

const doors = {
  finder: ['Finder', () => open('finder', 'home')], projects: ['App Store', () => open('app-store', 'discover')], notes: ['Notes', () => open('notes')], safari: ['Safari', () => open('safari')],
  mail: ['Mail', () => open('mail')], music: ['Music', () => open('music')], settings: ['System Settings', () => open('settings')], about: ['About Me', () => open('about')], cv: null,
  github: ['GitHub', () => newTab(me.github)], linkedin: ['LinkedIn', () => newTab(me.linkedin)], website: ['website', () => open('safari', me.home)],
};
const files = { 'about.txt': () => [[me.summary]], 'skills.txt': () => commands.skills.run(), 'contact.txt': () => commands.contact.run() };

/* Every command gives back lines to print: a list of pieces each, or an element of its own. */
const commands = {
  help: { says: 'list available commands', run: () => [h('div', { class: 't-two' }, Object.entries(commands).filter(([, c]) => c.says).flatMap(([name, c]) => [cyan(name), h('span', { text: c.says })]))] },
  whoami: { says: 'who is this guy?', run: () => [[`${me.name} - ${me.role}`]] },
  projects: { says: 'things I have built', run: () => [...projects.map((p) => [cyan(p.name), dim(` - ${p.kind}`)]), h('div', { class: 't-gap t-dim', text: 'Try `open projects` to see them in the App Store.' })] },
  skills: { says: 'what I work with', run: () => Object.entries(skills).map(([group, names]) => [cyan(`${group}:`), ` ${names.join(', ')}`]) },
  contact: { says: 'how to reach me', run: () => [h('div', { class: 't-two is-contact' }, Object.entries(links).flatMap(([name, where]) => [cyan(name), h('a', { href: name === 'email' ? `mailto:${where}` : where, target: '_blank', rel: 'noopener noreferrer', text: where })]))] },
  open: { says: 'open an app or link, e.g. `open projects`', run: (what) => {
    if (!what) return [[`usage: open <${Object.keys(doors).join(' | ')}>`]];
    const door = doors[what.toLowerCase()];
    if (!door) return [[`The file /Users/${me.user}/${what} does not exist.`]];
    door[1]();
    return [[`Opening ${door[0]}...`]];
  } },
  ls: { says: 'list files', run: () => [h('div', { class: 't-files' }, Object.keys(files).map((name) => h('span', { text: name })), paint('t-dir')('projects'))] },
  cat: { says: 'read a file, e.g. `cat about.txt`', run: (name) => {
    if (!name) return [['usage: cat <file>']];
    if (name.replace(/\/$/, '') === 'projects') return [['cat: projects: Is a directory']];
    return Object.hasOwn(files, name) ? files[name]() : [[`cat: ${name}: No such file or directory`]];
  } },
  neofetch: { says: 'system information', run: () => {
    const facts = { OS: 'macOS Portfolio', Host: me.name, Shell: 'zsh', Resolution: `${innerWidth}x${innerHeight}` };
    return [h('div', { class: 't-fetch' }, h('pre', { class: 't-green', 'aria-hidden': 'true', text: LOGO }),
      h('div', {}, h('div', {}, cyan(me.user), '@', cyan(me.host)), h('div', { text: '-'.repeat(17) }), Object.entries(facts).map(([name, value]) => h('div', {}, cyan(`${name}:`), ` ${value}`))))];
  } },
  date: { says: 'print the current date', run: () => [[new Date().toString()]] },
  echo: { says: 'print text', run: (text) => (text ? [[text]] : []) },
  history: { says: 'previously run commands', run: (_, past) => past.map((line, i) => [h('span', { class: 't-dim t-count', text: i + 1 }), line]) },
  clear: { says: 'clear the terminal' },
  exit: { says: 'close the terminal' },
  sudo: { run: () => [['Nice try. This incident will be reported.']] },
  rm: { run: () => [["Let's not do that."]] },
  vim: { run: () => [['You will never leave. Try `cat` instead.']] },
  pwd: { run: () => [[`/Users/${me.user}`]] },
  cd: { run: () => [['zsh: this portfolio is read-only. Try `ls` or `open projects`.']] },
};

export function build(win, what) {
  const log = h('div', { role: 'log', 'aria-label': 'Terminal output' });
  const input = h('input', { type: 'text', 'aria-label': 'Terminal input', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'none', spellcheck: 'false', enterkeyhint: 'go', on: { keydown: press } });
  const prompt = () => h('span', {}, green(`${me.user}@${me.host}`), ' ', blue('~'), ' % ');
  const screen = h('div', { class: 't-screen scrolls can-select' }, log, h('div', { class: 't-line' }, prompt(), input));
  const title = h('div', { class: 'toolbar-title' });

  const say = (line) => log.append(line instanceof Node ? line : h('div', {}, line));
  const past = [];
  let at = 0; // where Up and Down are in `past`

  function run(typed) {
    const text = typed.trim();
    const [word = '', ...rest] = text.split(/\s+/);
    const name = word.toLowerCase();
    if (text) past.push(text);
    at = past.length;
    if (name === 'clear') { log.replaceChildren(); return; }
    if (name === 'exit') { win.close(); return; }
    say([prompt(), h('span', { class: 't-typed', text: typed })]);
    if (text) (Object.hasOwn(commands, name) ? commands[name].run(rest.join(' '), past) : [[`zsh: command not found: ${word}`]]).forEach(say);
    screen.scrollTop = screen.scrollHeight - screen.clientHeight - 8;
  }

  function complete() {
    const lines = [...Object.keys(commands).filter((name) => commands[name].says), ...Object.keys(doors).map((name) => `open ${name}`), ...Object.keys(files).map((name) => `cat ${name}`)];
    const fits = lines.filter((line) => line.startsWith(input.value));
    if (fits.length === 1) [input.value] = fits;
    else if (fits.length) {
      say([prompt(), h('span', { class: 't-typed', text: input.value })]);
      say(fits.join('    '));
      screen.scrollTop = screen.scrollHeight - screen.clientHeight - 8;
    }
  }

  function press(e) {
    if (e.isComposing) return;
    if (e.key === 'Enter') { const typed = input.value; input.value = ''; run(typed); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      at = Math.min(past.length, Math.max(0, at + (e.key === 'ArrowUp' ? -1 : 1)));
      input.value = past[at] ?? '';
    } else if (e.key === 'Tab' && input.value) complete();
    else if (e.ctrlKey && e.key === 'l') log.replaceChildren();
    else if (e.ctrlKey && e.key === 'c' && getSelection().isCollapsed) { say([prompt(), `${input.value}^C`]); input.value = ''; } else return;
    e.preventDefault();
  }

  win.body.append(h('div', { class: 'main' }, toolbar({ title, lights: false }), screen));
  win.body.addEventListener('click', (e) => {
    if (!e.target.closest('button, a, input') && getSelection().isCollapsed) input.focus({ preventScroll: true });
  });

  // The title says how many letters fit, like the real one
  const sizes = new ResizeObserver(() => {
    if (screen.clientWidth) title.textContent = `${me.user} — -zsh — ${Math.floor((screen.offsetWidth - 32) / 7.4167)}×${Math.floor(screen.offsetHeight / 19.5)}`;
  });
  sizes.observe(screen);
  win.signal.addEventListener('abort', () => sizes.disconnect());

  say(`Last login: ${stamp(new Date())} on ttys000`);
  say(h('div', { class: 't-intro t-soft', text: 'Type `help` to see what you can do here.' }));
  if (what) run(String(what));
  win.active.follow((active) => { if (active && !isPhone()) input.focus({ preventScroll: true }); }, win.signal);

  return { show: (command) => run(String(command)) };
}
