/* Incredible Energy — ambient.js. Only pauses/resumes ambient layers
   (spec §6.2): every section's CSS loops are paused while it is offscreen,
   and everything pauses while the tab is hidden. */
(() => {
  const root = document.documentElement;
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((e) => e.target.classList.toggle('is-offscreen', !e.isIntersecting));
      }, { rootMargin: '100px 0px' })
    : null;
  const watch = (scope) => {
    if (!io) return;
    scope.querySelectorAll('.sec, .announce, [data-ambient-host]').forEach((el) => io.observe(el));
  };
  watch(document);
  document.addEventListener('shopify:section:load', (e) => watch(e.target));
  document.addEventListener('visibilitychange', () => root.classList.toggle('is-hidden', document.hidden));
})();
