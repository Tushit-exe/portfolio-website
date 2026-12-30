/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* The apps, in the order the Apps screen shows them. Each file exports build(win, what).
   `label` is what a screen reader calls the window, where that isn't the app's name.
   `keepShape` is width over height: Only Gains has the body of an iPhone 17 Pro, 71.9 by 150 mm. */

import { projects } from '../content.js';
import * as phone from './phone.js'; // here from the start, or the phone opens as an empty window

const urlOf = (id) => projects.find((p) => p.id === id).url;

export const apps = [
  { id: 'app-store', name: 'App Store', icon: 'app-store', size: [1080, 720], min: [480, 360], load: () => import('./store.js') },
  { id: 'only-gains', name: 'Only Gains', icon: 'only-gains', size: [353, 736], min: [153, 320], keepShape: 71.9 / 150, frames: true, url: urlOf('only-gains'), load: async () => phone },
  { id: 'nody-quest', name: 'Nody Quest', icon: 'nody-quest', size: [1140, 720], min: [480, 320], frames: true, url: urlOf('nody-quest'), load: () => import('./game.js') },
  { id: 'safari', name: 'Safari', icon: 'safari', size: [1040, 700], min: [480, 320], frames: true, load: () => import('./safari.js') },
  { id: 'finder', name: 'Finder', icon: 'finder', size: [920, 560], min: [480, 320], load: () => import('./finder.js') },
  { id: 'about', name: 'Contacts', icon: 'contacts', size: [640, 440], min: [360, 300], load: () => import('./contacts.js') },
  { id: 'notes', name: 'Notes', icon: 'notes', size: [880, 560], min: [480, 320], load: () => import('./notes.js') },
  { id: 'terminal', name: 'Terminal', icon: 'terminal', size: [680, 440], min: [360, 220], load: () => import('./terminal.js') },
  { id: 'mail', name: 'Mail', label: 'New Message', icon: 'mail', size: [560, 460], min: [340, 320], load: () => import('./mail.js') },
  { id: 'music', name: 'Music', icon: 'music', size: [760, 502], min: [340, 320], frames: true, load: () => import('./music.js') },
  { id: 'settings', name: 'System Settings', icon: 'settings', size: [780, 540], min: [520, 360], load: () => import('./settings.js') },
];
/** Fetches the apps' code one after the other in a quiet moment, so a window has something in it as soon as it opens */
export async function fetchAhead() {
  const quiet = () => new Promise((done) => { if (window.requestIdleCallback) requestIdleCallback(done, { timeout: 2000 }); else setTimeout(done, 200); });
  for (const app of apps) { await quiet(); await app.load().catch(() => {}); }
}

export const getApp = (id) => apps.find((app) => app.id === id);
