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
