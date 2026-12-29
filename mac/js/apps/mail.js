/* © 2026 Tushit Audi, tushitaudi.com. All rights reserved. */
/* Mail: a message to me. Sending opens the visitor's own mail app with it. */

import '../../css/mail.css';
import { h, isPhone, symbol } from '../kit.js';
import { me } from '../content.js';
import { toolbar } from '../windows.js';

const starts = (name) => ({ subject: `About ${name}`, text: `Hi, I saw ${name} on your website and I'd like to know more about it.` });

export function build(win, what) {
  const subject = h('input', { type: 'text', 'aria-label': 'Subject', maxlength: '200' });
  const text = h('textarea', { class: 'scrolls', 'aria-label': 'Message', placeholder: `Hi ${me.first},\n\n`, maxlength: '5000' });
  const send = h('button', { type: 'submit', 'aria-label': 'Send', title: 'Send', disabled: true }, symbol('paperplane'));
  const title = h('div', { class: 'toolbar-title' });
  const check = () => { send.disabled = !subject.value.trim() || !text.value.trim(); title.textContent = subject.value.trim() || 'New Message'; };
  for (const field of [subject, text]) field.addEventListener('input', check);

  const form = h('form', { class: 'main', 'aria-label': `Write to ${me.name}`, on: {
    submit: (e) => {
      e.preventDefault();
      if (send.disabled) return;
      // Through the top page, because we're inside a frame
      const link = h('a', { target: '_top', hidden: true, href: `mailto:${me.email}?subject=${encodeURIComponent(subject.value)}&body=${encodeURIComponent(text.value.replace(/\r?\n/g, '\r\n'))}` });
      document.body.append(link);
      link.click();
      link.remove();
    },
    keydown: (e) => {
      if (e.key !== 'Enter' || (!e.metaKey && !e.ctrlKey && e.target !== subject)) return;
      e.preventDefault();
      if (e.target === subject && !e.metaKey && !e.ctrlKey) text.focus(); else form.requestSubmit();
    },
  } },
    toolbar({ title, right: [h('div', { class: 'pill' }, send)] }),
    h('div', { class: 'mail-row' }, h('span', { text: 'To:' }), h('span', { class: 'mail-to', text: me.name, title: me.email })),
    h('label', { class: 'mail-row' }, h('span', { text: 'Subject:' }), subject),
    text,
    h('p', { class: 'mail-foot', text: 'Sending opens your mail app with this message ready to go.' }));
  win.body.append(form);

  /** Starts the message about a project, unless they've written something of their own. */
  let begun = { subject: '', text: '' };
  const show = (name) => {
    if (!name || subject.value !== begun.subject || text.value !== begun.text) return;
    begun = starts(name);
    subject.value = begun.subject;
    text.value = begun.text;
    check();
  };
  check();
  show(what);
  if (!isPhone()) subject.focus({ preventScroll: true });
  return { show };
}
