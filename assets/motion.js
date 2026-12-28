/* Incredible Energy — motion.js. The ONE file that owns choreography.
   Sections only carry data- attributes:
     data-reveal[=left|right|scale|fade|clip]  data-stagger  data-split
     data-count  data-draw  data-scrub-line  data-pin  data-parallax
     data-parallax-layer  data-magnetic  data-tilt  data-pointer-follow
   Re-inits on shopify:section:load so the theme editor works. */
(() => {
  const prefersReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = matchMedia('(max-width: 768px)').matches;
  const isLowPower = (navigator.hardwareConcurrency || 8) <= 4 || !!(navigator.connection && navigator.connection.saveData);

  const root = document.documentElement;
  const cfg = window.IE || {};
  const fine = matchMedia('(pointer: fine)').matches && !isMobile;
  const reduceIntensity = isMobile || isLowPower || !!cfg.calm;
  let hasGSAP = false; // becomes true once loadGSAP() has both files, wide screens only
  if (isLowPower) root.classList.add('calm');

  const M = (window.IEMotion = { enabled: !prefersReduced, reduceIntensity, isMobile, isLowPower, fine, gsap: hasGSAP });

  /* Reduced motion: final state everywhere, no Lenis, no canvas, no loops. */
  if (prefersReduced) {
    root.classList.add('motion-off');
    document.querySelectorAll('[data-reveal],[data-stagger],[data-split],.wave-divider,[data-in]').forEach((el) => el.classList.add('is-in'));
    return;
  }

  /* ------------------------------------------------ GSAP, wide screens only
     Below 769px neither file is requested and every caller takes its CSS or
     rAF fallback. withGSAP(cb) runs cb once GSAP is ready or known to be off. */
  const wide = matchMedia('(min-width: 769px)');
  let gsapState = 'idle'; // idle | loading | ready | off | failed
  const waiting = [];
  function settleGSAP(state) {
    gsapState = state;
    hasGSAP = M.gsap = state === 'ready';
    if (hasGSAP) gsap.registerPlugin(ScrollTrigger);
    waiting.splice(0).forEach((cb) => cb());
  }
  /* Runs cb once the page has loaded and the browser is idle, or at the first
     sign of use, so GSAP's set-up and measuring stay out of the page load. */
  function afterLoad(cb) {
    const wake = ['wheel', 'scroll', 'pointerdown', 'touchstart', 'keydown'];
    let done = false;
    const go = () => { if (done) return; done = true; wake.forEach((e) => removeEventListener(e, go, true)); cb(); };
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 200));
    wake.forEach((e) => addEventListener(e, go, { passive: true, capture: true }));
    if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
  }
  function withGSAP(cb) {
    if (gsapState === 'off' && wide.matches) gsapState = 'idle'; // widened since (theme editor)
    if (gsapState === 'ready' || gsapState === 'off' || gsapState === 'failed') { cb(); return; }
    waiting.push(cb);
    if (gsapState === 'loading') return;
    if (!wide.matches || !Array.isArray(cfg.gsap)) { settleGSAP('off'); return; }
    gsapState = 'loading';
    afterLoad(() => cfg.gsap.forEach((src, i) => {
      const s = document.createElement('script');
      s.src = src; s.async = false; // keeps the order: core first, then the plugin
      if (i === cfg.gsap.length - 1) s.onload = () => settleGSAP(window.gsap && window.ScrollTrigger ? 'ready' : 'failed');
      s.onerror = () => { if (gsapState === 'loading') settleGSAP('failed'); };
      document.head.appendChild(s);
    }));
  }
  const durScale = reduceIntensity ? 0.8 : 1;

  /* ------------------------------------------------ Lenis smooth scroll
     Mouse and trackpad only. Touch screens keep native scrolling, so phones
     never download it and nothing runs per frame while the page is still. */
  let lenis = null;
  function startLenis() {
    if (lenis || !window.Lenis) return;
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    M.lenis = lenis;
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href*="#"]');
      if (!a || a.target === '_blank') return;
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash || url.hash === '#') return;
      const t = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!t) return;
      e.preventDefault();
      /* Lenis already leaves the scroll-margin-top gap (critical.css) */
      lenis.scrollTo(t, { duration: 1.4, onComplete: () => { t.focus({ preventScroll: true }); } });
      history.replaceState(null, '', url.hash);
    });
  }
  function loadLenis() {
    if (!hasGSAP || !cfg.smooth || !cfg.lenis || cfg.designMode || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const s = document.createElement('script');
    s.src = cfg.lenis; s.onload = startLenis;
    document.head.appendChild(s);
  }

  /* ------------------------------------------------ Reveal observer */
  const pending = new Set();
  function reveal(el) {
    if (el._clipKids) el._clipKids.forEach((k) => k.classList.add('is-in'));
    if (!el._clipKids || el.matches('[data-reveal],[data-stagger],[data-split],.wave-divider,[data-in]')) el.classList.add('is-in');
    io.unobserve(el);
    pending.delete(el);
    if (el.hasAttribute('data-count')) countUp(el);
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      /* Also reveal anything already above the viewport (a fast jump or an
         anchor link skipped it), so nothing is left hidden behind the reader. */
      if (!e.isIntersecting && e.boundingClientRect.bottom > 0) return;
      reveal(e.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  /* A jump straight past an element never changes its intersection state,
     so after scrolling settles, sweep anything left above the viewport. */
  let sweepT = 0;
  const sweepPassed = () => { const lim = innerHeight * 0.9; pending.forEach((el) => { if (el.getBoundingClientRect().top < lim) reveal(el); }); };
  addEventListener('scroll', () => { clearTimeout(sweepT); sweepT = setTimeout(sweepPassed, 140); }, { passive: true });
  /* Keyboard focus never lands on something still fading in. */
  document.addEventListener('focusin', (e) => {
    for (let a = e.target; a && a !== document.body; a = a.parentElement) {
      if (pending.has(a)) { a.classList.add('is-in-now'); reveal(a); }
      if (a._clipKids) reveal(a);
    }
  });

  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { countUp(e.target); countIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -40% 0px' }); // fires at ~60% viewport (spec A3)

  function initReveals(scope) {
    scope.querySelectorAll('[data-stagger]').forEach((el) => {
      Array.from(el.children).forEach((c, i) => c.style.setProperty('--i', i));
    });
    scope.querySelectorAll('[data-reveal],[data-stagger],[data-split],.wave-divider,[data-in]').forEach((el) => {
      if (el.classList.contains('is-in')) return;
      /* A clip-path reveal has a zero intersection box until revealed, so
         its parent is observed instead and passes the state down. */
      if (el.dataset.reveal === 'clip' && el.parentElement) {
        const host = el.parentElement;
        (host._clipKids = host._clipKids || new Set()).add(el);
        io.observe(host); pending.add(host);
        return;
      }
      io.observe(el); pending.add(el);
    });
    scope.querySelectorAll('[data-count]').forEach((el) => { if (!el.dataset.counted) countIO.observe(el); });
  }

  /* ------------------------------------------------ Count up (once) */
  function countUp(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = '1';
    const end = parseFloat(el.dataset.count);
    const suffix = el.dataset.countSuffix || '';
    const from = parseFloat(el.dataset.countFrom || 0);
    if (isNaN(end)) return;
    withGSAP(() => {
      if (!hasGSAP) { el.textContent = end + suffix; return; }
      const o = { v: from };
      gsap.to(o, {
        v: end, duration: 2 * durScale, ease: 'power3.out',
        onUpdate: () => { el.textContent = Math.round(o.v) + suffix; },
        onComplete: () => { el.textContent = end + suffix; },
      });
    });
  }

  /* ------------------------------------------------ Scroll-linked lines */
  /* Without GSAP: the line draws itself (CSS transition) and each step lights
     up when it comes into view. */
  const lineIO = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting && e.boundingClientRect.bottom > 0) return;
    lineIO.unobserve(e.target);
    if (e.target.matches('[data-step]')) e.target.classList.add('is-lit');
    else e.target.querySelectorAll('[data-draw]').forEach((p) => p.classList.add('is-in'));
  }), { rootMargin: '0px 0px -25% 0px' });
  function initScrub(scope) {
    if (!hasGSAP) {
      scope.querySelectorAll('[data-scrub-line]').forEach((el) => el.classList.add('is-in'));
      scope.querySelectorAll('[data-step]').forEach((el) => lineIO.observe(el));
      scope.querySelectorAll('[data-draw]').forEach((p) => lineIO.observe(p.closest('[data-scrub-host]') || p.closest('section') || p));
      return;
    }
    scope.querySelectorAll('[data-scrub-line]').forEach((el) => {
      const axis = el.dataset.scrubLine === 'y' ? 'scaleY' : 'scaleX';
      const host = el.closest('[data-scrub-host]') || el.closest('section') || el;
      const steps = host.querySelectorAll('[data-step]');
      gsap.fromTo(el, { [axis]: 0 }, {
        [axis]: 1, ease: 'none',
        scrollTrigger: {
          trigger: host, start: 'top 75%', end: 'bottom 65%', scrub: 0.6,
          onUpdate: (st) => {
            steps.forEach((s, i) => s.classList.toggle('is-lit', st.progress >= (i / Math.max(steps.length - 1, 1)) - 0.02));
          },
        },
      });
    });
    scope.querySelectorAll('[data-draw]').forEach((path) => {
      const host = path.closest('[data-scrub-host]') || path.closest('section');
      gsap.fromTo(path, { strokeDashoffset: 1 }, {
        strokeDashoffset: 0, ease: 'none',
        scrollTrigger: { trigger: host, start: 'top 70%', end: 'bottom 70%', scrub: 0.8 },
      });
    });
  }

  /* ------------------------------------------------ Horizontal pin (Home S4) */
  let mm = null;
  function initPin(scope) {
    if (!hasGSAP) return;
    scope.querySelectorAll('[data-pin]').forEach((wrap) => {
      const track = wrap.querySelector('[data-pin-track]');
      const dots = wrap.querySelectorAll('[data-pin-dot]');
      if (!track) return;
      mm = mm || gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        wrap.classList.add('is-pinned');
        const distance = () => Math.max(0, track.scrollWidth - track.clientWidth);
        const tween = gsap.to(track, {
          x: () => -distance(), ease: 'none',
          scrollTrigger: {
            trigger: wrap, start: 'top top', end: () => '+=' + distance(), pin: true, scrub: 1,
            invalidateOnRefresh: true, anticipatePin: 1,
            onUpdate: (st) => {
              const n = dots.length;
              const idx = Math.min(n - 1, Math.floor(st.progress * n));
              dots.forEach((d, i) => { d.classList.toggle('is-on', i <= idx); d.classList.toggle('is-current', i === idx); });
            },
          },
        });
        return () => { wrap.classList.remove('is-pinned'); tween.scrollTrigger && tween.scrollTrigger.kill(); gsap.set(track, { clearProps: 'transform' }); };
      });
    });
  }

  /* ------------------------------------------------ Parallax (desktop only) */
  function initParallax(scope) {
    if (!hasGSAP || reduceIntensity) return;
    scope.querySelectorAll('[data-parallax]').forEach((el) => {
      const amt = parseFloat(el.dataset.parallax) || 0.15;
      gsap.fromTo(el, { yPercent: amt * 40 }, {
        yPercent: -amt * 40, ease: 'none',
        scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: true },
      });
    });
  }

  /* ------------------------------------------------ Pointer effects (desktop) */
  const magnets = new Set();
  const magIO = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? magnets.add(e.target) : magnets.delete(e.target))));
  function initPointer(scope) {
    if (!fine) return;
    scope.querySelectorAll('[data-magnetic]').forEach((b) => magIO.observe(b));
    if (!reduceIntensity) {
      scope.querySelectorAll('[data-tilt]').forEach((card) => {
        if (card.dataset.tiltOn) return; card.dataset.tiltOn = '1';
        const glow = card.querySelector('.card__glow');
        card.addEventListener('pointermove', (e) => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform = `perspective(900px) rotateX(${(-py * 12).toFixed(2)}deg) rotateY(${(px * 12).toFixed(2)}deg)`;
          if (glow) { glow.style.setProperty('--gx', `${e.clientX - r.left}px`); glow.style.setProperty('--gy', `${e.clientY - r.top}px`); }
        });
        card.addEventListener('pointerleave', () => { card.style.transform = ''; });
      });
    }
    scope.querySelectorAll('[data-pointer-follow]').forEach((el) => {
      const host = el.closest('section'); if (!host || el.dataset.pfOn) return; el.dataset.pfOn = '1';
      const amt = parseFloat(el.dataset.pointerFollow) || 10;
      host.addEventListener('pointermove', (e) => {
        const r = host.getBoundingClientRect();
        el.style.setProperty('--fx', `${(((e.clientX - r.left) / r.width) - 0.5) * amt * 2}px`);
        el.style.setProperty('--fy', `${(((e.clientY - r.top) / r.height) - 0.5) * amt * 2}px`);
      });
      host.addEventListener('pointerleave', () => { el.style.setProperty('--fx', '0px'); el.style.setProperty('--fy', '0px'); });
    });
    if (!reduceIntensity) {
      scope.querySelectorAll('[data-parallax-layer]').forEach((el) => {
        const host = el.closest('section'); if (!host || el.dataset.plOn) return; el.dataset.plOn = '1';
        host.addEventListener('pointermove', (e) => {
          const r = host.getBoundingClientRect();
          el.style.setProperty('--px', `${(((e.clientX - r.left) / r.width) - 0.5) * 24}px`);
          el.style.setProperty('--py', `${(((e.clientY - r.top) / r.height) - 0.5) * 24}px`);
        });
      });
    }
  }

  /* One rAF loop for magnets + cursor photon. */
  const cursor = document.querySelector('.cursor-photon');
  const useCursor = fine && cfg.cursor && cursor && !reduceIntensity;
  const pt = { x: -999, y: -999 }, cp = { x: -999, y: -999 };
  let raf = 0, idleFrames = 0;
  function loop() {
    raf = 0;
    magnets.forEach((b) => {
      const r = b.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = pt.x - cx, dy = pt.y - cy;
      const inside = Math.abs(dx) < r.width / 2 + 40 && Math.abs(dy) < r.height / 2 + 40;
      b.style.setProperty('--mx', inside ? `${(dx * 0.18).toFixed(1)}px` : '0px');
      b.style.setProperty('--my', inside ? `${(dy * 0.28).toFixed(1)}px` : '0px');
    });
    if (useCursor) {
      cp.x += (pt.x - cp.x) * 0.12; cp.y += (pt.y - cp.y) * 0.12;
      cursor.style.transform = `translate3d(${cp.x.toFixed(1)}px, ${cp.y.toFixed(1)}px, 0)`;
      if (Math.abs(pt.x - cp.x) + Math.abs(pt.y - cp.y) > 0.5) idleFrames = 0; else idleFrames++;
      if (idleFrames < 3) raf = requestAnimationFrame(loop);
    }
  }
  if (fine) {
    document.addEventListener('pointermove', (e) => {
      pt.x = e.clientX; pt.y = e.clientY; idleFrames = 0;
      if (useCursor) {
        cursor.classList.add('is-on');
        const t = e.target instanceof Element ? e.target : null;
        cursor.classList.toggle('is-link', !!(t && t.closest('a, button, [role="button"], summary, label')));
        cursor.classList.toggle('is-dark', !!(t && t.closest('.theme-night, .theme-glow, .site-footer')));
      }
      if (!raf) raf = requestAnimationFrame(loop);
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor && cursor.classList.remove('is-on'));
  }

  /* ------------------------------------------------ Header + scroll beam */
  function initScrollChrome() {
    const header = document.querySelector('[data-header]');
    const beam = document.querySelector('.scroll-beam');
    const cssBeam = CSS.supports('animation-timeline: scroll()');
    let lastY = 0;
    const update = (y, max) => {
      if (header) {
        header.classList.toggle('is-scrolled', y > 40);
        /* Direction only: down hides it and it stays hidden when scrolling
           stops; only scrolling up (or reaching the top) brings it back. */
        if (y <= 40) header.classList.remove('is-hidden');
        if (Math.abs(y - lastY) > 4) {
          if (y < lastY) header.classList.remove('is-hidden');
          else if (y > 320 && !header.classList.contains('menu-open')) header.classList.add('is-hidden');
          lastY = y;
        }
      }
      if (beam && !cssBeam) beam.style.transform = `scaleX(${max > 0 ? (y / max).toFixed(4) : 0})`;
    };
    if (hasGSAP) {
      ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (st) => update(st.scroll(), ScrollTrigger.maxScroll(window)) });
    } else {
      let q = 0;
      addEventListener('scroll', () => { if (q) return; q = requestAnimationFrame(() => { q = 0; update(scrollY, document.documentElement.scrollHeight - innerHeight); }); }, { passive: true });
    }
  }

  /* ------------------------------------------------ Photon field (hero canvas) */
  function loadPhotonField() {
    /* Phones and the calm setting get still CSS dots (section-hero-home.css); the
       script is never requested. Low-power desktops keep the lighter canvas. */
    if (isMobile || cfg.calm) { document.querySelectorAll('[data-photon-field]').forEach((c) => c.classList.add('is-still')); return; }
    if (!document.querySelector('[data-photon-field]') || !cfg.photonField || window.IEPhotonField) return;
    const go = () => { const s = document.createElement('script'); s.src = cfg.photonField; s.defer = true; document.head.appendChild(s); };
    const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2500 }) : setTimeout(go, 600));
    if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
  }

  /* ------------------------------------------------ Section lifecycle */
  function initSection(scope) {
    initReveals(scope);
    initPointer(scope);
    withGSAP(() => { initScrub(scope); initPin(scope); initParallax(scope); });
  }
  M.initSection = initSection;

  initSection(document);
  loadPhotonField();
  withGSAP(() => {
    initScrollChrome();
    loadLenis();
    /* ScrollTrigger refreshes itself on load; only late fonts need another. */
    if (hasGSAP && document.fonts && document.fonts.status === 'loading') document.fonts.ready.then(() => { if (document.readyState === 'complete') ScrollTrigger.refresh(); });
  });

  document.addEventListener('shopify:section:load', (e) => {
    initSection(e.target);
    loadPhotonField();
    withGSAP(() => { if (hasGSAP) ScrollTrigger.refresh(); });
  });
  document.addEventListener('shopify:section:unload', (e) => {
    if (!hasGSAP) return;
    ScrollTrigger.getAll().forEach((t) => { if (t.trigger && e.target.contains(t.trigger)) t.kill(true); });
  });
  document.addEventListener('shopify:section:select', (e) => { e.target.querySelectorAll('[data-reveal],[data-stagger],[data-split]').forEach((el) => el.classList.add('is-in')); });
})();
