/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
// My public GitHub activity, for the widget on the desktop. GitHub only gives this out with a key, so it's read
// from the calendar on my public profile. If that ever changes, the widget keeps the last numbers in content.js.
const CALENDAR = 'https://github.com/users/Tushit-exe/contributions';

/** Turns the calendar into { total, days: { '2026-12-21': 4 } }, or null when it doesn't look like one. */
export function readCalendar(html) {
  const total = Number(/([\d,]+)\s+contributions?\s+in the last year/i.exec(html)?.[1].replaceAll(',', ''));
  const days = {};
  let seen = 0;
  for (const [cell] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]*"[^>]*>/g)) {
    const day = /\bdata-date="(\d{4}-\d{2}-\d{2})"/.exec(cell)?.[1];
    const level = Number(/\bdata-level="([0-4])"/.exec(cell)?.[1]);
    if (!day || Number.isNaN(level)) continue;
    seen += 1;
    if (level) days[day] = level;
  }
  return Number.isFinite(total) && seen > 300 ? { total, days } : null;
}

export async function GET() {
  let found = null;
  try {
    const res = await fetch(CALENDAR, { headers: { 'User-Agent': 'tushitaudi.com' }, signal: AbortSignal.timeout(6000) });
    if (res.ok) found = readCalendar(await res.text());
  } catch { /* the widget has its own numbers */ }
  // Asked for at most every six hours, or again in ten minutes when it didn't work. A browser keeps it for ten minutes
  return Response.json(found ?? {}, { headers: { 'Cache-Control': `public, max-age=600, s-maxage=${found ? 21600 : 600}, stale-while-revalidate=604800` } });
}
