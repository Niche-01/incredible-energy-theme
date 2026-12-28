/* GA4 (spec §8.4). Loaded only when Theme settings > GA4 id is filled, and
   only sends after the visitor grants analytics consent through Shopify's
   Customer Privacy API. Events: shop_click {page_path, cta_label} and
   generate_lead on a confirmed contact success render. No form content,
   no health data, outbound clicks are never counted as sales. */
(() => {
  const id = window.IE_GA4;
  if (!id || !/^G-[A-Z0-9]+$/i.test(id)) return;
  let ready = false;
  const queue = [];

  function boot() {
    if (ready) return; ready = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true });
    const s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(s);
    queue.splice(0).forEach((e) => window.gtag('event', e[0], e[1]));
  }
  const send = (name, params) => { if (ready) window.gtag('event', name, params); else queue.push([name, params]); };

  function allowed() {
    const cp = window.Shopify && window.Shopify.customerPrivacy;
    return !!(cp && typeof cp.analyticsProcessingAllowed === 'function' && cp.analyticsProcessingAllowed());
  }
  function check() { if (allowed()) boot(); }

  /* Load Shopify's consent API, then decide; listen for later changes. */
  if (window.Shopify && typeof window.Shopify.loadFeatures === 'function') {
    window.Shopify.loadFeatures([{ name: 'consent-tracking-api', version: '0.1' }], (err) => { if (!err) check(); });
  } else { check(); }
  document.addEventListener('visitorConsentCollected', check);

  document.addEventListener('ie:shop-click', (e) => {
    if (!allowed()) return;
    send('shop_click', { page_path: e.detail.page_path, cta_label: e.detail.cta_label });
  });
  if (document.querySelector('[data-contact-success]')) {
    let sent = false;
    const fire = () => { if (sent || !allowed()) return; sent = true; check(); send('generate_lead', { page_path: location.pathname }); };
    document.addEventListener('visitorConsentCollected', fire);
    setTimeout(fire, 1500);
  }
})();
