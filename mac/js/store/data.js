/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* What the App Store sells: the words in projects.json, and which pictures and videos exist in public/mac/store. */

import shop from './projects.json';
import saved from './files.json';

export const { discover, projects } = shop;
export const getProject = (id) => projects.find((p) => p.id === id);
export const inSection = (section) => projects.filter((p) => p.sections.includes(section));

/** The address of a project's picture or video, or null while there is none. */
export const getFile = (id, file) => (saved[id]?.includes(file) ? `/mac/store/${id}/${file}` : null);

export function findProjects(text) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return projects.filter((p) => {
    const all = [p.name, p.line, p.eyebrow, ...p.sections, ...(p.info ?? []).flat()].join(' ').toLowerCase();
    return words.every((word) => all.includes(word));
  });
}
