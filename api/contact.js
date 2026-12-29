/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Emails the contact form to me through Resend.
   RESEND_API_KEY  required. Without it the page falls back to the visitor's own email app.
   CONTACT_FROM    optional. A sender on a domain verified in Resend. */

const TO = 'tushitaudi666@gmail.com';
const LIMIT = 5;
const WINDOW_MS = 10 * 60 * 1000;
const hits = new Map(); // per server instance: slows down a flood, not a guarantee

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

function limited(ip, now = Date.now()) {
  if (hits.size > 1000) hits.clear();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > LIMIT;
}

export function GET() {
  return json({ ready: Boolean(process.env.RESEND_API_KEY) });
}

export async function POST(request) {
  if (!process.env.RESEND_API_KEY) return json({ error: 'not_configured' }, 503);

  const origin = request.headers.get('origin');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get('host')) return json({ error: 'origin' }, 403);

  const text = await request.text();
  if (text.length > 10000) return json({ error: 'too_long' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: 'bad_request' }, 400); }

  const field = (key, max) => (typeof body?.[key] === 'string' ? body[key].trim().slice(0, max) : '');
  if (field('website', 100)) return json({ ok: true }); // hidden field: only bots fill it in
  const name = field('name', 100).replace(/[\r\n]+/g, ' ');
  const email = field('email', 200);
  const message = field('message', 5000);
  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'invalid' }, 400);

  const ip = request.headers.get('x-real-ip') || 'unknown';
  if (limited(ip)) return json({ error: 'limit' }, 429);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'Portfolio <onboarding@resend.dev>',
        to: [TO],
        reply_to: email,
        subject: `Project inquiry from ${name}`,
        text: `${message}\n\nFrom: ${name}\nReply to: ${email}`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? json({ ok: true }) : json({ error: 'send_failed' }, 502);
  } catch {
    return json({ error: 'send_failed' }, 502);
  }
}
