/* Configurateur 3D Ecolane. Les prix et les lignes de panier viennent des produits Shopify choisis dans la section. */
(function(){
'use strict';
var $=function(s){return document.querySelector(s)};
var STEPS=['Structure','Dimensions','Toiture','Finitions','Récapitulatif'];
var TITLES=['Structure','Dimensions et usage','Toiture et panneaux','Finitions du bois','Récapitulatif'];
var CFG=JSON.parse(document.getElementById('eco-cfg-data').textContent);
CFG.brackets=CFG.brackets.map(function(v){return {id:v.id,price:v.price,s:parseFloat(String(v.o).replace(',','.'))}}).filter(function(v){return !isNaN(v.s)}).sort(function(x,y){return x.s-y.s});
var FINW=CFG.tints;
function fins(){return FINW}
function fin(){var L=fins(),f=L.filter(function(x){return x[0]===S.fin})[0];if(!f){f=L[0];S.fin=f[0]}return f}
// Règles de structure : valeurs d'essai, à remplacer par les règles validées. Les prix viennent de Shopify.
var R0=CFG.ranges, RULE={wMin:R0.wMin,wMax:R0.wMax,dMin:R0.dMin,dMax:R0.dMax,hMin:R0.hMin,hMax:R0.hMax,spanMax:3.5,inset:0.6,panelW:CFG.panel?CFG.panel.w:1.13,panelL:CFG.panel?CFG.panel.l:2.09,gap:0.03,ov:0.35,monoDeg:5,dblDeg:15};
var S={step:0,w:Math.max(R0.wMin,3),d:Math.max(R0.dMin,5),h:2.4,st:'auto',roof:'mono',cover:'bac',n:6,fin:FINW[0][0],gout:0,clau:0,mat:'bois',pl:'ang',view:'real',ex:{}};
function encode(){return ['w'+Math.round(S.w*10),'d'+Math.round(S.d*10),'h'+Math.round(S.h*100),S.st,S.roof,S.cover,'n'+S.n,S.fin,'g'+S.gout,'c'+S.clau,'bo',S.pl==='ret'?'pr':'pa','x'+CFG.options.map(function(o,i){return S.ex[i]||0}).join('.')].join('-')}
function decode(code){
 var p=(code||'').replace(/^#?c-/,'').split('-'); if(p.length<10) return false;
 var w=parseInt(p[0].slice(1),10)/10,d=parseInt(p[1].slice(1),10)/10,h=parseInt(p[2].slice(1),10)/100;
 if(!(w>=RULE.wMin&&w<=RULE.wMax&&d>=RULE.dMin&&d<=RULE.dMax&&h>=RULE.hMin&&h<=RULE.hMax)) return false;
 S.w=w;S.d=d;S.h=h;
 if(['auto','ados'].indexOf(p[3])>-1)S.st=p[3];
 if(['mono','plat','dbl'].indexOf(p[4])>-1)S.roof=p[4];
 if(['bac','poly'].indexOf(p[5])>-1)S.cover=p[5];
 S.n=parseInt(p[6].slice(1),10)||0;
 S.mat='bois';S.pl=p[11]==='pr'?'ret':'ang';
 if(fins().some(function(f){return f[0]===p[7]}))S.fin=p[7];fin();
 S.gout=p[8]==='g1'?1:0;S.clau=0;S.ex={};
 if(p[12]&&p[12].charAt(0)==='x')p[12].slice(1).split('.').forEach(function(v,i){var q=parseInt(v,10);if(q>0&&CFG.options[i])S.ex[i]=CFG.options[i].unit==='m'?Math.min(q,99):1});
 return true;
}
function persist(){var c=encode();try{history.replaceState(null,'','#c-'+c)}catch(e){try{location.hash='c-'+c}catch(e2){}}try{localStorage.setItem('ecolane-configurateur',c)}catch(e){}}
(function(){var ok=decode(location.hash);if(!ok){try{decode(localStorage.getItem('ecolane-configurateur'))}catch(e){}}})();

// ---------- règles et prix ----------
function derived(){
 var rad=Math.PI/180, a=S.roof==='mono'?RULE.monoDeg*rad:(S.roof==='dbl'?RULE.dblDeg*rad:0);
 var inset=S.pl==='ret'?RULE.inset:0.07, z0=inset, z1=S.d-inset;
 var perSide=Math.max(2,Math.ceil((z1-z0)/RULE.spanMax-0.001)+1), zs=[];
 for(var q=0;q<perSide;q++)zs.push(z0+q*(z1-z0)/(perSide-1));
 fin();
 var sides=S.st==='ados'?1:2, posts=perSide*sides;
 var cols,rows;
 if(S.roof==='dbl'){cols=Math.floor(((S.w/2+RULE.ov)/Math.cos(a))/(RULE.panelW+RULE.gap));rows=Math.floor((S.d+2*RULE.ov)/(RULE.panelL+RULE.gap));}
 else{cols=Math.floor(((S.w+2*RULE.ov)/Math.cos(a))/(RULE.panelW+RULE.gap));rows=Math.floor((S.d+2*RULE.ov)/(RULE.panelL+RULE.gap));}
 var maxP=(S.cover==='poly'||!CFG.panel)?0:cols*rows, minP=CFG.panel?Math.min(CFG.panel.min,maxP):0; if(S.n>maxP)S.n=maxP; if(S.n<minP)S.n=minP;
 var surf=S.w*S.d, br=null; for(var bi=0;bi<CFG.brackets.length;bi++){if(CFG.brackets[bi].s>=surf-1e-6){br=CFG.brackets[bi];break}} if(!br)br=CFG.brackets[CFG.brackets.length-1];
 var m2=br?br.s:Math.ceil(surf), items=[], lines=[];
 function add(o,qty,label,det){if(!o||!(qty>0))return;items.push({id:o.id,quantity:qty});lines.push([label,det,o.price*qty/100])}
 function det(o,qty){return o.unit==='m2'?qty+' m²':(o.unit==='m'?qty+' m':'forfait')}
 if(br)add(br,1,CFG.labels.structure,m2+' m²');
 if(CFG.panel&&S.n)add(CFG.panel,S.n,CFG.labels.panels,S.n+' × '+eur(CFG.panel.price/100));
 if(CFG.tint&&S.fin!==FINW[0][0]){var tq=CFG.tint.unit==='m2'?m2:1;add(CFG.tint,tq,CFG.tint.title,det(CFG.tint,tq))}
 if(CFG.xl&&S.h>CFG.xl.from+1e-6)add(CFG.xl,1,CFG.xl.title,'forfait');
 if(CFG.gutter&&S.gout){var gq=CFG.gutter.unit==='m'?Math.ceil(S.d):(CFG.gutter.unit==='m2'?m2:1);add(CFG.gutter,gq,CFG.gutter.title,det(CFG.gutter,gq))}
 CFG.options.forEach(function(o,k){var on=S.ex[k];if(!on)return;var oq=o.unit==='m2'?m2:(o.unit==='m'?on:1);add(o,oq,o.title,det(o,oq))});
 var total=lines.reduce(function(t,l){return t+l[2]},0);
 var bad=[],warn=[];
 if(S.roof==='dbl'&&S.st==='ados')bad.push('La double pente n\'est pas proposée en version adossée.');
 if(S.w>6)warn.push('Largeur supérieure à 6 m');
 return {a:a,zs:zs,span:(z1-z0)/(perSide-1),perSide:perSide,posts:posts,cols:cols,rows:rows,maxP:maxP,minP:minP,m2:m2,items:items,lines:lines,total:total,bad:bad,warn:warn,cars:S.w>=5.2?2:1};
}
function eur(v){return Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' €'}
function fr(v,k){return v.toFixed(k).replace('.',',')}


// ---------- scène ----------
var app=$('#app'), cv=$('#gl'), renderer, small=window.matchMedia('(max-width:820px)');
try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true})}catch(e){}
var scene=new THREE.Scene(), cam=new THREE.PerspectiveCamera(35,1,0.1,400), ctl, root=new THREE.Group(), envG=new THREE.Group(), dimPts=[], dome, M={}, dirty=120, goal=null;
scene.add(root);scene.add(envG);
var hemi=new THREE.HemisphereLight(0xdfeeff,0x8b9484,0.18), sun=new THREE.DirectionalLight(0xfff0d8,2.6);
scene.add(hemi);scene.add(sun);scene.add(sun.target);
function tex(draw,w,h){var c=document.createElement('canvas');c.width=w||256;c.height=h||256;draw(c.getContext('2d'),c.width,c.height);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
function shade(hex,k){var c=new THREE.Color(hex);c.offsetHSL(0,0,k);return '#'+c.getHexString()}
var seed=7;function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}
function noiseTex(base,amp,n,size,rep){var t=tex(function(g,w,h){g.fillStyle=base;g.fillRect(0,0,w,h);for(var i=0;i<n;i++){g.fillStyle=shade(base,(Math.random()-.5)*amp);var s=size*(.5+Math.random());g.fillRect(Math.random()*w,Math.random()*h,s,s)}},512,512);t.userData={k:rep};return t}
function woodTex(hex){return tex(function(g,w,h){g.fillStyle=hex;g.fillRect(0,0,w,h);for(var i=0;i<140;i++){var x=Math.random()*w;g.strokeStyle=shade(hex,(Math.random()-.5)*0.2);g.globalAlpha=.5;g.lineWidth=.5+Math.random()*2.2;g.beginPath();g.moveTo(x,0);for(var y=0;y<=h;y+=32)g.lineTo(x+Math.sin(y/46+i)*2.4,y);g.stroke()}g.globalAlpha=1},256,512)}
function initScene(){
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=0.6;
 renderer.physicallyCorrectLights=false;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 sun.castShadow=true;var sm=small.matches?1536:3072;sun.shadow.mapSize.set(sm,sm);sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.035;sun.shadow.radius=3;
 ctl=new THREE.OrbitControls(cam,cv);ctl.enableDamping=true;ctl.dampingFactor=0.08;ctl.maxPolarAngle=Math.PI*0.492;ctl.minDistance=4.5;ctl.maxDistance=30;ctl.enablePan=false;ctl.rotateSpeed=0.6;
 // ciel
 function skyGeo(r){var g=new THREE.SphereGeometry(r,32,24),p=g.attributes.position,c=[],top=new THREE.Color(0x3f86c9),hor=new THREE.Color(0xdfeaf0),k=new THREE.Color();
  for(var i=0;i<p.count;i++){var h=Math.max(0,p.getY(i)/r);k.copy(hor).lerp(top,Math.pow(h,0.55));c.push(k.r,k.g,k.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));return g}
 var sky=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,depthWrite:false,fog:false});
 dome=new THREE.Mesh(skyGeo(300),sky);scene.add(dome);
 scene.fog=new THREE.Fog(0xdfeaf0,60,260);
 // reflets : petite scène de ciel convertie en éclairage d'ambiance
 var es=new THREE.Scene();es.add(new THREE.Mesh(skyGeo(50),sky));
 var gr=new THREE.Mesh(new THREE.CircleGeometry(50,24),new THREE.MeshBasicMaterial({color:0x7d8474}));gr.rotation.x=-Math.PI/2;gr.position.y=-0.5;es.add(gr);
 var sd=new THREE.Mesh(new THREE.SphereGeometry(5,12,8),new THREE.MeshBasicMaterial({color:0xffffff}));sd.position.set(22,30,18);es.add(sd);
 var pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,0.02).texture;pm.dispose();
 // matières fixes
 var P=THREE.MeshStandardMaterial, PH=THREE.MeshPhysicalMaterial;
 M.bac=new P({map:tex(function(g,w,h){g.fillStyle='#3a3d3f';g.fillRect(0,0,w,h);for(var x=0;x<w;x+=32){g.fillStyle='#2b2e30';g.fillRect(x,0,5,h);g.fillStyle='#4a4e51';g.fillRect(x+5,0,3,h)}}),roughness:.45,metalness:.6,envMapIntensity:.7});
 M.poly=new PH({color:0xdcebec,transparent:true,opacity:.38,roughness:.1,metalness:0,clearcoat:1});
 M.pv=new PH({map:tex(function(g,w,h){g.fillStyle='#0b1322';g.fillRect(0,0,w,h);g.strokeStyle='#243352';g.lineWidth=2;for(var x=0;x<=w;x+=w/6){g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke()}for(var y=0;y<=h;y+=h/10){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}},192,320),roughness:.12,metalness:.3,clearcoat:1,clearcoatRoughness:.05,envMapIntensity:.8});
 M.alu=new P({color:0xb9bdc0,roughness:.3,metalness:.95});
 M.zinc=new P({color:0x45494c,roughness:.4,metalness:.8});
 M.wall=new P({map:noiseTex('#ece9e2',.03,5000,2,0.5),roughness:.95,envMapIntensity:.6});
 M.carbon=new P({color:0x2a2c2d,roughness:.7});
 M.frame=new P({color:0x1c1e1f,roughness:.5,metalness:.4});
 M.glass=new PH({color:0x0b1014,roughness:.05,metalness:.1,clearcoat:1,envMapIntensity:.55});
 M.win=new PH({color:0x141d23,roughness:.04,metalness:.2,clearcoat:1,envMapIntensity:.7});
 M.gravel=new P({map:noiseTex('#9d978a',.2,14000,2.2,0.45),roughness:1,envMapIntensity:.5});
 M.conc=new P({map:noiseTex('#a3a099',.05,6000,2.5,0.35),roughness:.9,envMapIntensity:.5});
 M.lawn=new P({map:noiseTex('#4c6235',.14,16000,2,0.5),roughness:1,envMapIntensity:.4});
 M.hedge=new P({map:noiseTex('#2f4026',.2,16000,3,0.6),roughness:1,envMapIntensity:.3});
 M.leaf=new P({color:0x34482a,roughness:1,envMapIntensity:.3});
 M.trunk=new P({color:0x4b3a2b,roughness:1});
 M.car=new PH({color:0x23282c,roughness:.34,metalness:.6,clearcoat:1,clearcoatRoughness:.08,envMapIntensity:.75});
 M.tyre=new P({color:0x131415,roughness:.85});
 M.lightF=new P({color:0xffffff,emissive:0xf4f8ff,emissiveIntensity:.6,roughness:.2});
 M.lightR=new P({color:0x7a0d0d,emissive:0xa01010,emissiveIntensity:.5,roughness:.3});
 M.tech=new THREE.MeshBasicMaterial({color:0xffffff,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
 M.techPv=new THREE.MeshBasicMaterial({color:0x0E3B43,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
 M.edge=new THREE.LineBasicMaterial({color:0x0E3B43});
 M.dim=new THREE.LineBasicMaterial({color:0x1F6470});
}
function structMat(){
 var f=fin(); if(M.wood){if(M.wood.map)M.wood.map.dispose();M.wood.dispose()}
 M.wood=S.mat==='alu'?new THREE.MeshStandardMaterial({color:f[2],roughness:.4,metalness:.6}):new THREE.MeshStandardMaterial({map:woodTex(f[2]),roughness:.62,envMapIntensity:.5});
}
function clear(g){for(var i=g.children.length-1;i>=0;i--){var o=g.children[i];g.remove(o);o.traverse(function(n){if(n.geometry)n.geometry.dispose()})}}
function mesh(geo,mat,parent,sh){
 var tech=S.view==='tech', m=new THREE.Mesh(geo,tech?(mat===M.pv?M.techPv:M.tech):mat);
 if(tech){m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo,20),M.edge))}else{m.castShadow=sh!==false;m.receiveShadow=true}
 parent.add(m);return m;
}
function member(len,sx,sz,parent,axis){
 var g=new THREE.BoxGeometry(sx,len,sz), uv=g.attributes.uv;for(var i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*len*0.5);
 var m=mesh(g,M.wood,parent); if(axis==='x')m.rotation.z=Math.PI/2; if(axis==='z')m.rotation.x=Math.PI/2; return m;
}
// boîte en coordonnées « plan » : x largeur, y profondeur, z hauteur
function B(x0,x1,y0,y1,z0,z1,mat,parent,sh){var sx=x1-x0,sy=z1-z0,sz=y1-y0,geo=new THREE.BoxGeometry(sx,sy,sz);
 if(mat.map&&mat.map.userData&&mat.map.userData.k){var k=mat.map.userData.k,uv=geo.attributes.uv,dm=[[sz,sy],[sz,sy],[sx,sz],[sx,sz],[sx,sy],[sx,sy]];for(var i=0;i<uv.count;i++){var f=dm[Math.floor(i/4)];uv.setXY(i,uv.getX(i)*f[0]*k,uv.getY(i)*f[1]*k)}}
 var m=mesh(geo,mat,parent,sh);m.position.set((x0+x1)/2,(z0+z1)/2,(y0+y1)/2);return m}
