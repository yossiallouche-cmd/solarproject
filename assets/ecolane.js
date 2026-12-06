// Ecolane : onglets des sélections et vérification du code postal.
document.addEventListener('click', (e) => {
  const tab = e.target.closest('.eco-tab');
  if (!tab) return;
  const root = tab.closest('[data-eco-tabs]');
  root.querySelectorAll('.eco-tab').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
  root.querySelectorAll('[role="tabpanel"]').forEach((p) => { p.hidden = p.id !== tab.getAttribute('aria-controls'); });
});
document.addEventListener('submit', (e) => {
  const form = e.target.closest('.eco-cp');
  if (!form) return;
  e.preventDefault();
  const out = form.querySelector('output');
  const cp = form.querySelector('input').value.trim();
  if (!/^\d{5}$/.test(cp)) { out.textContent = form.dataset.invalid; return; }
  const dep = cp.startsWith('97') || cp.startsWith('98') ? cp.slice(0, 3) : cp.slice(0, 2);
  const list = (form.dataset.zones || '').split(/[\s,;]+/).filter(Boolean);
  const metro = !/^9[78]/.test(cp);
  const ok = list.length ? list.includes(dep) : metro;
  out.textContent = ok ? form.dataset.yes : form.dataset.no;
});
// Pages univers : tant que le modèle de page n'est pas attribué à la collection dans l'administration,
// les liens vers les collections listées dans les réglages du thème ouvrent la page univers (?view=).
(() => {
  const list = window.EcolaneUnivers || [];
  const fix = (a) => {
    const href = a.getAttribute('href');
    if (!href || !href.includes('/collections/')) return;
    let u;
    try { u = new URL(href, location.origin); } catch (e) { return; }
    if (u.origin !== location.origin || u.searchParams.has('view')) return;
    const m = u.pathname.match(/\/collections\/([^/]+)\/?$/);
    if (!m || !list.includes(m[1])) return;
    u.searchParams.set('view', m[1]);
    a.setAttribute('href', u.pathname + u.search + u.hash);
  };
  if (list.length) {
    document.querySelectorAll('a[href*="/collections/"]').forEach(fix);
    document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href*="/collections/"]'); if (a) fix(a); }, true);
  }
  // Filtres, tri et pagination gardent la page univers ouverte.
  const view = new URLSearchParams(location.search).get('view');
  if (view) document.addEventListener('facet:update', (e) => { if (e.detail && e.detail.url) e.detail.url.searchParams.set('view', view); }, true);
})();

// Panier : une prestation rattachée à un produit (installation) suit sa quantité et disparaît avec lui.
// Shopify retire déjà la ligne imbriquée quand son produit est supprimé ; ce contrôle couvre les quantités.
(() => {
  let busy = false;
  const sync = async (cart) => {
    if (busy || !cart || !Array.isArray(cart.items)) return;
    for (const line of cart.items) {
      const parentId = line.properties && line.properties._ecolane_parent;
      if (!parentId) continue;
      const want = cart.items
        .filter((x) => String(x.variant_id) === String(parentId) && x.properties && x.properties._ecolane_pose === '1')
        .reduce((n, x) => n + x.quantity, 0);
      const have = cart.items.filter((x) => x.properties && x.properties._ecolane_parent === parentId).reduce((n, x) => n + x.quantity, 0);
      if (have === want) continue;
      busy = true;
      try {
        const root = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';
        await fetch(root + 'cart/change.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: line.key, quantity: Math.max(0, line.quantity + want - have) }) });
        if (document.querySelector('.shopify-section--main-cart')) window.location.reload(); else document.dispatchEvent(new CustomEvent('cart:refresh'));
      } catch (e) { /* le panier reste tel quel */ }
      busy = false;
      return;
    }
  };
  document.addEventListener('cart:change', (e) => sync(e.detail && e.detail.cart));
  if (/\/cart\/?$/.test(location.pathname)) fetch(((window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/') + 'cart.js').then((r) => r.json()).then(sync).catch(() => {});
})();
// Galerie produit : compteur de photographies.
document.querySelectorAll('[data-eco-gal-count]').forEach((el) => {
  const carousel = document.getElementById(el.dataset.ecoGalCount);
  if (carousel) carousel.addEventListener('carousel:change', (e) => { el.querySelector('b').textContent = e.detail.index + 1; });
});
