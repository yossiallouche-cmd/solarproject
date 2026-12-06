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
