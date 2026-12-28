/* Incredible Energy — ui.js. Interaction plumbing (no choreography):
   mobile drawer (focus trap, Esc, scroll lock, focus return), FAQ accordion,
   back to top, shop-link events for analytics.js. */
(() => {
  const root = document.documentElement;
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])';

  /* ---------------------------------------------------------- Drawer */
  function initDrawer(scope) {
    const burger = scope.querySelector('[data-drawer-toggle]');
    const drawer = scope.querySelector('[data-drawer]');
    const header = scope.querySelector('[data-header]');
    if (!burger || !drawer || burger.dataset.on) return;
    burger.dataset.on = '1';
    let lastFocus = null;
    const labelOpen = burger.dataset.labelOpen, labelClose = burger.dataset.labelClose;

    const lock = (on) => {
      root.classList.toggle('scroll-locked', on);
      const l = window.IEMotion && window.IEMotion.lenis;
      if (l) on ? l.stop() : l.start();
    };
    const trap = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      const items = [burger, ...drawer.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === burger);
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    const open = () => {
      lastFocus = document.activeElement;
      const r = burger.getBoundingClientRect();
      drawer.style.setProperty('--bx', `${r.left + r.width / 2}px`);
      drawer.style.setProperty('--by', `${r.top + r.height / 2}px`);
      drawer.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => drawer.classList.add('is-open')));
      burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', labelClose);
      header && header.classList.add('menu-open');
      header && header.classList.remove('is-hidden');
      lock(true);
      document.addEventListener('keydown', trap);
      setTimeout(() => { const f = drawer.querySelector(FOCUSABLE); f && f.focus(); }, 60);
    };
    const close = (returnFocus = true) => {
      drawer.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', labelOpen);
      header && header.classList.remove('menu-open');
      lock(false);
      document.removeEventListener('keydown', trap);
      const done = () => { if (!drawer.classList.contains('is-open')) drawer.hidden = true; };
      matchMedia('(prefers-reduced-motion: reduce)').matches ? done() : setTimeout(done, 650);
      if (returnFocus) (lastFocus && lastFocus.focus ? lastFocus : burger).focus();
    };
    burger.addEventListener('click', () => (burger.getAttribute('aria-expanded') === 'true' ? close() : open()));
    drawer.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (a) close(false);
      else if (e.target === drawer) close();
    });
    matchMedia('(min-width: 1024px)').addEventListener('change', (m) => { if (m.matches && burger.getAttribute('aria-expanded') === 'true') close(false); });
  }

  /* ---------------------------------------------------------- FAQ accordion */
  function initAccordions(scope) {
    scope.querySelectorAll('[data-accordion]').forEach((acc) => {
      if (acc.dataset.on) return; acc.dataset.on = '1';
      const single = acc.dataset.accordion === 'single';
      acc.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-accordion-trigger]');
        if (!btn || !acc.contains(btn)) return;
        const item = btn.closest('[data-accordion-item]');
        const willOpen = btn.getAttribute('aria-expanded') !== 'true';
        if (single && willOpen) {
          acc.querySelectorAll('[data-accordion-item].is-open').forEach((it) => {
            if (it === item) return;
            it.classList.remove('is-open');
            it.querySelector('[data-accordion-trigger]').setAttribute('aria-expanded', 'false');
          });
        }
        item.classList.toggle('is-open', willOpen);
        btn.setAttribute('aria-expanded', String(willOpen));
      });
    });
  }

  /* ---------------------------------------------------------- Back to top */
  function initTop(scope) {
    scope.querySelectorAll('[data-to-top]').forEach((b) => {
      if (b.dataset.on) return; b.dataset.on = '1';
      b.addEventListener('click', () => {
        const l = window.IEMotion && window.IEMotion.lenis;
        if (l) l.scrollTo(0, { duration: 1.6 }); else window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        const skip = document.querySelector('.skip-link');
        setTimeout(() => (document.querySelector('[data-header-logo]') || skip).closest('a').focus({ preventScroll: true }), 50);
      });
    });
  }

  /* ---------------------------------------------------------- Marquee pause
     One button stops the announcement and the outline words on Home.
     The choice lasts for the browser session. */
  const MQ_KEY = 'ie-marquee-paused';
  const store = {
    get() { try { return sessionStorage.getItem(MQ_KEY) === '1'; } catch (e) { return false; } },
    set(v) { try { v ? sessionStorage.setItem(MQ_KEY, '1') : sessionStorage.removeItem(MQ_KEY); } catch (e) { /* storage blocked: works for this page only */ } },
  };
  function initMarquee(scope) {
    scope.querySelectorAll('[data-marquee-toggle]').forEach((b) => {
      if (b.dataset.on) return; b.dataset.on = '1';
      const show = (paused) => {
        root.classList.toggle('marquee-paused', paused);
        b.setAttribute('aria-pressed', String(paused));
        b.setAttribute('aria-label', paused ? b.dataset.labelPlay : b.dataset.labelPause);
      };
      show(store.get());
      b.addEventListener('click', () => { const v = b.getAttribute('aria-pressed') !== 'true'; store.set(v); show(v); });
    });
  }

  /* ---------------------------------------------------------- Shop bar on phones
     Shown between the end of the hero and the start of the footer. */
  function initStickyShop() {
    const bar = document.querySelector('[data-sticky-shop]');
    const hero = document.querySelector('#MainContent > .shopify-section');
    const footer = document.querySelector('.site-footer');
    if (!bar || !hero || !footer || bar.dataset.on) return; bar.dataset.on = '1';
    let heroGone = false, footerIn = false;
    const show = () => {
      const on = heroGone && !footerIn;
      bar.classList.toggle('is-on', on);
      root.classList.toggle('has-sticky-shop', on);
    };
    new IntersectionObserver((es) => { const e = es[es.length - 1]; heroGone = !e.isIntersecting && e.boundingClientRect.bottom <= 0; show(); }).observe(hero);
    new IntersectionObserver((es) => { footerIn = es[es.length - 1].isIntersecting; show(); }).observe(footer);
  }

  /* ---------------------------------------------------------- Orbit diagram (L5)
     Hover or focus on a node or card highlights the matching arc and card. */
  function initOrbits(scope) {
    scope.querySelectorAll('[data-orbit]').forEach((root) => {
      if (root.dataset.on) return; root.dataset.on = '1';
      const set = (e) => { const k = e.target.closest && e.target.closest('[data-orbit-key]'); if (k && root.contains(k)) root.dataset.active = k.dataset.orbitKey; };
      const clear = () => { delete root.dataset.active; };
      root.addEventListener('pointerover', set);
      root.addEventListener('focusin', set);
      root.addEventListener('pointerleave', clear);
      root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) clear(); });

    });
  }

  /* ---------------------------------------------------------- Shop link events */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-shop-link]');
    if (!a) return;
    document.dispatchEvent(new CustomEvent('ie:shop-click', { detail: { page_path: location.pathname, cta_label: a.dataset.ctaLabel || '' } }));
  });

  const init = (scope) => { initDrawer(scope); initAccordions(scope); initTop(scope); initMarquee(scope); initOrbits(scope); };
  init(document);
  initStickyShop();
  document.addEventListener('shopify:section:load', (e) => init(e.target));
})();
