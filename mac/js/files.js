/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* A pretend disk: folders, apps and projects that the desktop, Finder, search and Quick Look share. */

import { cell } from './kit.js';
import { apps } from './apps/index.js';
import { me, projects } from './content.js';
import { canFrame, newTab } from './system.js';
import { open } from './windows.js';

const folder = (id, name, art, symbolName) => ({ id, name, type: 'folder', kind: 'Folder', art, symbol: symbolName, fixed: true });
const all = [
  folder('home', me.user, 'files/folder', 'house'),
  folder('applications', 'Applications', 'files/folder-applications', 'a-square'),
  folder('desktop', 'Desktop', 'files/folder-desktop', 'menubar-dock-rectangle'),
  folder('documents', 'Documents', 'files/folder-documents', 'doc'),
  folder('downloads', 'Downloads', 'files/folder-downloads', 'arrow-down-circle'),
  folder('projects', 'Projects', 'files/folder', 'folder'),
  ...apps.map((a) => ({ id: `app:${a.id}`, name: a.name, type: 'app', kind: 'Application', art: a.icon, app: a.id, fixed: true })),
  { id: 'about-me', name: 'About Me', type: 'shortcut', kind: 'Contact', art: 'contacts', app: 'about', about: me.summary },
  ...projects.map((p) => ({ id: p.id, name: p.name, type: 'project', kind: 'Folder', art: 'files/folder', project: p, in: 'projects' })),
];
const index = new Map(all.map((file) => [file.id, file]));

const names = cell({}, { save: 'names' });
const trashed = cell([], { save: 'trash' });
const erased = cell([], { save: 'erased', area: 'sessionStorage' });
export const disk = cell(0); // goes up whenever something is renamed, moved to the Trash or put back
for (const part of [names, trashed, erased]) part.follow(() => disk.set(disk.get() + 1));

const COLOURS = ['#ff453a', '#ff9f0a', '#ffd60a', '#32d74b', '#0a84ff', '#bf5af2', '#98989d'];
export const tags = [...new Set(projects.flatMap((p) => p.tags))];
export const tagColour = (tag) => COLOURS[tags.indexOf(tag) % COLOURS.length];

export const file = (id) => index.get(id);
export const nameOf = (id) => names.get()[id] ?? file(id)?.name ?? '';
export const inTrash = (id) => trashed.get().includes(id);
const gone = (id) => erased.get().includes(id);
const here = (f) => !inTrash(f.id) && !gone(f.id);

/** What a place holds: a folder id, 'recents', 'trash' or 'tag:Name'. */
export function listing(place) {
  if (place === 'trash') return trashed.get().filter((id) => !gone(id)).map(file).filter(Boolean);
  if (place === 'recents') return all.filter((f) => f.project?.url && here(f));
  if (place === 'applications') return all.filter((f) => f.type === 'app');
  if (place === 'desktop') return ['about-me', 'projects'].map(file).filter(here);
  if (place === 'home') return ['applications', 'desktop', 'documents', 'downloads', 'projects'].map(file);
  if (place.startsWith('tag:')) return all.filter((f) => f.project?.tags.includes(place.slice(4)) && here(f));
  return all.filter((f) => f.in === place && here(f));
}
export const placeName = (place) => ({ recents: 'Recents', trash: 'Trash' })[place] ?? (place.startsWith('tag:') ? place.slice(4) : nameOf(place));

export function rename(id, name) {
  const clean = name.trim().slice(0, 60);
  if (!clean || file(id)?.fixed || clean === nameOf(id)) return;
  names.set({ ...names.get(), [id]: clean });
}
export const canTrash = (id) => Boolean(file(id)) && !file(id).fixed;
export const toTrash = (ids) => trashed.set([...new Set([...trashed.get(), ...ids.filter(canTrash)])]);
export const putBack = (ids) => trashed.set(trashed.get().filter((id) => !ids.includes(id)));
/** Emptying lasts until the tab closes, so nobody can break the site for themselves. */
export function emptyTrash() { erased.set([...erased.get(), ...trashed.get()]); trashed.set([]); }

export const peeking = cell(null); // id of the file in Quick Look

export function openLink(url) { if (canFrame(url)) open('safari', url); else newTab(url); }

/** What double-clicking does. */
export function openFile(id) {
  const f = file(id);
  if (!f || inTrash(id)) return;
  if (f.app) open(f.app);
  else if (f.type === 'folder') open('finder', id);
  else if (f.project?.url) openLink(f.project.url);
  else peeking.set(id);
}
