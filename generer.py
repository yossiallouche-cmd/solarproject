# Catalogue FICTIF pour les essais. Marques, références, prix et coûts inventés : tout est PROVISOIRE.
import csv, random
from modele import NOMS, ean13
random.seed(2026)
rows=[]; n=[0]
def add(**k):
    n[0]+=1
    achat=k.pop('achat'); pose=k.pop('pose'); acc=k.pop('acc',0); tr=k.pop('tr',round(40+achat*0.03))
    tva=20; m=random.uniform(0.18,0.32)
    ht=(achat+pose+acc+tr)/(1-m); ttc=int(round(ht*(1+tva/100)/10.0))*10-1
    cout=achat+pose+acc+tr; mar=ttc/(1+tva/100)-cout
    r=dict.fromkeys(NOMS,'')
    r.update(k); r.update(ean=ean13('200%09d'%n[0]),prix_achat_ht=achat,cout_transport_ht=tr,cout_pose_ht=pose,cout_accessoires_ht=acc,
      prix_vente_ttc=ttc,tva_taux=tva,marge_eur=round(mar),marge_pct=round(100*mar/(ttc/(1+tva/100)),1),
      prix_min_interne_ttc=int(round(cout*1.08*(1+tva/100))),statut_donnee='PROVISOIRE',
      disponibilite=random.choices(['en-stock','sur-commande','rupture'],[70,26,4])[0],delai_appro_jours=random.choice([3,5,7,10,21]),
      fournisseur='Fournisseur test '+random.choice('XYZ'))
    if random.random()<0.08:
        r.update(promo_prix_ttc=max(r['prix_min_interne_ttc'],int(ttc*0.93/10)*10-1),promo_debut='2027-01-05',promo_fin='2027-01-31')
    rows.append(r)
M=['Marque test A','Marque test B','Marque test C','Marque test D','Marque test E','Marque test F']
AIR=dict(tva_reduite_possible=5.5,tva_condition='Logement de plus de 2 ans, conditions strictes — À VALIDER')
# Climatisation
for b in M[:4]:
    for gi,g in enumerate(['Essentiel','Confort','Premium']):
        for p,s in [(2.0,20),(2.5,25),(3.5,35),(5.0,50),(7.0,70)]:
            add(sku='CLI-%s%d-M%02d'%(b[-1],gi+1,p*10),ref_fabricant='T%s-%s-%02dM'%(b[-1],g[:3].upper(),p*10),univers='climatisation',famille='Climatisation mono-split',marque=b,gamme=g,
                titre='Climatisation réversible %s %s %.1f kW posée'%(b,g,p),puissance_kw=p,surface_max_m2=s,nb_unites_int=1,alimentation='monophasé',forfait_pose='pose-clim-mono',achat=380+p*120+gi*160,pose=520,acc=90,**AIR)
    for nu,pk in [(2,4.0),(2,5.0),(3,5.4),(3,6.8),(4,8.0),(5,10.0)]:
        for g in ['Confort','Premium']:
            add(sku='CLI-%s-%s-X%d-%02d'%(b[-1],g[0],nu,pk*10),ref_fabricant='T%s-%sMX%d-%02d'%(b[-1],g[0],nu,pk*10),univers='climatisation',famille='Climatisation multi-split',marque=b,gamme=g,
                titre='Climatisation multi-split %s %s %d pièces %.1f kW posée'%(b,g,nu,pk),puissance_kw=pk,surface_max_m2=int(pk*10),nb_unites_int=nu,alimentation='monophasé',forfait_pose='pose-clim-multi-%d'%nu,achat=900+pk*190+nu*310+(180 if g=='Premium' else 0),pose=420+nu*330,acc=60+nu*70,**AIR)
    for p in [2.5,3.5,5.0]:
        add(sku='CLI-%s-CON-%02d'%(b[-1],p*10),ref_fabricant='T%s-CS%02d'%(b[-1],p*10),univers='climatisation',famille='Console',marque=b,gamme='Console',titre='Console réversible %s %.1f kW posée'%(b,p),puissance_kw=p,surface_max_m2=int(p*10),nb_unites_int=1,alimentation='monophasé',forfait_pose='pose-clim-mono',achat=760+p*150,pose=560,acc=90,**AIR)
# Pompes à chaleur
PAC=dict(tva_reduite_possible=5.5,tva_condition='Rénovation énergétique, logement de plus de 2 ans — À VALIDER')
for b in M[:4]:
    for g in ['Split','Monobloc']:
        for p in [6,8,11,14,16]:
            for al in (['monophasé'] if p<11 else ['monophasé','triphasé'] if p<16 else ['triphasé']):
                add(sku='PAC-%s-%s%02d%s'%(b[-1],g[0],p,al[0].upper()),ref_fabricant='T%s-AW%s%02d%s'%(b[-1],g[0],p,al[0].upper()),univers='pompe-a-chaleur',famille='Pompe à chaleur air/eau',marque=b,gamme=g,
                    titre='Pompe à chaleur air/eau %s %s %d kW %s posée'%(b,g,p,al),puissance_kw=p,surface_max_m2=p*12,alimentation=al,forfait_pose='pose-pac-air-eau',achat=3300+p*310+(250 if g=='Monobloc' else 0),pose=2400,acc=520,**PAC)
    for v in [200,270]:
        add(sku='PAC-%s-BT%d'%(b[-1],v),ref_fabricant='T%s-BT%d'%(b[-1],v),univers='pompe-a-chaleur',famille='Ballon thermodynamique',marque=b,gamme='Eau chaude',titre='Ballon thermodynamique %s %d L posé'%(b,v),alimentation='monophasé',forfait_pose='pose-ballon',achat=1150+v*3,pose=540,acc=110,**PAC)
