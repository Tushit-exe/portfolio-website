/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Hero, menu, the short version and the contact form. */

import { initHero } from './hero.js';

const EMAIL = 'tushitaudi666@gmail.com';
const $ = (id) => document.getElementById(id);

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const isReload = performance.getEntriesByType('navigation')[0]?.type === 'reload';

/* ---------- Header and menu ---------- */

function initHeader() {
  const header = $('site-header');
  const toggle = $('menu-toggle');
  const nav = $('site-nav');

  const setOpen = (open) => {
    header.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
    document.documentElement.classList.toggle('no-scroll', open);
  };

  toggle.addEventListener('click', () => setOpen(!header.classList.contains('is-open')));
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && header.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  // Same condition as the menu button in style.css
  window.matchMedia('(max-width: 767px), (max-height: 520px)').addEventListener('change', () => setOpen(false));
}

/* ---------- The short version ---------- */

function initHurry() {
  const dialog = $('hurry');
  document.addEventListener('click', (e) => { if (e.target.closest('[data-hurry]')) dialog.showModal(); });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
  });
}

/* ---------- Contact ---------- */

// Says so on the button itself: a message on the page would be hidden behind the pop-up
async function copy(text, button) {
  const label = button.dataset.label ??= button.textContent;
  try {
    await navigator.clipboard.writeText(text);
    button.textContent = 'Copied';
  } catch {
    button.textContent = "Couldn't copy";
  }
  setTimeout(() => { button.textContent = label; }, 2500);
}

function initContact() {
  const dialog = $('contact');
  const form = $('contact-form');
  const value = (field) => $(`form-${field}`).value.trim();
  const submit = $('form-submit');
  let canSend = false; // true once the server says it can deliver email
  const compose = () => `${value('message')}\n\nFrom: ${value('name')}\nReply to: ${value('email')}`;

  const checks = {
    name: () => (value('name') ? '' : 'Please enter your name.'),
    email: () => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value('email')) ? '' : 'Please enter an email I can reply to.'),
    message: () => (value('message') ? '' : 'Please tell me what you need.'),
  };

  const validate = (field) => {
    const error = checks[field]();
    $(`${field}-error`).textContent = error;
    $(`form-${field}`).setAttribute('aria-invalid', String(Boolean(error)));
    return !error;
  };

  // Clear an error as soon as it's fixed
  Object.keys(checks).forEach((field) => {
    $(`form-${field}`).addEventListener('input', () => {
      if ($(`${field}-error`).textContent) validate(field);
    });
  });

  let asked = false;
  async function open() {
    if (!dialog.open) dialog.showModal();
    if (asked) return;
    asked = true;
    try {
      canSend = (await (await fetch('/api/contact')).json()).ready === true;
    } catch { /* no server: keep the email app route */ }
    if (!canSend) return;
    submit.textContent = 'Send message';
    $('form-note').textContent = 'This goes straight to my inbox.';
  }

  async function sendDirect() {
    submit.disabled = true;
    submit.textContent = 'Sending';
    let sent = false;
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      sent = res.ok;
    } catch { /* handled below */ }
    submit.disabled = false;
    submit.textContent = 'Send message';
    $('form-sent').hidden = !sent;
    if (sent) form.reset();
    return sent;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const failed = Object.keys(checks).filter((field) => !validate(field));
    if (failed.length) {
      $(`form-${failed[0]}`).focus();
      return;
    }
    if (canSend && await sendDirect()) {
      $('form-handoff').hidden = true;
      return;
    }
    const subject = encodeURIComponent(`Project inquiry from ${value('name')}`);
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${encodeURIComponent(compose())}`;
    // The form is not cleared: if no email app opened, the message must survive
    $('form-handoff').hidden = false;
  });

  $('btn-copy-message').addEventListener('click', (e) => copy(compose(), e.currentTarget));
  $('btn-copy-email').addEventListener('click', (e) => copy(EMAIL, e.currentTarget));

  document.addEventListener('click', (e) => {
    if (!e.target.closest('a[href="#contact"]')) return;
    e.preventDefault();
    open();
  });
  // Only the Close button and Escape close it: a stray click outside must not hide a half-written message
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  // From another page, such as /#contact. Then forget it, so a reload doesn't open the form again.
  if (window.location.hash !== '#contact') return;
  history.replaceState(history.state, '', window.location.pathname + window.location.search);
  if (!isReload) open();
}

// A reload starts the film again. Browsers would otherwise go back to where the visitor was: at the desktop.
// Only on a reload, so the Back button still returns to the same place.
if (isReload) {
  history.scrollRestoration = 'manual';
  window.scrollTo({ top: 0, behavior: 'instant' });
  window.addEventListener('pagehide', () => { history.scrollRestoration = 'auto'; });
}

/* ---------- Links that open a window on the desktop ---------- */

function initWindowLinks(openWindow) {
  const names = ['work', 'about', 'services', 'process'];
  document.addEventListener('click', (e) => {
    const name = e.target.closest('a[href^="#"]')?.hash.slice(1);
    if (!names.includes(name)) return;
    e.preventDefault();
    openWindow(name);
  });
  // From another page, such as /#work. Then forget it, so a reload starts at the top as usual.
  const name = window.location.hash.slice(1);
  if (!names.includes(name)) return;
  history.replaceState(history.state, '', window.location.pathname + window.location.search);
  openWindow(name);
}

const openWindow = initHero(reducedMotion.matches);
initHeader();
initHurry();
initWindowLinks(openWindow);
initContact();

// For whoever looks under the hood
console.info('%cDesigned and built by Tushit Audi%c\n© 2026 tushitaudi.com. All rights reserved.', 'font: 700 15px system-ui; color: #e0232e', 'font: 12px system-ui');
