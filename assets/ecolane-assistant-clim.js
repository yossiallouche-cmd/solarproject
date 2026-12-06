/* Assistant climatisation Ecolane. Produits, variantes et prix lus dans la collection choisie. Règles de puissance : valeurs de départ réglables dans la section. */
(function(){
'use strict';
var root=document.getElementById('eco-clim'); if(!root)return;
var CFG=JSON.parse(document.getElementById('eco-clim-data').textContent);
var $=function(s){return root.querySelector(s)};
function eur(c){return Math.round(c/100).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' €'}
function fr(v,k){return v.toFixed(k).replace('.',',')}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
// modèles : produits dont une option indique le nombre de pièces ; une option « puissance » fixe celle de la pièce principale
function numOf(t){var m=String(t).replace(',','.').match(/[\d.]+/);return m?parseFloat(m[0]):NaN}
var models=CFG.products.map(function(p){
 var ri=-1,pi=-1;p.options.forEach(function(n,i){var l=n.toLowerCase();if(l.indexOf(CFG.roomsOption.toLowerCase())>-1)ri=i;else if(l.indexOf(CFG.powerOption.toLowerCase())>-1)pi=i});
 if(ri<0)return null; var sizes={},n=0;
 p.variants.forEach(function(v){var k=parseInt(v.o[ri],10);if(!(k>0))return;if(!sizes[k]){sizes[k]=[];n++}sizes[k].push({id:v.id,price:v.price,label:v.o[ri],kw:pi<0?null:numOf(v.o[pi]),plabel:pi<0?'':v.o[pi]})});
 for(var k in sizes)sizes[k].sort(function(x,y){return (x.kw||0)-(y.kw||0)||x.price-y.price});
 return n?{p:p,sizes:sizes}:null;
}).filter(Boolean);
function parts(n,ks){var out=[];(function go(rest,max,cur){if(rest===0){out.push(cur);return}ks.forEach(function(k){if(k<=max&&k<=rest)go(rest-k,k,cur.concat([k]))})})(n,99,[]);return out}
function pick(m,k,need){var L=m.sizes[k],ok=L.filter(function(v){return v.kw==null||isNaN(v.kw)||v.kw>=need-0.05});if(ok.length)return {v:ok.reduce(function(x,y){return y.price<x.price?y:x}),enough:true};return {v:L[L.length-1],enough:false}}
// chaque groupe extérieur reçoit une des pièces les plus exigeantes comme pièce principale
function offer(m,needs){
 var ks=Object.keys(m.sizes).map(Number).sort(function(x,y){return y-x}),best=null;
 parts(needs.length,ks).forEach(function(pt){var price=0,units=[],ok=true;pt.forEach(function(k,i){var u=pick(m,k,needs[i]);price+=u.v.price;units.push({k:k,v:u.v});if(!u.enough)ok=false});
  if(!best||(ok&&!best.ok)||(ok===best.ok&&price<best.price))best={price:price,units:units,ok:ok}});
 return best;
}
var NAMES=CFG.roomNames, DEF=[30,12,12,12,10,12,12,12];
var S={step:0,q:0,iso:'mid',rooms:[]};
function setRooms(n){while(S.rooms.length<n)S.rooms.push({m2:DEF[S.rooms.length]||12,exp:'eo'});S.rooms.length=n}
function kw(r){return r.m2*CFG.wpm[S.iso]*({n:1-CFG.expo/100,eo:1,s:1+CFG.expo/100}[r.exp])/1000}
function calc(){
 var n=S.rooms.length,needs=S.rooms.map(kw).sort(function(x,y){return y-x}),total=needs.reduce(function(t,v){return t+v},0);
 var offers=n?models.map(function(m){var c=offer(m,needs);return c?{m:m,c:c}:null}).filter(Boolean).sort(function(a,b){return a.c.price-b.c.price}):[];
 var big=S.rooms.filter(function(r){return r.m2>CFG.roomMax}).length;
 return {n:n,total:total,offers:offers,big:big};
}
function unitsText(m,units){var cnt={},ord=[];units.forEach(function(u){var t=u.v.label+(u.v.plabel?' · '+u.v.plabel:'');if(!cnt[t]){cnt[t]=0;ord.push(t)}cnt[t]++});return ord.map(function(t){return cnt[t]+' × '+t}).join(' + ')}
function tiers(offers){if(offers.length<=3)return offers;return [offers[0],offers[Math.floor((offers.length-1)/2)],offers[offers.length-1]]}
function render(){
 var d=calc(), main=$('.clim__main'), h='';
 root.classList.toggle('is-result',S.step===2);
 [].forEach.call(root.querySelectorAll('.steps li'),function(li,i){li.classList.toggle('done',i<S.step);if(i===S.step)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
 if(S.step===0&&S.q===0){
  h='<p class="k">'+esc(CFG.t.q1k)+'</p><h2 class="t">'+esc(CFG.t.q1)+'</h2><div class="choices">';
  for(var i=1;i<=CFG.maxRooms;i++)h+='<button type="button" class="choice" data-rooms="'+i+'">'+i+' pièce'+(i>1?'s':'')+'</button>';
  h+='</div><p class="note">'+esc(CFG.t.more)+'</p>';
 }else if(S.step===0){
  h='<button type="button" class="back" data-back>‹ Retour</button><p class="k">'+esc(CFG.t.q2k)+'</p><h2 class="t">'+esc(CFG.t.q2)+'</h2><div class="choices">'+
   [['good',CFG.t.isoGood,CFG.t.isoGoodHint],['mid',CFG.t.isoMid,CFG.t.isoMidHint],['low',CFG.t.isoLow,CFG.t.isoLowHint]].map(function(o){return '<button type="button" class="choice" data-iso="'+o[0]+'">'+esc(o[1])+'<small>'+esc(o[2])+'</small></button>'}).join('')+'</div>';
 }else if(S.step===1){
  h='<button type="button" class="back" data-back>‹ Retour</button><div><h2 class="t">'+esc(CFG.t.roomsTitle)+'</h2><p class="m" style="margin:10px 0 0">'+esc(CFG.t.roomsText)+'</p></div><div class="rooms">'+
   S.rooms.map(function(r,i){return '<div class="room"><span class="room__n">'+esc(NAMES[i]||('Pièce '+(i+1)))+'</span><span class="room__m"><input type="number" min="5" max="120" value="'+r.m2+'" data-m2="'+i+'" aria-label="Surface, '+esc(NAMES[i]||'')+'"><span class="m">m²</span></span><div class="seg" role="group" aria-label="Exposition">'+[['n','Nord'],['eo','Est / Ouest'],['s','Sud']].map(function(e){return '<button type="button" data-exp="'+i+':'+e[0]+'" aria-pressed="'+(r.exp===e[0])+'">'+e[1]+'</button>'}).join('')+'</div><span class="t room__k" data-kw="'+i+'">'+fr(kw(r),1)+' kW</span><button type="button" class="room__x" data-del="'+i+'" aria-label="Retirer cette pièce"'+(S.rooms.length<2?' disabled':'')+'>×</button></div>'}).join('')+'</div>'+
   (S.rooms.length<CFG.maxRooms?'<button type="button" class="b bo" data-add style="align-self:flex-start">+ Ajouter une pièce</button>':'')+
   '<div data-warn></div><p class="note">'+esc(CFG.t.special)+'</p>';
 }else{
  h='<button type="button" class="back" data-back>‹ Modifier mes pièces</button><div><p class="k">'+d.n+' pièce'+(d.n>1?'s':'')+' · besoin estimé '+fr(d.total,1)+' kW</p><h2 class="t">'+esc(CFG.t.resultTitle)+'</h2></div>';
  var tl=tiers(d.offers);
  if(!tl.length)h+='<div class="warn">'+esc(CFG.t.none)+'</div>';
  h+='<div class="tiers">'+tl.map(function(o,i){var p=o.m.p,g=o.c.units.length;return '<article class="tier"><div class="tier__im">'+(p.image?'<img src="'+esc(p.image)+'" alt="" loading="lazy">':'')+'</div><div class="tier__in"><span class="k">'+esc(tl.length===3?CFG.tierNames[i]:p.vendor)+'</span><h3 class="t">'+esc(p.title)+'</h3><span class="tier__u">'+esc(unitsText(o.m,o.c.units))+(g>1?' · '+g+' groupes extérieurs':'')+'</span><div class="tier__p"><span class="t">'+eur(o.c.price)+'</span><span class="inc">'+esc(CFG.t.badge)+'</span></div><div class="tier__a"><button type="button" class="b bd" data-cart="'+i+'">'+esc(CFG.t.cart)+'</button><a class="b bo" href="'+esc(p.url)+'">'+esc(CFG.t.see)+'</a></div></div></article>'}).join('')+'</div>'+
   ((d.big||tl.some(function(o){return !o.c.ok}))?'<div class="warn">'+esc(CFG.t.big)+'</div>':'')+'<p class="note" data-err role="alert"></p><p class="note">'+esc(CFG.t.note)+'</p>';
 }
 main.innerHTML=h; side(d);
}
function side(d){
 d=d||calc(); var best=S.rooms.length?d.offers[0]:null, s=$('.sum');
 s.innerHTML='<span class="inc" style="align-self:flex-start">'+esc(CFG.t.sumBadge)+'</span><dl><div><dt>Besoin estimé</dt><dd><span class="t">'+(S.rooms.length?fr(d.total,1)+' kW':'—')+'</span></dd></div><div><dt>Solution proposée</dt><dd><span class="t">'+(S.rooms.length?d.n+' unité'+(d.n>1?'s':'')+' intérieure'+(d.n>1?'s':''):'—')+'</span><span>'+(best?esc(unitsText(best.m,best.c.units)):'')+'</span></dd></div><div><dt>'+(best?'Dès '+eur(best.c.price)+' installé':'')+'</dt><dd><small>'+esc(CFG.t.sumNote)+'</small></dd></div></dl>'+
  (S.step===1?'<button type="button" class="b bl" data-result'+(best?'':' disabled')+'>'+esc(CFG.t.resultBtn)+'</button>':'')+'<small>'+esc(CFG.t.rule.replace('[w]',CFG.wpm[S.iso]).replace('[e]',CFG.expo))+'</small>';
 var w=root.querySelector('[data-warn]'); if(w)w.innerHTML=d.big?'<div class="warn">'+esc(CFG.t.big)+'</div>':'';
}
root.addEventListener('click',function(e){
 var b=e.target.closest('button'); if(!b)return; var ds=b.dataset;
 if(ds.rooms){setRooms(+ds.rooms);S.q=1;render()}
 else if(ds.iso){S.iso=ds.iso;S.step=1;render()}
 else if('back' in ds){if(S.step===2)S.step=1;else if(S.step===1){S.step=0;S.q=1}else S.q=0;render()}
 else if(ds.exp){var p=ds.exp.split(':');S.rooms[+p[0]].exp=p[1];render()}
 else if(ds.del){S.rooms.splice(+ds.del,1);render()}
 else if('add' in ds){setRooms(S.rooms.length+1);render()}
 else if('result' in ds){S.step=2;render();window.scrollTo(0,0)}
 else if(ds.cart){
  var d=calc(),o=tiers(d.offers)[+ds.cart]; if(!o)return; var q={};o.c.units.forEach(function(u){q[u.v.id]=(q[u.v.id]||0)+1});
  var props={'Pièces':S.rooms.map(function(r,i){return (NAMES[i]||'Pièce')+' '+r.m2+' m²'}).join(', '),'Besoin estimé':fr(d.total,1)+' kW','Isolation':{good:CFG.t.isoGood,mid:CFG.t.isoMid,low:CFG.t.isoLow}[S.iso]};
  var items=Object.keys(q).map(function(k){return {id:+k,quantity:q[k],properties:props}});
  b.disabled=true;
  fetch(CFG.root+'cart/add.js',{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'XMLHttpRequest'},body:JSON.stringify({items:items})})
   .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.description||'');return j})}).then(function(){location.href=CFG.root+'cart'})
   .catch(function(er){b.disabled=false;root.querySelector('[data-err]').textContent=CFG.t.cartError+(er.message?' ('+er.message+')':'')});
 }
});
root.addEventListener('input',function(e){var i=e.target.dataset.m2;if(i==null)return;var v=parseFloat(e.target.value);if(!(v>0))return;S.rooms[+i].m2=Math.min(120,v);var k=root.querySelector('[data-kw="'+i+'"]');if(k)k.textContent=fr(kw(S.rooms[+i]),1)+' kW';side()});
render();
})();
