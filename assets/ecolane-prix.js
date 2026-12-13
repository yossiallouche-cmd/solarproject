/*
 * Ecolane — parcours « Découvrir mon prix ».
 * Ouvre l'interface plein écran depuis tout lien vers #mon-prix, pose les questions puis affiche le catalogue
 * aux prix personnalisés. Deux présentations : « simple » (un écran, puis les revenus par tranches, sans rien saisir)
 * ou « etapes » (une question par écran, revenu saisi). Le revenu n'est jamais conservé : seul le profil qui en
 * découle l'est pendant la visite (stockage de session), jamais dans l'adresse de la page ni dans un cookie.
 * Le calcul sert à l'affichage : avant toute vente, le prix sera recalculé côté serveur avec le même moteur.
 */
(() => {
  const KEY = 'ecolane-prix';
  const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.'));
  let ui = null;

  function setup(dlg) {
    if (!dlg || dlg.dataset.pxReady || !window.EcolaneCEE) return null;
    dlg.dataset.pxReady = '1';
    const CEE = window.EcolaneCEE;
    const cfg = JSON.parse(dlg.querySelector('[data-px-config]').textContent);
    const regles = CEE.REGLES[cfg.regles];
    const taux = { precarite: num(cfg.taux.precarite) || 0, classique: num(cfg.taux.classique) || 0 };
    const $ = (s) => dlg.querySelector(s), $$ = (s) => [...dlg.querySelectorAll(s)];
    const steps = $$('[data-px-step]');
    const err = (k, m) => { const e = $('[data-px-err="' + k + '"]'); if (e) e.textContent = m || ''; };
    let st = { logement: { type: 'maison', principale: true, ancien: true }, personnes: 1 };
    const simple = !!$('[data-px-step="simple"]');
    const premier = simple ? 'simple' : 'adresse';
    let cur = premier, offres = null, marque = '', cible = '', timer, ctl;

    const ordre = () => simple ? ['simple', 'revenus', 'offres'] : ['adresse', 'chauffage', 'logement', 'foyer', 'offres'];
    const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
    const garde0 = load();
    if (garde0 && garde0.adresse) st = Object.assign(st, garde0);
    const profil = () => !!(st.categorie && st.adresse && st.logement && st.logement.surface > 0);

    function show(step) {
      if (ordre().indexOf(step) < 0) step = premier;
      cur = step;
      steps.forEach((el) => { el.hidden = el.dataset.pxStep !== step; });
      const o = ordre(), i = o.indexOf(step);
      $('[data-px-prog]').style.width = Math.round((i / (o.length - 1)) * 100) + '%';
      $('[data-px-back]').hidden = i <= 0 || step === 'offres';
      dlg.toggleAttribute('data-wide', step === 'offres');
      $('[data-px-main]').scrollTop = 0;
      const el = steps.find((x) => x.dataset.pxStep === step);
      const first = step === 'adresse' ? $('[data-px-adresse]') : el.querySelector('h2');
      if (first && dlg.open) first.focus({ preventScroll: true });
      if (step === 'revenus') peindreRevenus();
      if (step === 'offres') montrerOffres();
    }
    const next = () => { const o = ordre(); show(o[Math.min(o.indexOf(cur) + 1, o.length - 1)]); };
    const back = () => { const o = ordre(), i = o.indexOf(cur); if (i > 0) show(o[i - 1]); };
    const pick = (sel, attr, val) => $$(sel).forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)));

    // Écran 1 · adresse
    const champ = $('[data-px-adresse]'), sugg = $('[data-px-sugg]');
    async function chercher(q) {
      if (ctl) ctl.abort();
      ctl = new AbortController();
      try {
        const u = new URL(cfg.geo);
        u.searchParams.set('q', q); u.searchParams.set('limit', '5'); u.searchParams.set('autocomplete', '1');
        const r = await fetch(u, { signal: ctl.signal });
        if (!r.ok) throw new Error('recherche');
        const d = await r.json();
        sugg.innerHTML = '';
        (d.features || []).forEach((f) => {
          const p = f.properties || {};
          if (!p.label || !p.postcode) return;
          const li = document.createElement('li'), b = document.createElement('button');
          b.type = 'button'; b.textContent = p.label; b.dataset.cp = p.postcode;
          li.appendChild(b); sugg.appendChild(li);
        });
        err('adresse', '');
      } catch (e) {
        if (e && e.name === 'AbortError') return;
        sugg.innerHTML = ''; err('adresse', cfg.t.adresse_err); $('[data-px-cp-zone]').hidden = false;
      }
    }
    // Le code postal suffit au calcul : il donne le département, donc la zone climatique et le barème de revenus.
    function lieu(label, cp, k) {
      const dep = CEE.departement(cp), zone = CEE.zone(dep);
      if (!dep) { err(k, cfg.t.cp_err); return false; }
      if (!zone) { err(k, cfg.t.zone_err); return false; }
      err(k, '');
      st.adresse = { label: label, cp: cp, dep: dep, zone: zone, idf: CEE.idf(dep) };
      return true;
    }
    function choisirAdresse(label, cp) {
      if (!lieu(label, cp, 'adresse')) return;
      champ.value = label; sugg.innerHTML = '';
      next();
    }
    // Revenus par tranches : les plafonds viennent du barème, selon le nombre de personnes et la région.
    function peindreRevenus() {
      const zone = $('[data-px-revenus]');
      if (!zone || !st.adresse) return;
      const p = regles.plafonds[st.adresse.idf ? 'idf' : 'hors'], nb = new Intl.NumberFormat('fr-FR');
      const s = ['A', 'B', 'C'].map((k) => CEE.plafond(p[k], st.personnes));
      const txt = (k, a, b) => (zone.dataset[k] || '').replace('[a]', nb.format(a)).replace('[b]', nb.format(b));
      const cle = st.personnes + '|' + (st.adresse.idf ? 'idf' : 'hors');
      zone.dataset.cle = cle;
      const liste = [['tm', txt('min', s[0])], ['mo', txt('mid', s[0], s[1])], ['in', txt('mid', s[1], s[2])], ['au', txt('max', s[2])]];
      zone.innerHTML = '';
      liste.forEach((x) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'eco-px__opt'; b.dataset.pxCat = x[0]; b.setAttribute('aria-pressed', String(st.categorie === x[0] && st.foyer === cle));
        b.appendChild(document.createElement('span')).textContent = x[1]; zone.appendChild(b);
      });
    }
    // Tranches de surface : elles viennent du barème, pas du thème. Chaque tranche porte une surface représentative.
    function tranches(type) {
      const f = regles.fiches['BAR-TH-171'], seuils = ((f && f.surface[type]) || []).map((x) => x[0]).filter((x) => isFinite(x));
      const zone = $('[data-px-surfaces]'), a = seuils[0], b = seuils[seuils.length - 1];
      const txt = (k) => (zone.dataset[k] || '').replace('[a]', a).replace('[b]', b);
      return [{ v: a - 1, l: txt('min') }].concat(seuils.length > 1 ? [{ v: a, l: txt('mid') }] : [], [{ v: b, l: txt('max') }]);
    }
    function peindreLogement() {
      const l = st.logement, zone = $('[data-px-surfaces]');
      l.type = l.type || 'maison';
      const liste = tranches(l.type);
      let choisi = -1;
      if (l.surface > 0) liste.forEach((x, i) => { if (l.surface >= x.v) choisi = i; });
      zone.innerHTML = '';
      liste.forEach((x, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = zone.dataset.cls || 'eco-px__opt'; b.dataset.pxSurface = x.v; b.setAttribute('aria-pressed', String(i === choisi));
        b.appendChild(document.createElement('span')).textContent = x.l; zone.appendChild(b);
      });
      $('[data-px-maison]').checked = l.type === 'maison';
      $('[data-px-principale]').checked = l.principale !== false;
      $('[data-px-ancien]').checked = l.ancien !== false;
    }

    dlg.addEventListener('input', (e) => {
      if (champ && e.target === champ) {
        clearTimeout(timer);
        const q = champ.value.trim();
        if (q.length < 4) { sugg.innerHTML = ''; return; }
        timer = setTimeout(() => chercher(q), 220);
      }
      if (e.target.matches('[data-px-rfr],[data-px-cp]')) e.target.value = e.target.value.replace(/[^\d\s]/g, '');
    });
    dlg.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.target.matches('[data-px-cp]')) $(simple ? '[data-px-simple-ok]' : '[data-px-cp-ok]').click();
      if (e.target.matches('[data-px-rfr]')) $('[data-px-foyer-ok]').click();
      if (champ && e.target === champ) { const b = sugg.querySelector('button'); if (b) b.click(); }
    });
    dlg.addEventListener('change', (e) => {
      if (e.target.matches('[data-px-tri]')) peindreOffres();
      if (e.target.matches('[data-px-maison]')) { st.logement.type = e.target.checked ? 'maison' : 'appartement'; st.logement.surface = 0; peindreLogement(); }
    });
    dlg.addEventListener('click', (e) => {
      const t = e.target.closest('button, a');
      if (!t) return;
      if (t.matches('[data-px-close]')) return fermer();
      if (t.matches('[data-px-back]')) return back();
      if (sugg && t.parentNode && t.parentNode.parentNode === sugg) return choisirAdresse(t.textContent, t.dataset.cp);
      if (t.matches('[data-px-cp-open]')) { $('[data-px-cp-zone]').hidden = false; $('[data-px-cp]').focus(); return; }
      if (t.matches('[data-px-cp-ok]')) { const cp = $('[data-px-cp]').value.replace(/\s/g, ''); return choisirAdresse(cp, cp); }
      if (t.matches('[data-px-chauffage]')) {
        st.chauffage = t.dataset.pxChauffage; st.bonifiable = t.dataset.bonus === '1';
        pick('[data-px-chauffage]', 'data-px-chauffage', st.chauffage); err('simple', ''); return simple ? null : setTimeout(next, 160);
      }
      if (t.matches('[data-px-surface]')) {
        const l = st.logement;
        l.surface = parseInt(t.dataset.pxSurface, 10) || 0;
        l.principale = $('[data-px-principale]').checked; l.ancien = $('[data-px-ancien]').checked;
        peindreLogement(); err('simple', ''); return simple ? null : setTimeout(next, 160);
      }
      if (t.matches('[data-px-simple-ok]')) {
        const cp = $('[data-px-cp]').value.replace(/\s/g, '');
        if (!lieu(cp, cp, 'simple')) return $('[data-px-cp]').focus();
        if (!st.chauffage || !(st.logement.surface > 0)) return err('simple', cfg.t.simple_err);
        st.logement.principale = $('[data-px-principale]').checked; st.logement.ancien = $('[data-px-ancien]').checked;
        return next();
      }
      if (t.matches('[data-px-cat]')) {
        st.categorie = t.dataset.pxCat; st.foyer = $('[data-px-revenus]').dataset.cle;
        pick('[data-px-cat]', 'data-px-cat', st.categorie);
        return setTimeout(terminer, 160);
      }
      if (t.matches('[data-px-moins],[data-px-plus]')) {
        st.personnes = Math.min(15, Math.max(1, st.personnes + (t.matches('[data-px-plus]') ? 1 : -1)));
        $('[data-px-personnes]').textContent = st.personnes; return;
      }
      if (t.matches('[data-px-foyer-ok]')) {
        const rfr = num($('[data-px-rfr]').value);
        if (!(rfr >= 0) || $('[data-px-rfr]').value.trim() === '') return err('foyer', cfg.t.foyer_err);
        err('foyer', '');
        // Seule la catégorie est conservée ; le revenu saisi est effacé de l'écran et n'est stocké nulle part.
        st.categorie = CEE.categorie(regles, rfr, st.personnes, st.adresse.idf);
        $('[data-px-rfr]').value = '';
        return terminer();
      }
      if (t.matches('[data-px-marque]')) { marque = t.dataset.pxMarque; return peindreOffres(); }
      if (t.matches('[data-px-modifier]')) { remplir(); return show(premier); }
    });
    // Fin des questions : le profil est enregistré, les prix affichés sur la page sont recalculés.
    function terminer() {
      save(); peindrePrix();
      // Parcours lancé depuis une fiche produit : on revient sur la fiche, au prix personnalisé.
      if (cible === 'produit') { fermer(); const z = document.querySelector('[data-eco-cee="fiche"]'); if (z) z.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
      next();
    }
    function remplir() {
      $('[data-px-personnes]').textContent = st.personnes;
      if (champ && st.adresse) champ.value = st.adresse.label || '';
      if (simple && st.adresse) $('[data-px-cp]').value = st.adresse.cp || '';
      // Réponse devenue inconnue (libellés de chauffage modifiés entre-temps) : elle est redemandée.
      if (st.chauffage && !$$('[data-px-chauffage]').some((b) => b.dataset.pxChauffage === st.chauffage)) st.chauffage = null;
      if (st.chauffage) pick('[data-px-chauffage]', 'data-px-chauffage', st.chauffage);
      peindreLogement();
    }

    // Résultat · offres
    async function chargerOffres() {
      const out = [];
      let pages = 1;
      for (let p = 1; p <= pages && p <= 8; p++) {
        const r = await fetch(cfg.collection + '?section_id=ecolane-prix-offres&page=' + p);
        if (!r.ok) throw new Error('offres');
        const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
        const racine = doc.querySelector('[data-eco-offres]');
        if (!racine) break;
        pages = parseInt(racine.dataset.pages, 10) || 1;
        racine.querySelectorAll('.eco-offer').forEach((n) => out.push(document.importNode(n, true)));
      }
      return out;
    }
    // Données d'un produit, lues sur sa carte ou sa fiche : prix du catalogue, ETAS, fiche CEE applicable.
    function produit(n) {
      let etas = num(n.dataset.etas);
      if (!(etas > 0)) etas = cfg.etas;
      return { avant: (parseInt(n.dataset.price, 10) || 0) / 100, etas: etas,
        confirme: !/^(non|false|0)/.test((n.dataset.cee || '').toLowerCase().trim()),
        fiche: /eau\s*\/\s*eau|glycol|g[ée]oth/i.test(n.dataset.type || '') ? 'BAR-TH-172' : 'BAR-TH-171' };
    }
    // Prix « à partir de » : meilleure prime possible pour ce produit.
    function meilleur(n) {
      const d = produit(n);
      const v = d.confirme ? CEE.primeMax({ regles: regles, fiche: d.fiche, etas: d.etas, taux: taux }) : 0;
      const p = CEE.prix({ avant: d.avant, valorisation: v, part: cfg.part, plancher: cfg.plancher });
      return { avant: d.avant, prix: p.prix, prime: p.prime };
    }
    // Prix affichés hors du parcours (cartes, fiche produit, accroche) : « à partir de », puis prix personnalisé.
    function peindrePrix() {
      const perso = profil();
      document.querySelectorAll('[data-eco-cee]').forEach((n) => {
        const moi = perso && !n.hasAttribute('data-fixe');
        const q = moi ? chiffrer(n) : meilleur(n);
        const o = (k) => n.querySelector('[data-c="' + k + '"]');
        const set = (k, v) => { const e = o(k); if (e) e.textContent = v || ''; };
        const varie = n.dataset.varies === 'true';
        set('label', moi ? cfg.t.mien : cfg.t.apd);
        set('prix', (moi && varie ? cfg.t.des + ' ' : '') + eur.format(q.prix));
        set('avant', q.prime > 0 ? eur.format(q.avant) + ' ' + cfg.t.avant : '');
        // Sur les cartes, la mention longue du prix personnalisé n'est pas répétée : elle figure sur la fiche.
        set('mention', q.prime > 0 ? (moi ? (n.dataset.ecoCee === 'carte' ? '' : cfg.t.n_mien) : cfg.t.n_cee) : '');
        if (o('bouton')) o('bouton').hidden = moi;
        if (o('modifier')) o('modifier').hidden = !moi;
        if (o('panier')) { o('panier').textContent = cfg.t.n_panier || ''; o('panier').hidden = !(moi && q.prime > 0 && cfg.t.n_panier); }
        n.dataset.ready = '1';
      });
      document.documentElement.dataset.ecoCee = perso ? 'profil' : 'sans';
    }
    function chiffrer(n) {
      const avant = (parseInt(n.dataset.price, 10) || 0) / 100;
      const d = produit(n), etas = d.etas, confirme = d.confirme, fiche = d.fiche;
      const l = st.logement;
      const r = confirme ? CEE.prime({ regles: regles, fiche: fiche, logement: l.type, surface: l.surface, zone: st.adresse.zone, etas: etas, emetteurs: l.emetteurs,
        categorie: st.categorie, bonifie: !!st.bonifiable && l.principale !== false, ancien: l.ancien !== false, taux: taux }) : { eligible: false, motif: 'modele-non-confirme', valorisation: 0 };
      const p = CEE.prix({ avant: avant, valorisation: r.eligible ? r.valorisation : 0, part: cfg.part, plancher: cfg.plancher });
      return { avant: avant, prix: p.prix, prime: p.prime, calcul: r };
    }
    async function montrerOffres() {
      const etat = $('[data-px-etat]'), grille = $('[data-px-grille]');
      if (!st.categorie || !st.adresse) return show(premier);
      grille.innerHTML = ''; etat.textContent = cfg.t.chargement;
      try { if (!offres) offres = await chargerOffres(); } catch (e) { etat.textContent = cfg.t.offres_err; return; }
      if (!offres.length) { etat.textContent = cfg.t.vide; return; }
      etat.textContent = '';
      offres.forEach((n) => { n._q = chiffrer(n); });
      const marques = [...new Set(offres.map((n) => n.dataset.vendor))].sort();
      const zone = $('[data-px-marques]'); zone.innerHTML = '';
      if (marques.length > 1) [''].concat(marques).forEach((m) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'eco-px__chip'; b.dataset.pxMarque = m; b.textContent = m || cfg.t.toutes; zone.appendChild(b);
      });
      const notes = [];
      const primes = offres.some((n) => n._q.prime > 0);
      if (cfg.t.n_provisoire) notes.push(cfg.t.n_provisoire);
      if (!primes) notes.push(cfg.t.n_non_eligible);
      else { if (!st.bonifiable || st.logement.principale === false) notes.push(cfg.t.n_sans_bonus); notes.push(cfg.t.n_estimation); }
      $('[data-px-notes]').textContent = notes.filter(Boolean).join(' ');
      peindreOffres();
    }
    function peindreOffres() {
      if (!offres) return;
      const grille = $('[data-px-grille]'), tri = $('[data-px-tri]').value;
      $$('[data-px-marque]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pxMarque === marque)));
      const liste = offres.filter((n) => !marque || n.dataset.vendor === marque);
      const min = Math.min.apply(null, liste.map((n) => n._q.prix));
      const reco = liste.find((n) => n.hasAttribute('data-reco')) || liste.slice().sort((a, b) => a._q.prix - b._q.prix)[0];
      liste.sort((a, b) => tri === 'desc' ? b._q.prix - a._q.prix : tri === 'asc' ? a._q.prix - b._q.prix : (b === reco) - (a === reco) || a._q.prix - b._q.prix);
      grille.innerHTML = '';
      liste.forEach((n) => {
        const q = n._q, o = (k) => n.querySelector('[data-o="' + k + '"]');
        o('marque').textContent = n.dataset.vendor + (n === reco && liste.length > 1 ? ' · ' + cfg.t.reco : '');
        o('prix').textContent = (n.dataset.varies === 'true' ? cfg.t.des + ' ' : '') + eur.format(q.prix);
        o('avant').textContent = q.prime > 0 ? eur.format(q.avant) + ' ' + cfg.t.avant : '';
        o('plus').textContent = q.prix > min ? '+ ' + eur.format(q.prix - min) + ' ' + cfg.t.ecart : '';
        grille.appendChild(n);
      });
    }

    function ouvrir(etape, versProduit) {
      cible = versProduit ? 'produit' : '';
      remplir();
      if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
      document.documentElement.classList.add('eco-px-open');
      show(etape || (profil() && !versProduit ? 'offres' : premier));
    }
    function fermer() { if (dlg.open) dlg.close(); document.documentElement.classList.remove('eco-px-open'); }
    dlg.addEventListener('close', () => document.documentElement.classList.remove('eco-px-open'));
    // Prix de la fiche produit : suit la variante choisie.
    document.addEventListener('variant:change', (e) => {
      const v = e.detail && e.detail.variant, z = document.querySelector('[data-eco-cee="fiche"]');
      if (v && z) { z.dataset.price = v.price; peindrePrix(); }
    });
    // Cartes ajoutées après coup (onglets, filtres du catalogue).
    let attente;
    new MutationObserver(() => {
      if (!document.querySelector('[data-eco-cee]:not([data-ready])')) return;
      clearTimeout(attente); attente = setTimeout(peindrePrix, 30);
    }).observe(document.body, { childList: true, subtree: true });
    peindrePrix();
    return { ouvrir: ouvrir, fermer: fermer, dlg: dlg };
  }

  const init = () => { ui = setup(document.querySelector('[data-eco-prix]')) || ui; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href$="#mon-prix"], [data-eco-prix-open]');
    if (!a) return;
    if (!ui) init();
    if (!ui) return;
    e.preventDefault(); ui.ouvrir(a.dataset.etape || '', a.dataset.cible === 'produit');
  });

  // Éditeur de thème : le parcours s'ouvre quand sa section ou l'un de ses blocs est sélectionné.
  document.addEventListener('shopify:section:load', (e) => { if (e.target.querySelector('[data-eco-prix]')) { ui = null; init(); } });
  document.addEventListener('shopify:section:select', (e) => { if (e.target.querySelector('[data-eco-prix]')) { if (!ui) init(); if (ui) ui.ouvrir('adresse', false); } });
  document.addEventListener('shopify:section:deselect', (e) => { if (ui && e.target.contains(ui.dlg)) ui.fermer(); });
  document.addEventListener('shopify:block:select', (e) => { if (ui && ui.dlg.contains(e.target)) ui.ouvrir('chauffage', false); });
})();