# Solaire et batteries
for b in M[3:6]:
    for kw in [3.0,4.5,6.0,7.5,9.0,12.0]:
        for mt in ['surimposition','intégration','toit plat']:
            red=dict(tva_reduite_possible=5.5,tva_condition='Installation de 9 kWc au plus, sous conditions — À VALIDER') if kw<=9 else {}
            add(sku='SOL-%s-%s-%03d'%(b[-1],mt[0].upper(),kw*10),ref_fabricant='T%s-PV%03d-%s'%(b[-1],kw*10,mt[:3].upper()),univers='solaire',famille='Kit solaire',marque=b,gamme=mt.capitalize(),
                titre='Kit solaire %s %.1f kWc %s posé'%(b,kw,mt),puissance_kwc=kw,alimentation='monophasé' if kw<=6 else 'triphasé',forfait_pose='pose-pv-'+mt.replace(' ','-').replace('é','e'),achat=int(kw*640+420),pose=int(900+kw*310+(350 if mt=='intégration' else 0)),acc=int(260+kw*40),**red)
    for cap in [5,10,15]:
        add(sku='SOL-%s-BAT%02d'%(b[-1],cap),ref_fabricant='T%s-ESS%02d'%(b[-1],cap),univers='solaire',famille='Batterie',marque=b,gamme='Stockage',titre='Batterie %s %d kWh posée'%(b,cap),capacite_kwh=cap,forfait_pose='pose-batterie',achat=cap*410+900,pose=620,acc=140)
        for kw in [3.0,6.0,9.0]:
            add(sku='SOL-%s-K%03dB%02d'%(b[-1],kw*10,cap),ref_fabricant='T%s-PV%03d-ESS%02d'%(b[-1],kw*10,cap),univers='solaire',famille='Kit solaire avec batterie',marque=b,gamme='Autonomie',titre='Kit solaire %.1f kWc + batterie %d kWh %s posé'%(kw,cap,b),puissance_kwc=kw,capacite_kwh=cap,forfait_pose='pose-pv-batterie',achat=int(kw*640+cap*410+1300),pose=int(1400+kw*310),acc=int(400+kw*40))
# Carports
for b in M[4:6]:
    for mat in ['aluminium','bois']:
        for (l,p,nv,kw) in [(365,590,1,4.5),(600,590,2,7.5),(600,700,2,9.0),(900,590,3,12.0)]:
            for c in (['anthracite','blanc','noir'] if mat=='aluminium' else ['naturel','chêne','carbone']):
                add(sku='CAR-%s-%s%d-%03d%s'%(b[-1],mat[0].upper(),nv,p,c[:2].upper()),ref_fabricant='T%s-CP%s%d-%s'%(b[-1],mat[0].upper(),nv,c[:3].upper()),univers='carports',famille='Carport solaire',marque=b,gamme=mat.capitalize(),
                    titre='Carport solaire %s %d voiture%s %s %s posé'%(mat,nv,'s' if nv>1 else '',c,b),puissance_kwc=kw,largeur_cm=l,profondeur_cm=p,materiau=mat,couleur=c,implantation='autoportante',forfait_pose='pose-carport-%d'%nv,achat=int(l*p/100*0.9+kw*560+(900 if mat=='aluminium' else 400)),pose=1500+nv*700,acc=380,tr=420)
# Pergolas
for b in M[:3]:
    for (l,p) in [(300,300),(300,400),(400,400),(600,400)]:
        for c in ['anthracite','blanc','sable']:
            for imp in ['adossée','autoportante']:
                add(sku='PER-%s-%d%d-%s%s'%(b[-1],l//100,p//100,c[:2].upper(),'D' if imp=='adossée' else 'P'),ref_fabricant='T%s-BIO%d%d-%s-%s'%(b[-1],l//100,p//100,c[:3].upper(),imp[:3].upper()),univers='pergolas',famille='Pergola bioclimatique',marque=b,gamme='Bioclimatique',
                    titre='Pergola bioclimatique %s %d × %d m %s %s posée'%(b,l//100,p//100,c,imp),largeur_cm=l,profondeur_cm=p,materiau='aluminium',couleur=c,implantation=imp,forfait_pose='pose-pergola',achat=int(l*p/100*2.4+900+(250 if imp=='autoportante' else 0)),pose=1300+(l*p)//400,acc=220,tr=360)
with open('catalogue_fictif.csv','w',newline='',encoding='utf-8-sig') as f:
    w=csv.DictWriter(f,NOMS,delimiter=';'); w.writeheader(); w.writerows(rows)
print(len(rows),'références')
