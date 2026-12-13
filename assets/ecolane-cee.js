/*
 * Ecolane — moteur de calcul CEE pour les pompes à chaleur.
 * Fonctions pures, sans accès au navigateur : le même fichier sert à la démonstration dans le thème
 * et servira, côté serveur, au calcul qui fera foi avant paiement.
 * Chaque jeu de règles est daté, porte un statut et cite son texte officiel.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EcolaneCEE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var REGLES = {
    // Arrêté du 8 décembre 2026 (JO du 10 décembre 2026, texte 20) : bonifications des fiches BAR-TH-171 et BAR-TH-172, version A91.6.
    '2026-12-arrete': {
      id: '2026-12-arrete',
      statut: 'en-vigueur',
      libelle: 'Arrêté du 8 décembre 2026 (JO du 10/12/2026)',
      debut: '2026-12-11',
      fin: '2030-12-31',
      // Plafonds de revenu fiscal de référence : 1 à 5 personnes, puis par personne supplémentaire (tableaux A, B et C de l'arrêté).
      plafonds: {
        idf: { A: [24031, 35270, 42357, 49455, 56580, 7116], B: [29253, 42933, 51564, 60208, 68877, 8663], C: [40851, 60051, 71846, 84562, 96817, 12257] },
        hors: { A: [17363, 25393, 30540, 35676, 40835, 5151], B: [22259, 32553, 39148, 45735, 52348, 6598], C: [31185, 45842, 55196, 64550, 73907, 9357] }
      },
      taux: { tm: 'precarite', mo: 'precarite', in: 'classique', au: 'classique' },
      fiches: {
        'BAR-TH-171': {
          version: 'A91.6',
          base: {
            maison: [{ etas: 140, kwhc: 109200 }, { etas: 111, kwhc: 90900 }],
            appartement: [{ etas: 140, kwhc: 58900 }, { etas: 111, kwhc: 48700 }]
          },
          surface: { maison: [[70, 0.5], [90, 0.7], [Infinity, 1]], appartement: [[35, 0.5], [60, 0.7], [Infinity, 1]] },
          zone: { H1: 1.2, H2: 1, H3: 0.7 },
          etasMin: { basse: 126, haute: 111 },
          // plafond : volume total maximal de certificats par opération, en kWh cumac.
          bonus: { tm: { coef: 5, forfait: 358000, plafond: 800000 }, mo: { coef: 3, forfait: 358000, plafond: 800000 }, in: { coef: 5, forfait: 690000 }, au: { coef: 5, forfait: 0 } }
        },
        'BAR-TH-172': {
          version: 'A91.6',
          base: { maison: [{ etas: 170, kwhc: 119400 }, { etas: 111, kwhc: 101400 }] },
          surface: { maison: [[70, 0.5], [90, 0.7], [Infinity, 1]] },
          zone: { H1: 1.2, H2: 1, H3: 0.7 },
          etasMin: { basse: 126, haute: 111 },
          bonus: { tm: { coef: 5, forfait: 787000, plafond: 1215000 }, mo: { coef: 3, forfait: 644000, plafond: 1215000 }, in: { coef: 5, forfait: 828000 }, au: { coef: 5, forfait: 0 } }
        }
      }
    }
  };

  var ZONES = {
    H1: '01 02 03 05 08 10 14 15 19 21 23 25 27 28 38 39 42 43 45 51 52 54 55 57 58 59 60 61 62 63 67 68 69 70 71 73 74 75 76 77 78 80 87 88 89 90 91 92 93 94 95',
    H2: '04 07 09 12 16 17 18 22 24 26 29 31 32 33 35 36 37 40 41 44 46 47 48 49 50 53 56 64 65 72 79 81 82 84 85 86',
    H3: '06 11 13 20 2A 2B 30 34 66 83'
  };
  var IDF = '75 77 78 91 92 93 94 95';

  function departement(codePostal) {
    var cp = String(codePostal || '').trim();
    return /^\d{5}$/.test(cp) ? cp.slice(0, 2) : '';
  }
  function zone(dep) {
    for (var z in ZONES) if ((' ' + ZONES[z] + ' ').indexOf(' ' + dep + ' ') > -1) return z;
    return '';
  }
  function idf(dep) { return (' ' + IDF + ' ').indexOf(' ' + dep + ' ') > -1; }

  function plafond(table, personnes) {
    var n = Math.max(1, Math.floor(personnes));
    return n <= 5 ? table[n - 1] : table[4] + (n - 5) * table[5];
  }
  // Catégorie de revenus : tm (très modestes), mo (précarité énergétique), in (intermédiaires), au (autres ménages).
  // L'arrêté retient des revenus strictement inférieurs au plafond de chaque tableau.
  function categorie(regles, rfr, personnes, enIdf) {
    var p = regles.plafonds[enIdf ? 'idf' : 'hors'];
    if (rfr < plafond(p.A, personnes)) return 'tm';
    if (rfr < plafond(p.B, personnes)) return 'mo';
    if (rfr < plafond(p.C, personnes)) return 'in';
    return 'au';
  }

  /*
   * Prime CEE d'une opération.
   * d : { regles, fiche, logement: 'maison'|'appartement', surface, zone, etas, emetteurs: 'radiateurs'|'plancher'|'mixte',
   *       categorie, bonifie (chaudière gaz, fioul ou charbon remplacée, résidence principale), ancien (logement de plus de 2 ans),
   *       taux: { precarite, classique } en €/MWhc }
   */
  function prime(d) {
    var non = function (motif) { return { eligible: false, motif: motif, volume: 0, valorisation: 0 }; };
    var f = d.regles && d.regles.fiches[d.fiche];
    if (!f) return non('fiche-inconnue');
    if (!f.base) return non('fiche-non-parametree');
    if (d.ancien === false) return non('logement-recent');
    if (!(d.etas > 0)) return non('etas-inconnu');
    var seuil = d.emetteurs === 'plancher' ? f.etasMin.basse : f.etasMin.haute;
    if (d.etas < seuil) return non('etas-insuffisant');
    var bareme = f.base[d.logement], surf = f.surface[d.logement], kz = f.zone[d.zone];
    if (!bareme || !surf || !kz || !(d.surface > 0)) return non('logement-incomplet');
    var kwhc = 0, i;
    for (i = 0; i < bareme.length; i++) if (d.etas >= bareme[i].etas) { kwhc = bareme[i].kwhc; break; }
    var ks = 1;
    for (i = 0; i < surf.length; i++) if (d.surface < surf[i][0]) { ks = surf[i][1]; break; }
    var base = kwhc * ks * kz;
    var b = d.bonifie ? f.bonus[d.categorie] : null;
    var coef = b ? b.coef : 1, forfait = b ? b.forfait : 0;
    var brut = base * coef + forfait;
    var volume = b && b.plafond ? Math.min(brut, b.plafond) : brut;
    var nomTaux = d.regles.taux[d.categorie] || 'classique';
    var taux = Number(d.taux && d.taux[nomTaux]) || 0;
    return {
      eligible: true, fiche: d.fiche, regles: d.regles.id, base: base, coefficient: coef, forfait: forfait, volume: volume, plafonne: volume < brut,
      taux: taux, bonifie: !!b, valorisation: Math.round(volume / 1000 * taux * 100) / 100
    };
  }

  // Prime la plus élevée qu'un produit peut obtenir, tous profils éligibles confondus : sert au prix « à partir de ».
  function primeMax(d) {
    var f = d.regles && d.regles.fiches[d.fiche], best = 0;
    if (!f || !f.base || !f.base.maison) return 0;
    ['tm', 'mo', 'in', 'au'].forEach(function (cat) {
      for (var z in f.zone) f.surface.maison.forEach(function (s, i) {
        var surface = i === 0 ? s[0] - 1 : f.surface.maison[i - 1][0];
        var r = prime({ regles: d.regles, fiche: d.fiche, logement: 'maison', surface: surface, zone: z, etas: d.etas, emetteurs: 'radiateurs', categorie: cat, bonifie: true, ancien: true, taux: d.taux });
        if (r.eligible && r.valorisation > best) best = r.valorisation;
      });
    });
    return best;
  }

  // Prix payé : la part de la prime affectée au client vient en déduction, sans descendre sous le reste à charge minimal.
  function prix(d) {
    var prime = Math.max(0, (d.valorisation || 0) * (d.part == null ? 1 : d.part));
    var plancher = Math.max(0, d.plancher || 0);
    var net = d.avant - prime;
    if (prime > 0 && net < plancher) net = Math.min(d.avant, plancher);
    net = Math.round(net);
    return { prix: net, prime: Math.max(0, Math.round((d.avant - net) * 100) / 100) };
  }

  return { REGLES: REGLES, departement: departement, zone: zone, idf: idf, plafond: plafond, categorie: categorie, prime: prime, primeMax: primeMax, prix: prix };
});
