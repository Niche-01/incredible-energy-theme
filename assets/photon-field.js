/* Incredible Energy — photon-field.js. The ONLY canvas on the site (spec §6.2,
   §13.6): light particles drifting in a slow orbital vector field around the
   hero mark. 140 particles, 45 on low-power desktops, DPR capped at 1.5, paused
   offscreen and when the tab is hidden. Loaded after `load` on idle by
   motion.js, never on phones or in calm mode (still CSS
   dots there), never under reduced motion, never the LCP element. */
(() => {
  if (window.IEPhotonField) return;
  window.IEPhotonField = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const M = window.IEMotion || {};
  const css = getComputedStyle(document.documentElement);
  const rgb = (name) => css.getPropertyValue(name).trim() || '255, 255, 255';
  const COLORS = [rgb('--orchid-rgb'), rgb('--fuchsia-rgb'), rgb('--white-rgb'), rgb('--orchid-rgb')];

  const sprites = COLORS.map((c) => {
    const s = document.createElement('canvas'); s.width = s.height = 32;
    const g = s.getContext('2d');
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, `rgba(${c}, 1)`); grd.addColorStop(0.25, `rgba(${c}, .55)`); grd.addColorStop(1, `rgba(${c}, 0)`);
    g.fillStyle = grd; g.fillRect(0, 0, 32, 32);
    return s;
  });

  function field(canvas) {
    const ctx = canvas.getContext('2d');
    const host = canvas.closest('section') || canvas.parentElement;
    const N = M.reduceIntensity ? 45 : 140;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let W = 0, H = 0, cx = 0, cy = 0, ps = [], running = false, visible = true, last = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      W = Math.max(1, r.width); H = Math.max(1, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const anchor = host.querySelector('[data-photon-anchor]');
      if (anchor) {
        const a = anchor.getBoundingClientRect(), c = canvas.getBoundingClientRect();
        cx = a.left + a.width / 2 - c.left; cy = a.top + a.height / 2 - c.top;
      } else { cx = W * 0.7; cy = H * 0.5; }
    };
    const spawn = (p, fresh) => {
      const ang = Math.random() * Math.PI * 2;
      const rad = (fresh ? 0.15 + Math.random() * 0.85 : 0.75 + Math.random() * 0.35) * Math.max(W, H) * 0.62;
      p.x = cx + Math.cos(ang) * rad; p.y = cy + Math.sin(ang) * rad * 0.62;
      p.s = 4 + Math.random() * 9; p.k = Math.floor(Math.random() * sprites.length);
      p.v = 0.18 + Math.random() * 0.4; p.tw = Math.random() * Math.PI * 2; p.life = 0;
      return p;
    };
    const init = () => { resize(); ps = Array.from({ length: N }, () => spawn({}, true)); };

    const step = (t) => {
      if (!running) return;
      requestAnimationFrame(step);
      const dt = Math.min(48, t - (last || t)); last = t;
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter';
      const R = Math.max(W, H) * 0.7;
      for (const p of ps) {
        const dx = p.x - cx, dy = (p.y - cy) / 0.62;
        const r = Math.hypot(dx, dy) || 1;
        // tangential orbit + gentle breathing in/out
        const sp = p.v * (0.6 + 120 / (r + 60)) * dt * 0.06;
        const breathe = Math.sin(t * 0.0004 + p.tw) * 0.15;
        p.x += (-dy / r) * sp * 1.0 + (dx / r) * breathe * dt * 0.02;
        p.y += ((dx / r) * sp + (dy / r) * breathe * dt * 0.02) * 0.62;
        p.life += dt;
        if (r > R || r < 24) spawn(p, false);
        const a = Math.min(1, p.life / 900) * (0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.0016 + p.tw)));
        ctx.globalAlpha = a;
        ctx.drawImage(sprites[p.k], p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      }
      ctx.globalAlpha = 1;
    };
    const play = () => { if (running || !visible || document.hidden) return; running = true; last = 0; requestAnimationFrame(step); };
    const stop = () => { running = false; };

    init();
    canvas.classList.add('is-live');
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; visible ? play() : stop(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : play()));
    let rq = 0;
    new ResizeObserver(() => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => { const old = ps; resize(); if (!old.length) init(); }); }).observe(canvas);
    play();
  }

  const boot = (scope) => scope.querySelectorAll('canvas[data-photon-field]:not(.is-live)').forEach(field);
  boot(document);
  document.addEventListener('shopify:section:load', (e) => boot(e.target));
})();
