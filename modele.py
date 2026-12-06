# Modèle de données Ecolane (lot 1). Une ligne = une référence vendable (SKU).
# conf=True : donnée confidentielle, jamais envoyée vers la boutique en ligne.
CHAMPS = [
 # nom, libellé, type, obligatoire, conf, destination Shopify
 ("sku","Référence Ecolane","texte",1,0,"Variante > SKU"),
 ("ean","Code EAN-13","ean13",0,0,"Variante > Code-barres"),
 ("ref_fabricant","Référence fabricant","texte",1,0,"Métachamp ecolane.ref_fabricant"),
 ("univers","Univers","liste:climatisation|pompe-a-chaleur|solaire|carports|pergolas",1,0,"Collection + métachamp ecolane.univers"),
 ("famille","Famille de produit","texte",1,0,"Type de produit"),
 ("marque","Marque","texte",1,0,"Fournisseur Shopify (= marque) + métaobjet Marque"),
 ("gamme","Gamme","texte",0,0,"Métaobjet Gamme"),
 ("fournisseur","Fournisseur (achat)","texte",1,1,"Aucune (interne)"),
 ("titre","Titre","texte",1,0,"Titre"),
 ("puissance_kw","Puissance (kW)","nombre",0,0,"Métachamp ecolane.puissance_kw (filtre)"),
 ("puissance_kwc","Puissance crête (kWc)","nombre",0,0,"Métachamp ecolane.puissance_kwc (filtre)"),
 ("capacite_kwh","Capacité batterie (kWh)","nombre",0,0,"Métachamp ecolane.capacite_kwh (filtre)"),
 ("surface_max_m2","Surface conseillée max (m²)","nombre",0,0,"Métachamp ecolane.surface_max_m2 (filtre)"),
 ("nb_unites_int","Nombre d'unités intérieures","entier",0,0,"Métachamp ecolane.nb_unites_int (filtre)"),
 ("alimentation","Alimentation","liste:monophasé|triphasé|",0,0,"Métachamp ecolane.alimentation (filtre)"),
 ("largeur_cm","Largeur (cm)","entier",0,0,"Métachamp ecolane.largeur_cm"),
 ("profondeur_cm","Profondeur (cm)","entier",0,0,"Métachamp ecolane.profondeur_cm"),
 ("materiau","Matériau","texte",0,0,"Métachamp ecolane.materiau (filtre)"),
 ("couleur","Couleur","texte",0,0,"Métachamp ecolane.couleur (filtre)"),
 ("implantation","Implantation","liste:adossée|autoportante|",0,0,"Métachamp ecolane.implantation (filtre)"),
 ("forfait_pose","Forfait de pose","texte",1,0,"Métaobjet Forfait de pose"),
 ("prix_achat_ht","Prix d'achat HT","euro",1,1,"Aucune (interne)"),
 ("cout_transport_ht","Coût de transport HT","euro",1,1,"Aucune (interne)"),
 ("cout_pose_ht","Coût de pose HT","euro",1,1,"Aucune (interne)"),
 ("cout_accessoires_ht","Coût des accessoires inclus HT","euro",1,1,"Aucune (interne)"),
 ("prix_vente_ttc","Prix de vente TTC installé","euro",1,0,"Variante > Prix"),
 ("tva_taux","Taux de TVA appliqué au prix affiché (%)","liste:20|10|5.5",1,0,"Métachamp ecolane.tva_taux"),
 ("tva_reduite_possible","Taux réduit possible (%)","liste:10|5.5|",0,0,"Métachamp ecolane.tva_reduite"),
 ("tva_condition","Condition d'éligibilité au taux réduit","texte",0,0,"Métachamp ecolane.tva_condition"),
 ("marge_eur","Marge (€ HT)","calculé",0,1,"Aucune (interne)"),
 ("marge_pct","Marge (% du prix HT)","calculé",0,1,"Aucune (interne)"),
 ("prix_min_interne_ttc","Prix minimum interne TTC","euro",1,1,"Aucune (interne)"),
 ("promo_prix_ttc","Prix promotionnel TTC","euro",0,0,"Variante > Prix (l'ancien prix passe en prix barré)"),
 ("promo_debut","Début de promotion","date",0,0,"Métachamp ecolane.promo_debut"),
 ("promo_fin","Fin de promotion","date",0,0,"Métachamp ecolane.promo_fin"),
 ("disponibilite","Disponibilité","liste:en-stock|sur-commande|rupture",1,0,"Métachamp ecolane.disponibilite (filtre)"),
 ("delai_appro_jours","Délai d'approvisionnement (jours)","entier",1,0,"Métachamp ecolane.delai_appro_jours"),
 ("statut_donnee","Statut de la donnée","liste:PROVISOIRE|VALIDEE",1,0,"Étiquette donnees-provisoires si PROVISOIRE"),
]
NOMS=[c[0] for c in CHAMPS]
CONF={c[0] for c in CHAMPS if c[4]}
def ean13(base12):
    s=sum(int(c)*(3 if i%2 else 1) for i,c in enumerate(base12)); return base12+str((10-s%10)%10)
def ean_ok(e):
    return len(e)==13 and e.isdigit() and ean13(e[:12])==e
