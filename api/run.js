/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
// Runs the visitor's rule through the Nody Quest workflow engine on the server.
import '../src/vendor/engine.js';
import { buildWorkflow, ORDERS, OPS } from '../src/workflow-data.js';

const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  const text = await request.text();
  if (text.length > 1000) return json({ error: 'Too long.' }, 413);

  let rule;
  try { rule = JSON.parse(text); } catch { return json({ error: 'Send JSON.' }, 400); }
  const ok = rule && Object.hasOwn(OPS, rule.field) && OPS[rule.field].includes(rule.op) && typeof rule.value === 'string' && rule.value.length <= 40;
  if (!ok) return json({ error: 'Unknown rule.' }, 400);

  const start = performance.now();
  const result = globalThis.NQ.run(buildWorkflow(rule), ORDERS);
  return json({
    slack: result.slack, sheets: result.sheets, errors: result.errors,
    ms: Math.round((performance.now() - start) * 100) / 100,
    region: process.env.VERCEL_REGION || 'local',
  });
}
