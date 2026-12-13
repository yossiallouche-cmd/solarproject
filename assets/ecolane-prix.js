/*
 * Ecolane — parcours « Découvrir mon prix ».
 * Ouvre l'interface plein écran depuis tout lien vers #mon-prix, enchaîne les questions puis affiche le catalogue
 * aux prix personnalisés. Le revenu fiscal reste en mémoire le temps du calcul : seul le profil qui en découle
 * est conservé pendant la visite (stockage de session), jamais dans l'adresse de la page ni dans un cookie.
 * Démonstration : avant toute vente, le prix sera recalculé côté serveur avec le même moteur.
 */
(() => {
  const KEY = 'ecolane-prix';
  const eur = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const num = (v) => parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.'));
  let ui = null;

  // Connecteur logement : un seul point d'entrée, quel que soit le prestataire (Kelvin, autre) ou la démonstration.
  const logementDemo = async (mode) => {
    if (mode === 'erreur') throw new Error('prestataire indisponible');
    if (mode === 'maison') return { source: 'démonstration', fiable: false, type: 'maison', surface: 110, annee: 1985 };
    return null;
  };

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
    let st = { logement: { principale: true, ancien: true }, personnes: 1 };
    let cur = 'adresse', donnees = null, offres = null, marque = '', timer, ctl;

    const besoinLogement = () => !(donnees && donnees.fiable);
    const ordre = () => ['adresse', 'chauffage', 'statut'].concat(besoinLogement() ? ['logement'] : [], ['foyer', 'offres']);
    const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
    const load = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };

    function show(step) {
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
    function choisirAdresse(label, cp) {
      const dep = CEE.departement(cp), zone = CEE.zone(dep);
      if (!dep) { err('adresse', cfg.t.cp_err); return; }
      if (!zone) { err('adresse', cfg.t.zone_err); return; }
      err('adresse', '');
      st.adresse = { label: label, cp: cp, dep: dep, zone: zone, idf: CEE.idf(dep) };
      champ.value = label; sugg.innerHTML = '';
      // Données du logement recherchées en arrière-plan pendant que le client répond aux questions suivantes.
      donnees = null;
      logementDemo(cfg.demo ? cfg.demo_logement : 'aucune').then((d) => { donnees = d; preremplir(); }).catch(() => { donnees = null; });
      next();
    }
    function preremplir() {
      if (!donnees) return;
      const l = st.logement;
      if (!l.type && donnees.type) l.type = donnees.type;
      if (!l.surface && donnees.surface) l.surface = donnees.surface;
      l.source = donnees.source;
      peindreLogement();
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
      pick('[data-px-type]', 'data-px-type', l.type || '');
      $('[data-px-surface-zone]').hidden = !l.type;
      zone.innerHTML = '';
      if (l.type) {
        const liste = tranches(l.type);
        let choisi = -1;
        if (l.surface > 0) liste.forEach((x, i) => { if (l.surface >= x.v) choisi = i; });
        liste.forEach((x, i) => {
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'eco-px__opt'; b.dataset.pxSurface = x.v; b.setAttribute('aria-pressed', String(i === choisi));
          b.appendChild(document.createElement('span')).textContent = x.l; zone.appendChild(b);
        });
      }
      $('[data-px-principale]').checked = l.principale !== false;
      $('[data-px-ancien]').checked = l.ancien !== false;
      $('[data-px-logement-note]').hidden = !(donnees && donnees.source);
    }

    dlg.addEventListener('input', (e) => {
      if (e.target === champ) {
        clearTimeout(timer);
        const q = champ.value.trim();
        if (q.length < 4) { sugg.innerHTML = ''; return; }
        timer = setTimeout(() => chercher(q), 220);
      }
      if (e.target.matches('[data-px-rfr],[data-px-cp]')) e.target.value = e.target.value.replace(/[^\d\s]/g, '');
    });
    dlg.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (e.target.matches('[data-px-cp]')) $('[data-px-cp-ok]').click();
      if (e.target.matches('[data-px-rfr]')) $('[data-px-foyer-ok]').click();
      if (e.target === champ) { const b = sugg.querySelector('button'); if (b) b.click(); }
    });
    dlg.addEventListener('change', (e) => {
      if (e.target.matches('[data-px-tri]')) peindreOffres();
    });
    dlg.addEventListener('click', (e) => {
      const t = e.target.closest('button, a');
      if (!t) return;
      if (t.matches('[data-px-close]')) return fermer();
      if (t.matches('[data-px-back]')) return back();
      if (t.parentNode && t.parentNode.parentNode === sugg) return choisirAdresse(t.textContent, t.dataset.cp);
      if (t.matches('[data-px-cp-open]')) { $('[data-px-cp-zone]').hidden = false; $('[data-px-cp]').focus(); return; }
      if (t.matches('[data-px-cp-ok]')) { const cp = $('[data-px-cp]').value.replace(/\s/g, ''); return choisirAdresse(cp, cp); }
      if (t.matches('[data-px-chauffage]')) {
        st.chauffage = t.dataset.pxChauffage; st.bonifiable = t.dataset.bonus === '1';
        pick('[data-px-chauffage]', 'data-px-chauffage', st.chauffage); return setTimeout(next, 160);
      }
      if (t.matches('[data-px-statut]')) { st.statut = t.dataset.pxStatut; pick('[data-px-statut]', 'data-px-statut', st.statut); return setTimeout(next, 160); }
      if (t.matches('[data-px-type]')) { if (st.logement.type !== t.dataset.pxType) st.logement.surface = 0; st.logement.type = t.dataset.pxType; return peindreLogement(); }
      if (t.matches('[data-px-surface]')) {
        const l = st.logement;
        l.surface = parseInt(t.dataset.pxSurface, 10) || 0;
        l.principale = $('[data-px-principale]').checked; l.ancien = $('[data-px-ancien]').checked;
        peindreLogement(); return setTimeout(next, 160);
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
        save(); offres = offres || null; return next();
      }
      if (t.matches('[data-px-marque]')) { marque = t.dataset.pxMarque; return peindreOffres(); }
      if (t.matches('[data-px-modifier]')) { st.categorie = null; save(); champ.value = (st.adresse && st.adresse.label) || ''; return show('adresse'); }
    });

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
    function chiffrer(n) {
      const avant = (parseInt(n.dataset.price, 10) || 0) / 100;
      let etas = num(n.dataset.etas), fictif = false;
      const drapeau = (n.dataset.cee || '').toLowerCase().trim();
      let confirme = /^(oui|true|1)/.test(drapeau);
      if (cfg.demo) { if (!(etas > 0)) { etas = cfg.demo_etas; fictif = true; } if (!drapeau) { confirme = true; fictif = true; } }
      const fiche = /eau\s*\/\s*eau|glycol|g[ée]oth/i.test(n.dataset.type || '') ? 'BAR-TH-172' : 'BAR-TH-171';
      const l = st.logement;
      const r = confirme ? CEE.prime({ regles: regles, fiche: fiche, logement: l.type, surface: l.surface, zone: st.adresse.zone, etas: etas, emetteurs: l.emetteurs,
        categorie: st.categorie, bonifie: !!st.bonifiable && l.principale !== false, ancien: l.ancien !== false, taux: taux }) : { eligible: false, motif: 'modele-non-confirme', valorisation: 0 };
      const p = CEE.prix({ avant: avant, valorisation: r.eligible ? r.valorisation : 0, part: cfg.part, plancher: cfg.plancher });
      return { avant: avant, prix: p.prix, prime: p.prime, calcul: r, fictif: fictif };
    }
    async function montrerOffres() {
      const etat = $('[data-px-etat]'), grille = $('[data-px-grille]');
      if (!st.categorie || !st.adresse) return show('adresse');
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
      if (cfg.demo && cfg.t.n_demo) notes.push(cfg.t.n_demo);
      if (!primes) notes.push(cfg.t.n_non_eligible);
      else { if (!st.bonifiable || st.logement.principale === false) notes.push(cfg.t.n_sans_bonus); notes.push(cfg.t.n_estimation); }
      if (st.statut === 'locataire') notes.push(cfg.t.n_locataire);
      if (st.statut === 'bailleur') notes.push(cfg.t.n_bailleur);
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

    function ouvrir(etape) {
      const garde = load();
      if (garde && garde.adresse) st = Object.assign(st, garde);
      $('[data-px-personnes]').textContent = st.personnes;
      if (st.adresse) champ.value = st.adresse.label || '';
      if (st.chauffage) pick('[data-px-chauffage]', 'data-px-chauffage', st.chauffage);
      if (st.statut) pick('[data-px-statut]', 'data-px-statut', st.statut);
      peindreLogement();
      if (!dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
      document.documentElement.classList.add('eco-px-open');
      show(etape || (st.categorie && st.adresse ? 'offres' : 'adresse'));
    }
    function fermer() { if (dlg.open) dlg.close(); document.documentElement.classList.remove('eco-px-open'); }
    dlg.addEventListener('close', () => document.documentElement.classList.remove('eco-px-open'));
    return { ouvrir: ouvrir, fermer: fermer, dlg: dlg };
  }

  const init = () => { ui = setup(document.querySelector('[data-eco-prix]')) || ui; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href$="#mon-prix"], [data-eco-prix-open]');
    if (!a) return;
    if (!ui) init();
    if (!ui) return;
    e.preventDefault(); ui.ouvrir();
  });

  // Éditeur de thème : le parcours s'ouvre quand sa section ou l'un de ses blocs est sélectionné.
  document.addEventListener('shopify:section:load', (e) => { if (e.target.querySelector('[data-eco-prix]')) { ui = null; init(); } });
  document.addEventListener('shopify:section:select', (e) => { if (e.target.querySelector('[data-eco-prix]')) { if (!ui) init(); if (ui) ui.ouvrir('adresse'); } });
  document.addEventListener('shopify:section:deselect', (e) => { if (ui && e.target.contains(ui.dlg)) ui.fermer(); });
  document.addEventListener('shopify:block:select', (e) => { if (ui && ui.dlg.contains(e.target)) ui.ouvrir('chauffage'); });
})();