function roofPlane(g,xc,yc,span,angle,D,withPanels,d){
 var ov=RULE.ov, grp=new THREE.Group();grp.position.set(xc,yc,D/2);grp.rotation.z=angle;g.add(grp);
 var len=span/Math.cos(angle), nR=Math.max(3,Math.round((D+2*ov)/0.62)+1);
 for(var i=0;i<nR;i++){var r=member(len,0.06,0.16,grp,'x');r.position.set(0,0,-D/2-ov+0.03+i*(D+2*ov-0.06)/(nR-1));r.rotation.x=Math.PI/2}
 var deck=mesh(new THREE.BoxGeometry(len+0.08,0.035,D+2*ov+0.08),S.cover==='poly'?M.poly:M.bac,grp);deck.position.y=0.105;
 if(S.cover==='bac'&&S.view!=='tech'){var uv=deck.geometry.attributes.uv;for(var k=0;k<uv.count;k++)uv.setX(k,uv.getX(k)*len*1.6)}
 if(S.cover==='bac'){var fa=mesh(new THREE.BoxGeometry(len+0.12,0.14,0.04),M.carbon,grp);fa.position.set(0,0.07,D/2+ov+0.05)}
 if(withPanels&&S.n>0){
  var pw=RULE.panelW,pl=RULE.panelL,gp=RULE.gap,cols=Math.floor(len/(pw+gp)),rows=d.rows;
  var x0=-(cols*pw+(cols-1)*gp)/2+pw/2, z0=-(rows*pl+(rows-1)*gp)/2+pl/2, placed=0;
  for(var j=0;j<rows&&placed<S.n;j++)for(var c=0;c<cols&&placed<S.n;c++){
   var fr_=mesh(new THREE.BoxGeometry(pw,0.035,pl),M.alu,grp);fr_.position.set(x0+c*(pw+gp),0.14,z0+j*(pl+gp));
   var pv=mesh(new THREE.BoxGeometry(pw-0.04,0.012,pl-0.04),M.pv,grp);pv.position.set(x0+c*(pw+gp),0.162,z0+j*(pl+gp));placed++;
  }
 }
}
function car(parent,cx,z0){
 var L=4.55,Wd=1.84,g=new THREE.Group();g.position.set(cx+Wd/2,0,z0);g.rotation.y=-Math.PI/2;parent.add(g);
 var s=new THREE.Shape();
 s.moveTo(0.06,0.34);s.quadraticCurveTo(-0.02,0.5,0.03,0.78);s.quadraticCurveTo(0.08,0.98,0.3,1.02);s.lineTo(0.72,1.06);
 s.quadraticCurveTo(1.05,1.34,1.55,1.42);s.quadraticCurveTo(2.2,1.46,2.75,1.41);s.quadraticCurveTo(3.15,1.27,3.45,0.98);
 s.quadraticCurveTo(4.05,0.9,4.36,0.8);s.quadraticCurveTo(4.56,0.7,4.55,0.5);s.lineTo(4.5,0.34);
 s.lineTo(3.68+0.43,0.34);s.absarc(3.68,0.36,0.43,0,Math.PI,false);s.lineTo(0.86+0.43,0.34);s.absarc(0.86,0.36,0.43,0,Math.PI,false);s.lineTo(0.06,0.34);
 function taper(geo,d){var p=geo.attributes.position;for(var i=0;i<p.count;i++){var y=p.getY(i);if(y>0.98){var t=Math.min(1,(y-0.98)/0.48);p.setZ(i,d/2+(p.getZ(i)-d/2)*(1-0.13*t))}}geo.computeVertexNormals();return geo}
 var body=mesh(taper(new THREE.ExtrudeGeometry(s,{depth:Wd-0.14,bevelEnabled:true,bevelSize:.07,bevelThickness:.07,bevelSegments:4,curveSegments:16}),Wd-0.14),M.car,g);body.position.z=0.07;
 var w=new THREE.Shape();w.moveTo(1.0,1.03);w.quadraticCurveTo(1.22,1.31,1.58,1.37);w.quadraticCurveTo(2.2,1.41,2.72,1.36);w.quadraticCurveTo(3.08,1.24,3.36,1.0);w.lineTo(1.0,1.03);
 var gl=mesh(taper(new THREE.ExtrudeGeometry(w,{depth:Wd+0.012,bevelEnabled:false,curveSegments:12}),Wd+0.012),M.glass,g,false);gl.position.z=-0.006;
 [0.86,3.68].forEach(function(x){[0.13,Wd-0.13].forEach(function(z){
  var t=mesh(new THREE.CylinderGeometry(.36,.36,.25,28),M.tyre,g);t.rotation.x=Math.PI/2;t.position.set(x,0.36,z);
  var r=mesh(new THREE.CylinderGeometry(.23,.23,.26,20),M.alu,g,false);r.rotation.x=Math.PI/2;r.position.set(x,0.36,z);
 })});
 [0.32,Wd-0.32].forEach(function(z){var f=mesh(new THREE.BoxGeometry(0.05,0.045,0.42),M.lightF,g,false);f.position.set(4.5,0.72,z);var r=mesh(new THREE.BoxGeometry(0.05,0.05,0.44),M.lightR,g,false);r.position.set(0.03,0.86,z)});
}
function tree(parent,x,z,h){
 var t=mesh(new THREE.CylinderGeometry(.09,.14,h*.5,8),M.trunk,parent);t.position.set(x,h*.25,z);
 for(var i=0;i<4;i++){var r=h*(.2+rnd()*.12),b=mesh(new THREE.IcosahedronGeometry(r,1),M.leaf,parent);b.position.set(x+(rnd()-.5)*h*.28,h*(.52+rnd()*.3),z+(rnd()-.5)*h*.28)}
}
function build(){
 if(!renderer)return; structMat(); clear(root); clear(envG); dimPts=[]; seed=7;
 var d=derived(), W=S.w, D=S.d, H=S.h, ov=RULE.ov, ps=0.14, bh=0.22, tech=S.view==='tech';
 var tanA=Math.tan(d.a), hL=S.roof==='mono'?H+W*tanA:H, hR=H;
 for(var i=0;i<d.perSide;i++){
  var z=d.zs[i]; var pr=member(hR,ps,ps,root);pr.position.set(W-ps/2,hR/2,z);
  if(S.st==='auto'){var pl=member(hL,ps,ps,root);pl.position.set(ps/2,hL/2,z)}
 }
 var bl=member(D+2*ov,S.st==='ados'?0.07:ps+0.02,bh,root,'z');bl.position.set(S.st==='ados'?0.035:ps/2,hL+bh/2,D/2);
 var br=member(D+2*ov,ps+0.02,bh,root,'z');br.position.set(W-ps/2,hR+bh/2,D/2);
 if(S.roof==='dbl'){
  var a=d.a, span=W/2+ov, xc=(-ov+W/2)/2, yb=function(x){return H+bh+x*Math.tan(a)+0.08};
  roofPlane(root,xc,yb(xc),span,a,D,false,d);roofPlane(root,W-xc,yb(xc),span,-a,D,true,d);
  var ridge=member(D+2*ov,0.1,0.2,root,'z');ridge.position.set(W/2,H+bh+(W/2)*Math.tan(a)-0.02,D/2);
  for(var t=0;t<d.perSide;t++){var e=member(W,0.08,0.18,root,'x');e.position.set(W/2,H+bh/2,d.zs[t]);e.rotation.x=Math.PI/2}
 }else{roofPlane(root,W/2,(hL+hR)/2+bh+0.08,W+2*ov,-d.a,D,true,d)}
 if(S.gout){var gy=hR+bh-0.02, gx=W+ov+0.06;
  var gu=mesh(new THREE.CylinderGeometry(.06,.06,D+2*ov,12,1,true,0,Math.PI),M.zinc,root);gu.rotation.x=Math.PI/2;gu.rotation.z=Math.PI/2;gu.position.set(gx,gy,D/2);
  var dp=mesh(new THREE.CylinderGeometry(.04,.04,gy,12),M.zinc,root);dp.position.set(W+0.03,gy/2,d.zs[d.zs.length-1])}
 if(S.clau){for(var b=0;b<12;b++){var sl=member(D-0.2,0.025,0.11,root,'z');sl.position.set(W-ps/2,0.3+b*0.155,D/2)}}
 if(!tech){
  B(-200,200,-200,200,-0.2,-0.005,M.gravel,envG,false);
  B(-0.25,W+0.5,-0.3,34,0,0.03,M.conc,envG,false);
  B(W+1.2,90,-2.0,70,0,0.02,M.lawn,envG,false);
  B(-0.25,45,-3.6,-2.4,0,2.0,M.hedge,envG);
  B(-90,90,-36,-32,0,7.5,M.hedge,envG,false);
  // maison
  var hx=S.st==='ados'?0.3:0, wh=Math.max(3.15,hL+bh+0.5), hy1=S.st==='ados'?Math.max(4.6,D+0.9):4.6;
  B(-11+hx,-0.3+hx,-2.4,hy1,0,wh,M.wall,envG);
  B(-8.7+hx,-2.5+hx,hy1-0.02,hy1+0.03,0.15,2.75,M.frame,envG);
  B(-8.6+hx,-2.6+hx,hy1,hy1+0.045,0.25,2.65,M.win,envG,false);
  for(var q=1;q<4;q++)B(-8.6+hx+q*1.5-0.025,-8.6+hx+q*1.5+0.025,hy1+0.03,hy1+0.055,0.25,2.65,M.frame,envG,false);
  B(-11+hx,-3.2+hx,-2.4,3.2,wh,wh+2.85,M.carbon,envG);
  B(-9.8+hx,-5.0+hx,3.2,3.24,wh+0.55,wh+2.25,M.win,envG,false);
  B(-11.3+hx,(S.st==='ados'?-0.3:0)+hx,-2.7,hy1+0.5,wh,wh+0.18,M.wall,envG);
  B(-11.3+hx,-2.9+hx,-2.7,3.5,wh+2.85,wh+3.03,M.wall,envG);
  B(-9.5+hx,-0.3+hx,hy1,hy1+3,0,0.12,M.conc,envG);
  if(S.st!=='ados')B(-0.305,-0.28,1.2,2.3,0.05,2.2,M.win,envG,false);
  for(var c=0;c<d.cars;c++)car(envG,d.cars===2?W*(c?0.74:0.26):W/2,(D-4.55)/2+0.1);
  
 }else{
  var y=0.02, L=function(a,b){root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a[0],a[1],a[2]),new THREE.Vector3(b[0],b[1],b[2])]),M.dim))};
  L([0,y,D+1],[W,y,D+1]);L([0,y,D+0.8],[0,y,D+1.2]);L([W,y,D+0.8],[W,y,D+1.2]);
  L([W+1,y,0],[W+1,y,D]);L([W+0.8,y,0],[W+1.2,y,0]);L([W+0.8,y,D],[W+1.2,y,D]);
  L([W+0.5,0,0],[W+0.5,hR,0]);L([W+0.3,0,0],[W+0.7,0,0]);L([W+0.3,hR,0],[W+0.7,hR,0]);
  var gh=new THREE.GridHelper(30,30,0xC9D8D2,0xDCE8E3);gh.position.set(W/2,0,D/2);root.add(gh);
  dimPts=[[new THREE.Vector3(W/2,hL+1.2,D/2),d.posts+' poteaux · entraxe '+fr(d.span,2)+' m'],[new THREE.Vector3(W/2,0,D+1),fr(W,2)+' m'],[new THREE.Vector3(W+1,0,D/2),fr(D,2)+' m'],[new THREE.Vector3(W+0.5,hR/2,0),fr(H,2)+' m']];
 }
 sun.position.set(W/2+9,13,D/2+8);sun.target.position.set(W/2-2,0,D/2);
 var sc=sun.shadow.camera, r=Math.max(W,D)+9;sc.left=-r;sc.right=r;sc.top=r;sc.bottom=-r;sc.near=1;sc.far=60;sc.updateProjectionMatrix();
 sun.visible=!tech;hemi.intensity=tech?1.6:0.18;dome.visible=!tech;scene.fog.near=tech?1e5:60;scene.fog.far=tech?2e5:260;
 scene.background=tech?new THREE.Color(0xF1F5F2):null;
 app.classList.toggle('tech',tech);
 ctl.target.set(W/2,1.25,D/2);
 var dd=$('#dims');dd.innerHTML='';dimPts.forEach(function(p){var e=document.createElement('div');e.className='dim';e.textContent=p[1];dd.appendChild(e);p[2]=e});
 dirty=120;
}
var VIEWS={'3/4':[0.9,0.2,1.3],'Face':[0,0.14,1.7],'Côté':[1.8,0.14,0.1],'Dessus':[0.001,2.1,0.02]};
function setView(name,now){var v=VIEWS[name], k=Math.max(S.w,S.d)*1.05+(small.matches?7.5:7);goal=new THREE.Vector3(S.w/2+v[0]*k,1.25+v[1]*k,S.d/2+v[2]*k);if(now){cam.position.copy(goal);goal=null}dirty=160}
function size(){if(!renderer)return;var w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);cam.aspect=w/h;cam.fov=cam.aspect<1?46:35;
 if(small.matches)cam.clearViewOffset();else{var off=Math.min(220,w*0.16);cam.setViewOffset(w,h,off,0,w,h)}
 cam.updateProjectionMatrix();dirty=60}
