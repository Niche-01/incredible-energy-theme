/* Contact form enhancement (spec §7.4). The form posts natively without JS;
   this adds inline validation (blur + submit), aria-invalid, an error summary,
   focus on the first invalid field, a honeypot check, a 3-second timing trap,
   ?interest=business preselection and value restore after a failed post. */
(() => {
  const form = document.getElementById('ContactForm');
  if (!form) return;

  /* Success render: move focus to the confirmation so it is announced. */
  const ok = form.querySelector('[data-contact-success]');
  if (ok) {
    try { sessionStorage.removeItem('ie-contact'); } catch (e) {}
    setTimeout(() => ok.focus({ preventScroll: true }), 300);
    return;
  }
  const alert = form.querySelector('[data-form-error]');
  if (alert) setTimeout(() => alert.focus({ preventScroll: true }), 300);

  /* Our messages replace the browser's own; without this script the browser
     still enforces the required fields. */
  form.noValidate = true;
  const started = Date.now();
  const summary = form.querySelector('[data-error-summary]');
  const fast = form.querySelector('[data-fast-error]');
  const select = form.querySelector('[data-interest-select]');
  const fields = Array.from(form.querySelectorAll('[data-required]'));
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /* Restore what the visitor typed if Shopify returned an error. */
  if (alert) {
    try {
      const saved = JSON.parse(sessionStorage.getItem('ie-contact') || 'null');
      if (saved) Object.keys(saved).forEach((n) => { const el = form.elements[n]; if (el && !el.value) el.value = saved[n]; });
    } catch (e) {}
  }
  try { sessionStorage.removeItem('ie-contact'); } catch (e) {}

  /* Business-opportunity preselection: ?interest=business or a [data-interest] link. */
  const business = () => select && select.querySelector('[data-business]');
  const preselect = (focus) => {
    const opt = business(); if (!opt) return;
    select.value = opt.value;
    validate(select);
    if (focus) { const first = form.querySelector('#CF-first'); if (first) setTimeout(() => first.focus({ preventScroll: true }), 900); }
  };
  if (new URLSearchParams(location.search).get('interest') === 'business') preselect(false);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-interest="business"]');
    if (a && a.pathname === location.pathname) preselect(true);
  });

  function problem(el) {
    const v = (el.value || '').trim();
    if (!v) return 'required';
    if (el.hasAttribute('data-email') && !EMAIL.test(v)) return 'email';
    return '';
  }
  function validate(el) {
    const p = problem(el);
    const err = document.getElementById(el.id + '-err');
    el.setAttribute('aria-invalid', p ? 'true' : 'false');
    if (!p) el.removeAttribute('aria-invalid');
    if (err) err.hidden = !p;
    return !p;
  }
  fields.forEach((el) => {
    el.addEventListener('blur', () => { if (el.value || el.hasAttribute('aria-invalid')) validate(el); });
    el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') validate(el); });
    el.addEventListener('change', () => { if (el.tagName === 'SELECT') validate(el); });
  });

  /* Shopify's captcha has its own submit listener that ignores preventDefault
     and posts the form itself. So this runs first (window, capture phase) and
     ends the event completely when the form must not be sent. */
  const halt = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener('submit', (e) => {
    if (e.target !== form) return;
    const hp = form.querySelector('#CF-website');
    if (hp && hp.value) { halt(e); return; } /* bot */
    const bad = fields.filter((el) => !validate(el));
    if (bad.length) {
      halt(e);
      if (summary) summary.textContent = summary.dataset.msg || (window.IE && IE.t && IE.t.errorSummary) || 'Please check the fields marked below.';
      bad[0].focus();
      return;
    }
    if (Date.now() - started < 3000) {
      halt(e);
      if (fast) { fast.hidden = false; }
      return;
    }
    if (fast) fast.hidden = true;
    /* Keep a short-lived local copy so values survive an error round-trip. */
    try {
      const keep = {};
      ['contact[first_name]', 'contact[last_name]', 'contact[email]', 'contact[phone]', 'contact[area_of_interest]', 'contact[body]'].forEach((n) => { if (form.elements[n]) keep[n] = form.elements[n].value; });
      sessionStorage.setItem('ie-contact', JSON.stringify(keep));
    } catch (err) {}
    const btn = form.querySelector('.cform__submit');
    if (btn) btn.setAttribute('aria-busy', 'true');
  }, true);
})();
