import { readFileSync } from 'node:fs';
import { existsSync } from 'node:fs';
import { loadEnv } from 'vite';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Keys for testing on this computer, from .env.local. Vercel has its own copy, and the page never gets them.
// The tests run without, so they can't send real email.
if (!process.env.PLAYWRIGHT_TEST) {
  for (const [key, value] of Object.entries(loadEnv('development', process.cwd(), ['RESEND_', 'CONTACT_']))) { if (value) process.env[key] ??= value; }
}

// Vercel serves api/*.js in production. This does the same for `npm run dev` and `npm run preview`.
async function serveApi(req, res, next) {
  const name = /^\/api\/([a-z]+)$/.exec(req.url.split('?')[0])?.[1];
  const file = name && resolve('api', `${name}.js`);
  if (!file || !existsSync(file)) return next();
  try {
    const handler = (await import(pathToFileURL(file).href))[req.method];
    if (!handler) { res.statusCode = 405; return res.end(); }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const response = await handler(new Request(`http://${req.headers.host}${req.url}`, {
      method: req.method,
      headers: Object.entries(req.headers).filter(([key]) => !key.startsWith(':')),
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    }));
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(await response.text());
  } catch (error) { next(error); }
}

// The preview (and so the tests) sends the same security headers as the live site
const liveHeaders = Object.fromEntries(
  JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')).headers[0].headers.map((h) => [h.key, h.value]),
);

// Making the files small takes the comments out, so whose they are is written back in at the end
const mark = '/*! © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */\n';
const signed = {
  name: 'signed',
  enforce: 'post',
  generateBundle(_, files) {
    for (const file of Object.values(files)) {
      if (file.type === 'chunk') file.code = mark + file.code;
      else if (/\.(js|css)$/.test(file.fileName)) file.source = mark + file.source;
    }
  },
};

// `projects.json?brief` is what the desktop needs of each project as it starts. The whole file loads with the App Store.
const brief = {
  name: 'brief',
  enforce: 'pre',
  load(id) {
    if (!id.endsWith('/projects.json?brief')) return null;
    const file = id.replace('?brief', '');
    this.addWatchFile(file);
    const { projects } = JSON.parse(readFileSync(file, 'utf8'));
    return JSON.stringify(projects.map((p) => ({ id: p.id, name: p.name, kind: p.eyebrow, about: p.line, tags: p.tags ?? [], url: p.url })));
  },
};

export default {
  // The page, and the desktop inside its laptop
  build: { rollupOptions: { input: { main: 'index.html', mac: 'mac/index.html' } } },
  // Lets a phone on the same Wi-Fi open `npm run preview -- --host` by the computer's name
  preview: { allowedHosts: ['.local'], headers: liveHeaders },
  plugins: [brief, signed, {
    name: 'local-api',
    configureServer: (server) => { server.middlewares.use(serveApi); },
    configurePreviewServer: (server) => { server.middlewares.use(serveApi); },
  }],
};
