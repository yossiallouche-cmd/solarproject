# Contrôle un fichier au modèle Ecolane, écrit le rapport d'erreurs et l'export Shopify SANS donnée confidentielle.
import csv, sys, re, unicodedata, collections
from modele import CHAMPS, NOMS, CONF, ean_ok
src=sys.argv[1] if len(sys.argv)>1 else 'catalogue_fictif.csv'; out=src.replace('.csv','')
rows=list(csv.DictReader(open(src,encoding='utf-8-sig'),delimiter=';'))
errs=[]; seen=collections.Counter(r.get('sku','') for r in rows)
def num(v):
    try: return float(str(v).replace(',','.').replace(' ',''))
    except: return None
for i,r in enumerate(rows,2):
    E=lambda champ,msg: errs.append((i,r.get('sku',''),champ,msg))
    for nom,lib,typ,obl,conf,dest in CHAMPS:
        v=(r.get(nom) or '').strip()
        if obl and v=='': E(nom,'obligatoire, vide'); continue
        if v=='': continue
        if typ.startswith('liste:') and v not in typ[6:].split('|'): E(nom,'valeur « %s » hors liste'%v)
        if typ in('nombre','euro','entier') and (num(v) is None or num(v)<0): E(nom,'nombre attendu')
        if typ=='ean13' and not ean_ok(v): E(nom,'EAN-13 invalide')
        if typ=='date' and not re.match(r'^\d{4}-\d{2}-\d{2}$',v): E(nom,'date attendue (AAAA-MM-JJ)')
    if seen[r.get('sku','')]>1: E('sku','référence en double')
    pv,tva,pmin,promo=num(r.get('prix_vente_ttc')),num(r.get('tva_taux')),num(r.get('prix_min_interne_ttc')),num(r.get('promo_prix_ttc') or '')
    couts=[num(r.get(k)) for k in('prix_achat_ht','cout_transport_ht','cout_pose_ht','cout_accessoires_ht')]
    if pv and tva is not None and None not in couts:
        marge=pv/(1+tva/100)-sum(couts)
        if marge<0: E('marge_eur','marge négative (%d €)'%marge)
        r['marge_eur']=round(marge); r['marge_pct']=round(100*marge/(pv/(1+tva/100)),1)
    if pv and pmin and pv<pmin: E('prix_vente_ttc','inférieur au prix minimum interne')
    if promo is not None:
        if pv and promo>=pv: E('promo_prix_ttc','promotion supérieure ou égale au prix')
        if pmin and promo<pmin: E('promo_prix_ttc','promotion sous le prix minimum interne')
        if not r.get('promo_debut') or not r.get('promo_fin'): E('promo_debut','dates de promotion manquantes')
    u=r.get('univers'); 
    if u in('climatisation','pompe-a-chaleur') and r.get('famille')!='Ballon thermodynamique' and not num(r.get('puissance_kw') or ''): E('puissance_kw','puissance obligatoire pour cet univers')
    if r.get('famille','').startswith('Kit solaire') and not num(r.get('puissance_kwc') or ''): E('puissance_kwc','puissance crête obligatoire')
    if r.get('tva_reduite_possible') and not r.get('tva_condition'): E('tva_condition','condition obligatoire quand un taux réduit est possible')
with open(out+'_erreurs.csv','w',newline='',encoding='utf-8-sig') as f:
    w=csv.writer(f,delimiter=';'); w.writerow(['ligne','sku','champ','erreur']); w.writerows(errs)
bad={e[0] for e in errs}
def handle(s):
    s=unicodedata.normalize('NFKD',s).encode('ascii','ignore').decode().lower(); return re.sub(r'[^a-z0-9]+','-',s).strip('-')
PUB=[c for c in CHAMPS if not c[4] and c[5].startswith('Métachamp')]
cols=['Handle','Title','Vendor','Type','Tags','Published','Status','Variant SKU','Variant Barcode','Variant Price','Variant Compare At Price','Cost per item','Variant Inventory Policy','Variant Fulfillment Service','Variant Requires Shipping','Variant Taxable']+['%s (product.metafields.%s)'%(c[1],c[5].split()[1]) for c in PUB]
n=0
with open(out+'_shopify.csv','w',newline='',encoding='utf-8') as f:
    w=csv.writer(f); w.writerow(cols)
    for i,r in enumerate(rows,2):
        if i in bad: continue
        promo=r.get('promo_prix_ttc'); tags=['univers:'+r['univers'],'famille:'+handle(r['famille'])]+(['donnees-provisoires'] if r['statut_donnee']=='PROVISOIRE' else [])+(['promotion'] if promo else [])
        cout=sum(num(r[k]) for k in('prix_achat_ht','cout_transport_ht','cout_pose_ht','cout_accessoires_ht'))
        w.writerow([handle(r['sku']),r['titre'],r['marque'],r['famille'],', '.join(tags),'TRUE','active',r['sku'],r['ean'],promo or r['prix_vente_ttc'],r['prix_vente_ttc'] if promo else '','%.2f'%cout,'continue','manual','FALSE','TRUE']+[r.get(c[0],'') for c in PUB]); n+=1
head=open(out+'_shopify.csv',encoding='utf-8').readline()
assert not any(k in head for k in('marge','prix_min','Fournisseur (achat)','Marge','minimum')), 'fuite de donnée confidentielle'
print('%d lignes lues, %d erreurs sur %d lignes, %d produits exportés vers Shopify'%(len(rows),len(errs),len(bad),n))
print(collections.Counter(r['univers'] for r in rows))
