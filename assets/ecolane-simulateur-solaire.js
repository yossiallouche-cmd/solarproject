/* Simulateur solaire Ecolane. Kits et prix lus dans Shopify, productible PVGIS par département, hypothèses réglables dans le thème. Estimation indicative. */
(function(){
'use strict';
var root=document.getElementById('eco-sol'); if(!root)return;
var CFG=JSON.parse(document.getElementById('eco-sol-data').textContent), PV=window.EcolanePV;
var $=function(s){return root.querySelector(s)};
function eur(v){return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' €'}
function num(v){return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ')}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function kits(list){var all=(list||[]).map(function(v){var p=parseInt(v.o,10),m=String(v.o).replace(',','.').match(/([\d.]+)\s*kWc/i);if(!(p>0))return null;return {id:v.id,price:v.price/100,panels:p,kwc:m?parseFloat(m[1]):p*CFG.wc/1000,url:v.url}}).filter(Boolean),by={};
 all.forEach(function(k){if(!by[k.kwc]||k.price<by[k.kwc].price)by[k.kwc]=k}); // une seule ligne par puissance : la variante la moins chère
 return Object.keys(by).map(function(x){return by[x]}).sort(function(a,b){return a.kwc-b.kwc})}
var K0=kits(CFG.kit), K1=kits(CFG.kitBattery);
var S={cp:'',asp:0,tilt:30,conso:CFG.conso,home:1,bat:0,price:CFG.kwh,sel:1};
function dep(){var c=S.cp;if(!/^\d{5}$/.test(c))return null;if(/^9[78]/.test(c))return 'x';if(c.slice(0,2)==='20')return +c<20200?'2A':'2B';return c.slice(0,2)}
function factor(){var t=[0,15,30,45],i=Math.min(2,Math.floor(S.tilt/15)),a=PV.fac[S.asp+'_'+t[i]],b=PV.fac[S.asp+'_'+t[i+1]];return a+(b-a)*(S.tilt-t[i])/15}
function model(){
 var d=dep(), row=d&&PV.deps[d], f=factor(), y=(row?row[1]:PV.med)*f, mo=(row?row[2]:PV.avg).map(function(v){return v*f});
 var list=S.bat&&K1.length?K1:K0, rate=Math.max(5,(S.bat&&K1.length?CFG.rateBattery:CFG.rate)-(S.home?0:CFG.presence))/100;
 var picks=[]; [0.35,0.6,0.9].forEach(function(t){var best=null;list.forEach(function(k){if(picks.indexOf(k)>-1)return;var e=Math.abs(k.kwc*y-t*S.conso);if(!best||e<best.e)best={k:k,e:e}});if(best)picks.push(best.k)});
 picks.sort(function(a,b){return a.kwc-b.kwc});
 var cards=picks.map(function(k){var prod=k.kwc*y,auto=Math.min(prod*rate,S.conso),sav=auto*S.price+(prod-auto)*CFG.surplus,cum=function(n){var s=0;for(var i=0;i<n;i++)s+=sav*Math.pow(1+CFG.inflation/100,i);return s},pay=0,acc=0;
  for(var i=0;i<40&&acc<k.price;i++){var ys=sav*Math.pow(1+CFG.inflation/100,i);if(acc+ys>=k.price){pay=i+(k.price-acc)/ys;acc=k.price}else acc+=ys}
  return {k:k,prod:prod,auto:auto,share:prod?auto/prod:0,cover:auto/S.conso,sav:sav,pay:pay,c10:cum(10),c20:cum(20),c25:cum(25)}});
 return {d:d,row:row,y:y,mo:mo,cards:cards,rate:rate,bat:S.bat&&K1.length};
}
function chart(m,c){
 var W=720,H=220,L=36,B=26,mx=Math.max.apply(null,m.mo)*c.k.kwc,cm=S.conso/12,top=Math.max(mx,cm)*1.1,bw=(W-L)/12,N=['J','F','M','A','M','J','J','A','S','O','N','D'],s='';
 m.mo.forEach(function(v,i){var h=(v*c.k.kwc/top)*(H-B);s+='<rect x="'+(L+i*bw+6)+'" y="'+(H-B-h)+'" width="'+(bw-12)+'" height="'+h+'" rx="4" fill="#0E3B43"/><text x="'+(L+i*bw+bw/2)+'" y="'+(H-8)+'" text-anchor="middle" font-size="12" fill="#4B676C">'+N[i]+'</text>'});
 var yc=H-B-(cm/top)*(H-B);
 return '<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Production estimée mois par mois">'+s+'<line x1="'+L+'" x2="'+W+'" y1="'+yc+'" y2="'+yc+'" stroke="#7FA314" stroke-width="2" stroke-dasharray="6 5"/><text x="0" y="'+(yc+4)+'" font-size="11" fill="#4B676C">'+num(cm)+'</text></svg>';
}
function render(){
 var m=model(), T=CFG.t, h='';
 if(m.d==='x'){h='<div class="warn">'+esc(T.outside)+'</div>'}
 else{
  h='<div class="cards">'+m.cards.map(function(c,i){return '<article class="card" aria-current="'+(i===Math.min(S.sel,m.cards.length-1))+'"><div class="card__h"><span class="k">'+esc(CFG.tags[i]||'')+'</span><span class="t">'+String(c.k.kwc).replace('.',',')+' kWc</span><span class="m" style="font-size:15px">'+c.k.panels+' panneaux de '+CFG.wc+' Wc'+(m.bat?' · avec batterie':'')+'</span></div><dl><div><dt>Production estimée par an</dt><dd>'+num(c.prod)+' kWh</dd></div><div><dt>Consommée sur place</dt><dd>'+Math.round(c.share*100)+' % · '+num(c.auto)+' kWh<div class="bar"><i style="width:'+Math.round(c.share*100)+'%"></i></div></dd></div><div><dt>Économie estimée la première année</dt><dd>'+eur(c.sav)+'</dd></div><div><dt>Amortissement indicatif</dt><dd>'+(c.pay?String(Math.round(c.pay*10)/10).replace('.',',')+' ans':'plus de 40 ans')+'</dd></div></dl><div class="yrs"><span>10 ans<b>'+eur(c.c10)+'</b></span><span>20 ans<b>'+eur(c.c20)+'</b></span><span>25 ans<b>'+eur(c.c25)+'</b></span></div><div class="card__p"><span class="t">'+eur(c.k.price)+'</span><span class="inc">'+esc(T.badge)+'</span></div><div class="card__a"><a class="b bd" href="'+esc(c.k.url)+'">'+esc(T.choose)+'</a><button type="button" class="b bo" data-sel="'+i+'">'+esc(T.detail)+'</button></div></article>'}).join('')+'</div>';
  var c=m.cards[Math.min(S.sel,m.cards.length-1)];
  if(c)h+='<div class="month"><span class="t" style="font-size:24px">'+esc(T.monthTitle)+' · '+String(c.k.kwc).replace('.',',')+' kWc</span>'+chart(m,c)+'<div class="month__l"><span><i style="background:#0E3B43"></i>Production estimée (kWh)</span><span><i style="background:#7FA314"></i>Votre consommation moyenne par mois</span></div></div>';
  if(!m.cards.length)h='<div class="warn">'+esc(T.none)+'</div>';
 }
 $('[data-out]').innerHTML=h;
 $('[data-yield]').textContent=m.row?num(m.y)+' kWh par kWc et par an · '+m.row[0]+' ('+m.d+')':num(m.y)+' kWh par kWc et par an · '+T.noCp;
 $('[data-rate]').textContent=Math.round(m.rate*100)+' %';
 $('[data-tilt]').textContent=S.tilt+'°';$('[data-conso]').textContent=num(S.conso)+' kWh par an';
 [].forEach.call(root.querySelectorAll('[data-set]'),function(b){var p=b.dataset.set.split(':');b.setAttribute('aria-pressed',String(String(S[p[0]])===p[1]))});
}
root.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;if(b.dataset.set){var p=b.dataset.set.split(':');S[p[0]]=+p[1];render()}else if(b.dataset.sel){S.sel=+b.dataset.sel;render()}});
root.addEventListener('input',function(e){var t=e.target,k=t.dataset.in;if(!k)return;if(k==='cp')S.cp=t.value.trim();else{var v=parseFloat(String(t.value).replace(',','.'));if(!(v>=0))return;S[k]=v}render()});
if(!K1.length){var bt=$('[data-battery]');if(bt)bt.hidden=true}
render();
})();