function loop(){
 requestAnimationFrame(loop); if(document.hidden)return;
 if(goal){cam.position.lerp(goal,0.12);if(cam.position.distanceTo(goal)<0.03)goal=null;dirty=Math.max(dirty,2)}
 if(ctl.update())dirty=Math.max(dirty,2);
 if(dirty<=0)return; dirty--;
 renderer.render(scene,cam);
 if(dimPts.length){var w=cv.clientWidth,h=cv.clientHeight;dimPts.forEach(function(p){var v=p[0].clone().project(cam);p[2].style.left=((v.x+1)/2*w)+'px';p[2].style.top=((1-v.y)/2*h)+'px';p[2].style.display=v.z<1?'block':'none'})}
}
// ---------- interface ----------
function el(tag,attrs,html){var e=document.createElement(tag);for(var k in attrs)e.setAttribute(k,attrs[k]);if(html!=null)e.innerHTML=html;return e}
function slider(key,label,min,max,step){
 var w=el('div'),id='f-'+key;
 w.innerHTML='<div class="row"><label for="'+id+'">'+label+'</label><span><input type="number" id="'+id+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+S[key]+'" aria-label="'+label+' en mètres"> <span class="m">m</span></span></div><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+S[key]+'" aria-label="'+label+', curseur">';
 var n=w.querySelector('input[type=number]'),r=w.querySelector('input[type=range]');
 r.addEventListener('input',function(){S[key]=parseFloat(r.value);n.value=S[key];refresh(false)});
 n.addEventListener('change',function(){var v=parseFloat(String(n.value).replace(',','.'));if(isNaN(v))v=S[key];v=Math.min(max,Math.max(min,v));S[key]=Math.round(v*100)/100;n.value=S[key];r.value=S[key];refresh(false)});
 return w;
}
function choice(key,opts){
 var g=el('div',{class:'seg'});
 opts.forEach(function(o){var b=el('button',{class:'opt',type:'button','aria-pressed':String(S[key]===o[0])},o[1]+(o[2]?'<small>'+o[2]+'</small>':''));if(o[3])b.disabled=true;b.addEventListener('click',function(){S[key]=o[0];refresh(true)});g.appendChild(b)});
 return g;
}
function toggle(key,label,sub){var b=el('button',{class:'opt',type:'button','aria-pressed':String(!!S[key])},label+'<small>'+sub+'</small>');b.addEventListener('click',function(){S[key]=S[key]?0:1;refresh(true)});return b}
function kv(a,b){return el('div',{class:'kv'},'<span>'+a+'</span><span>'+b+'</span>')}
function price(o){return eur(o.price/100)+(o.unit==='m2'?' le m²':(o.unit==='m'?' le mètre':''))}
function panel(){
 var d=derived(), b=$('#body');b.innerHTML='';
 b.appendChild(el('div',null,'<span class="step">Étape '+(S.step+1)+' sur 5</span><h1 class="t">'+TITLES[S.step]+'</h1>'));
 if(S.step===0){
  b.appendChild(el('div',{class:'lab'},'Implantation'));b.appendChild(choice('st',[['auto','Autoportante','Quatre côtés libres'],['ados','Adossée','Fixée à la maison']]));
  b.appendChild(el('div',{class:'lab'},'Forme de la toiture'));b.appendChild(choice('roof',[['mono','Monopente','5°'],['plat','Plate',''],['dbl','Double pente','15°',S.st==='ados']]));
  b.appendChild(el('div',{class:'lab'},'Disposition des poteaux'));b.appendChild(choice('pl',[['ang','Aux angles','Portée maximale'],['ret','En retrait de 60 cm','Manœuvre plus facile']]));
  b.appendChild(kv('Matériau','Bois'));
 }else if(S.step===1){
  var us=el('div',{class:'seg'});[['1 voiture',3,5,2.4],['2 voitures',5.5,5.5,2.4],['Véhicule haut',3.5,7,3.2]].forEach(function(u){var x=el('button',{class:'opt',type:'button','aria-pressed':String(S.w===u[1]&&S.d===u[2]&&S.h===u[3])},u[0]+'<small>'+fr(u[1],1)+' × '+fr(u[2],1)+' m</small>');x.addEventListener('click',function(){S.w=u[1];S.d=u[2];S.h=u[3];refresh(true)});us.appendChild(x)});
  b.appendChild(us);
  b.appendChild(slider('w','Largeur',RULE.wMin,RULE.wMax,0.1));b.appendChild(slider('d','Profondeur',RULE.dMin,RULE.dMax,0.1));b.appendChild(slider('h','Hauteur libre',RULE.hMin,RULE.hMax,0.05));
  b.appendChild(kv('Surface couverte','<span id="surf">'+fr(S.w*S.d,1)+' m²</span>'));
  b.appendChild(kv('Poteaux',d.posts+' · entraxe '+fr(d.span,2)+' m'));
 }else if(S.step===2){
  if(CFG.cover){b.appendChild(el('div',{class:'lab'},'Couverture'));b.appendChild(choice('cover',[['bac','Bac acier','Anthracite'],['poly','Polycarbonate','Sans panneau']]))}
  if(CFG.panel){
   var st=el('div',{class:'stp'},'<button type="button" aria-label="Retirer un panneau">−</button><div><b>'+S.n+' panneau'+(S.n>1?'x':'')+'</b><span class="m" style="font-size:14px;display:block;text-align:center">'+fr(S.n*CFG.panel.wc/1000,1)+' kWc · '+CFG.panel.wc+' Wc par panneau</span></div><button type="button" aria-label="Ajouter un panneau">+</button>');
   var bt=st.querySelectorAll('button');bt[0].addEventListener('click',function(){S.n=Math.max(d.minP,S.n-1);refresh(true)});bt[1].addEventListener('click',function(){S.n=Math.min(d.maxP,S.n+1);refresh(true)});
   b.appendChild(st);b.appendChild(el('span',{class:'m',style:'font-size:14px;text-align:center'},'De '+d.minP+' à '+d.maxP+' panneaux sur cette toiture · '+eur(CFG.panel.price/100)+' le panneau posé'));
  }
  if(CFG.gutter)b.appendChild(toggle('gout',CFG.gutter.title,price(CFG.gutter)));
 }else if(S.step===3){
  if(FINW.length>1&&CFG.tint){
   var sw=el('div',{class:'row',style:'justify-content:flex-start;gap:12px;flex-wrap:wrap'});
   fins().forEach(function(f){var x=el('button',{class:'sw',type:'button',title:f[1],'aria-label':f[1],'aria-pressed':String(S.fin===f[0]),style:'background:'+f[2]});x.addEventListener('click',function(){S.fin=f[0];refresh(true)});sw.appendChild(x)});
   b.appendChild(sw);b.appendChild(kv('Teinte',fin()[1]));
   b.appendChild(el('span',{class:'m',style:'font-size:14px'},FINW[0][1]+' : compris. Autre teinte : '+CFG.tint.title.toLowerCase()+', '+price(CFG.tint)+'.'));
  }
  if(CFG.options.length){
   b.appendChild(el('div',{class:'lab'},CFG.labels.options));var xo=el('div',{class:'xopt'});
   CFG.options.forEach(function(o,k){
    var on=S.ex[k], x=el('button',{class:'opt',type:'button','aria-pressed':String(!!on)},o.title+'<small>'+price(o)+(o.hint?' · '+o.hint:'')+'</small>');
    x.addEventListener('click',function(){if(S.ex[k])delete S.ex[k];else S.ex[k]=o.unit==='m'?10:1;refresh(true)});xo.appendChild(x);
    if(on&&o.unit==='m'){var ms=el('div',{class:'mstep'},'<button type="button" aria-label="Retirer un mètre">−</button><span>'+on+' m</span><button type="button" aria-label="Ajouter un mètre">+</button>');var mb=ms.querySelectorAll('button');mb[0].addEventListener('click',function(){S.ex[k]=Math.max(1,S.ex[k]-1);refresh(true)});mb[1].addEventListener('click',function(){S.ex[k]=Math.min(99,S.ex[k]+1);refresh(true)});xo.appendChild(ms)}
   });b.appendChild(xo);
  }
 }else{
  [['Dimensions',fr(S.w,2)+' × '+fr(S.d,2)+' m · hauteur '+fr(S.h,2)+' m'],['Structure','Bois, '+(S.st==='ados'?'adossée':'autoportante')+', '+{mono:'monopente',plat:'toit plat',dbl:'double pente'}[S.roof]+', '+d.posts+' poteaux'],['Couverture',S.cover==='bac'?'Bac acier':'Polycarbonate'],['Panneaux',S.n?S.n+' × '+CFG.panel.wc+' Wc ('+fr(S.n*CFG.panel.wc/1000,1)+' kWc)':'Aucun'],['Finition',fin()[1]],['Installation','<span class="inc">Incluse</span>']].forEach(function(r){b.appendChild(kv(r[0],r[1]))});
  b.appendChild(el('div',{class:'note'},CFG.labels.note));
 }
 d.bad.forEach(function(t){b.appendChild(el('div',{class:'note bad'},'<b>Configuration incompatible.</b> '+t))});
 if(d.warn.length)b.appendChild(el('div',{class:'note warn'},'<b>Validation technique nécessaire.</b> '+d.warn.join(', ')+'. Vous pouvez continuer.'));
 var st2=$('#steps');st2.innerHTML='';STEPS.forEach(function(t,i){var x=el('button',{type:'button',role:'tab','aria-current':String(i===S.step)},(i+1)+' · '+t);x.addEventListener('click',function(){S.step=i;refresh(true)});st2.appendChild(x)});
 $('#mstep').textContent=(S.step+1)+' / 5 · '+STEPS[S.step];
 prices(d);
}
function prices(d){
 var L=$('#lines');L.innerHTML='';d.lines.forEach(function(l){L.appendChild(el('div',null,'<span>'+l[0]+' · '+l[1]+'</span><span>'+eur(l[2])+'</span>'))});
 L.appendChild(el('div',null,'<span>Installation</span><span class="ok">Incluse</span>'));
 var er=$('#err');if(er)er.textContent='';
 $('#total').textContent=eur(d.total);
 $('#pnote').textContent=small.matches?CFG.labels.priceNoteMobile:CFG.labels.priceNote;
 var nx=$('#next');nx.textContent=S.step<4?'Continuer':CFG.labels.cart;nx.disabled=d.bad.length>0;
 var s=$('#surf');if(s)s.textContent=fr(S.w*S.d,1)+' m²';
 fit();
}
function fit(){var pn=$('#panel');if(small.matches){pn.style.maxHeight='';return}pn.style.maxHeight='calc(100% - '+(92+$('#price').offsetHeight+24+12)+'px)'}
function refresh(full){build();persist();if(full)panel();else prices(derived())}
function savePop(){
 var p=$('#pop');if(!p.hidden){p.hidden=true;return}
 p.hidden=false;p.innerHTML='<b>Votre configuration est enregistrée</b><span class="m" style="font-size:14px">Gardez ce lien pour la retrouver à l\'identique.</span><input type="text" id="code" aria-label="Lien de la configuration" readonly value="'+location.href.split('#')[0]+'#c-'+encode()+'"><div class="row"><button class="ghost" type="button" id="cp">Copier le lien</button><a class="ghost" style="display:inline-flex;align-items:center;text-decoration:none" href="'+CFG.back+'">Quitter</a><button class="ghost" type="button" id="cl">Fermer</button></div>';
 p.querySelector('#cp').addEventListener('click',function(){var i=p.querySelector('#code');i.select();var t=this;(navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(i.value):Promise.reject()).then(function(){t.textContent='Copié'},function(){t.textContent='Sélectionné'})});
 p.querySelector('#cl').addEventListener('click',function(){p.hidden=true});
}
function addToCart(btn){
 var d=derived(), code=encode(), main={'Configuration':code,'Dimensions':fr(S.w,2)+' × '+fr(S.d,2)+' m, hauteur '+fr(S.h,2)+' m','Structure':(S.st==='ados'?'Adossée':'Autoportante')+', '+{mono:'monopente',plat:'toit plat',dbl:'double pente'}[S.roof]+', '+d.posts+' poteaux '+(S.pl==='ret'?'en retrait':'aux angles'),'Teinte':fin()[1]};
 var items=d.items.map(function(it,i){return {id:it.id,quantity:it.quantity,properties:i===0?main:{'Pour':CFG.title,'Configuration':code}}});
 if(!items.length)return; btn.disabled=true;btn.textContent='Ajout…';
 fetch(CFG.root+'cart/add.js',{method:'POST',headers:{'Content-Type':'application/json','X-Requested-With':'XMLHttpRequest'},body:JSON.stringify({items:items})})
  .then(function(res){return res.json().then(function(j){if(!res.ok)throw new Error(j.description||j.message||'');return j})})
  .then(function(){location.href=CFG.root+'cart'})
  .catch(function(e){btn.disabled=false;btn.textContent=CFG.labels.cart;$('#err').textContent=CFG.labels.cartError+(e&&e.message?' ('+e.message+')':'')});
}
$('#next').addEventListener('click',function(){if(S.step<4){S.step++;refresh(true);$('#body').scrollTop=0}else addToCart(this)});
$('#save').addEventListener('click',savePop);$('#msave').addEventListener('click',savePop);
$('#grab').addEventListener('click',function(){app.classList.toggle('min');size()});
$('#mode').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;S.view=b.dataset.v;[].forEach.call(this.children,function(x){x.setAttribute('aria-pressed',String(x===b))});refresh(false)});
Object.keys(VIEWS).forEach(function(n){var b=el('button',{type:'button'},n);b.addEventListener('click',function(){setView(n)});$('#views').appendChild(b)});
window.addEventListener('resize',function(){size();fit()});
if(renderer){initScene();size();build();setView('3/4',true);loop()}else{cv.insertAdjacentHTML('afterend','<p style="position:absolute;left:24px;top:100px;max-width:420px">La 3D n\'est pas disponible sur cet appareil. Les réglages et le prix restent utilisables.</p>')}
panel();

})();
