# Catalogue Ecolane — modèle d'import (lot 1)

Tout ce dossier est un outil de travail. **Les données sont fictives et provisoires** : marques « Marque test A à F », références, prix, coûts et marges inventés. Aucune ne doit servir à une vente réelle.

| Fichier | Rôle |
|---|---|
| `dictionnaire.csv` | Liste des champs : libellé, type, obligatoire, **confidentiel ou non**, destination dans Shopify |
| `catalogue_fictif.csv` | Catalogue d'essai au modèle Ecolane (une ligne par référence), coûts et marges compris |
| `controler.py` | Contrôle un fichier, écrit le rapport d'erreurs et l'export Shopify |
| `catalogue_fictif_shopify.csv` | Export pour Shopify, **sans** fournisseur d'achat, marge ni prix minimum |
| `essai_erreurs.csv` | Huit lignes volontairement fausses pour vérifier les contrôles |

## Confidentialité

Fournisseur d'achat, coûts détaillés, marges et prix minimum restent dans ce fichier. Seul le coût de revient total part vers Shopify, dans le champ « Coût par article », visible uniquement dans l'administration. Le script s'arrête si une colonne confidentielle se retrouve dans l'export.

## TVA

Le prix affiché est calculé au taux de la colonne `tva_taux`. Les colonnes `tva_reduite_possible` et `tva_condition` portent le taux réduit éventuel et sa condition. Les valeurs présentes sont à valider avec l'expert-comptable.

## Contrôles effectués

Champs obligatoires, listes de valeurs, nombres, EAN-13, références en double, marge négative, prix sous le minimum interne, promotion incohérente ou sans dates, puissance manquante, taux réduit sans condition.
