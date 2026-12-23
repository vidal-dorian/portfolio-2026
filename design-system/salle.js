/* @ds-bundle: {"format":4,"namespace":"SalleProjection","components":[{"name":"Galerie"},{"name":"FicheProjet"},{"name":"Reglette"},{"name":"EnTete"},{"name":"VueOuverte"},{"name":"Bouton"},{"name":"SectionContact"}]} */
/* Copie du design system « Salle de projection », avec six ajouts propres à ce site :
   - o.liens      : liens texte à côté du bouton de contact ;
   - p.principal  : le nom devient le <h1> de la page et sort de la liste des projets ;
   - p.repere     : nom affiché sur la réglette, s'il diffère du titre ;
   - p.action     : { libelle, faire } remplace « Ouvrir le projet » ;
   - p.detail     : { libelle, lien } ajoute un lien dans la vue ouverte ;
   - la scène se met en pause et rend le clavier quand une page <dialog> est ouverte. */
(()=>{
const page=()=>document.querySelector('dialog[open]');
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const bouton=(x,f)=>{const b=el('button','sp-btn',x);b.type='button';if(f)b.onclick=f;return b};

function galerie(racine,o){
 const P=o.projets,N=P.length,THREE=o.THREE||window.THREE,calme=matchMedia('(prefers-reduced-motion:reduce)'),boite=o.defileur||null;
 const css=getComputedStyle(document.documentElement),T=(n,d)=>{const v=parseFloat(css.getPropertyValue('--scene-'+n));return isNaN(v)?d:v};
 const TILT=T('tilt',.66),BEND=T('bend',.42),BAND=Math.max(.001,T('band',.17)),MUR=T('wall-light',.5),GRID=T('grid',.13),CROIX=T('marks',.75),PTR=T('pointer',1),HOLD=Math.min(.45,T('hold',.18)),DAMP=T('damping',6.5),LONG=T('length',130)/100;
 const fin=new AbortController(),on=(t,e,f,x)=>t.addEventListener(e,f,{signal:fin.signal,...x});

 /* 1. Structure HTML : elle reste lisible sans 3D */
 racine.classList.add('sp-galerie');racine.replaceChildren();
 const scene=el('div','sp-stage'),toile=el('canvas'),secours=el('div','sp-secours');toile.setAttribute('aria-hidden','true');scene.append(secours,toile);
 const tete=el('header','sp-head');if(o.marque){const a=el('a','sp-marque',o.marque);a.href=o.accueil||'#';tete.append(a)}else tete.append(el('span'));
 const nav=el('nav');nav.setAttribute('aria-label','Projets');tete.append(nav);
 const droite=el('div','sp-droite');(o.liens||[]).forEach(l=>{const a=el('a','sp-lien',l.libelle);a.href=l.lien;droite.append(a)});
 if(o.contact){const a=el('a','sp-btn',o.contact.libelle);a.href=o.contact.lien;droite.append(a)}tete.append(droite);
 const regle=el('div','sp-ruler');regle.setAttribute('role','group');regle.setAttribute('aria-label','Aller au projet');
 const liens=[],fiches=P.map((p,i)=>{
  const n=el('button','',p.nom),r=el('button');n.type=r.type='button';r.append(el('span','',p.repere||p.nom));r.setAttribute('aria-label',p.repere||p.nom);n.onclick=r.onclick=()=>aller(i);if(!p.principal)nav.append(n);regle.append(r);liens.push([n,i],[r,i]);
  const a=el('article','sp-fiche'),b=p.action?bouton(p.action.libelle,p.action.faire):bouton('Ouvrir le projet',()=>ouvrir(true));if(!p.action)b.setAttribute('aria-label','Ouvrir le projet '+p.nom);
  a.append(el('p','sp-date',p.date),el(p.principal?'h1':'h2','',p.nom),el('p','sp-texte',p.texte),el('p','sp-tech',p.technique),b);return a});
 const vue=el('div','sp-ouverte'),vT=el('h2'),vP=el('p'),vL=el('div'),vA=el('div','sp-actions'),vD=el('a','sp-btn'),prec=bouton('Précédent',()=>aller(idx-1)),suiv=bouton('Suivant',()=>aller(idx+1)),ferme=bouton('Fermer',()=>ouvrir(false));
 vue.setAttribute('aria-live','polite');vL.append(vT,vP);vA.append(vD,prec,suiv,ferme);vue.append(vL,vA);
 scene.append(tete,...fiches,regle);if(o.mention)scene.append(el('p','sp-mention',o.mention));scene.append(vue);racine.append(scene);

 /* 2. Défilement : la page, ou un conteneur à hauteur fixe */
 const haut=()=>boite?boite.clientHeight:innerHeight;
 const taille=()=>{const h=haut();if(boite)scene.style.height=h+'px';racine.style.height=h*(1+(N-1)*LONG)+'px'};taille();
 const pos=()=>boite?boite.scrollTop:-racine.getBoundingClientRect().top,course=()=>Math.max(1,racine.offsetHeight-haut());
 const borne=i=>Math.max(0,Math.min(N-1,i));
 const aller=(i,sec)=>{const d=borne(i)/Math.max(1,N-1)*course(),b=sec||calme.matches?'auto':'smooth';boite?boite.scrollTo({top:d,behavior:b}):scrollTo({top:scrollY+racine.getBoundingClientRect().top+d,behavior:b})};
 const cible=()=>{const x=Math.max(0,Math.min(1,pos()/course()))*(N-1),i=Math.floor(x),f=Math.max(0,Math.min(1,(x-i-HOLD)/(1-2*HOLD)));return i+f*f*(3-2*f)};
 let ouvert=false,idx=-1,cur=cible(),op=0,vivant=true;
 const etroit=()=>scene.clientWidth/scene.clientHeight<1.15;
 function ouvrir(v){v=!!v;if(v===ouvert||v&&P[idx].action)return;ouvert=v;scene.classList.toggle('est-ouvert',v);(v?ferme:fiches[idx].querySelector('button')).focus({preventScroll:true});if(!r3)plat()}
 function dom(){
  const n=Math.round(cur);if(n!==idx){idx=n;const p=P[idx];vT.textContent=p.nom;vP.textContent=p.suite||p.texte;vD.hidden=!p.detail;if(p.detail){vD.textContent=p.detail.libelle;vD.href=p.detail.lien}if(p.action&&ouvert)ouvrir(false);prec.disabled=idx===0||!!P[idx-1].action;suiv.disabled=idx===N-1;liens.forEach(([b,i])=>b.setAttribute('aria-current',i===idx));secours.style.backgroundImage=`url("${p.image}")`;o.auChangement&&o.auChangement(idx,p)}
  fiches.forEach((a,i)=>{const d=i-cur,v=Math.max(0,1-Math.abs(d)*2.6)*(1-op);a.style.opacity=v;a.style.visibility=v>.01?'visible':'hidden';a.style.transform=`translate(${d*140+op*80}px,${etroit()?0:-50}%)`});
  if(ouvert&&pos()>course()+haut()*.25)ouvrir(false)}
 const plat=()=>{cur=cible();op=ouvert?1:0;dom()};
 on(boite||window,'keydown',e=>{const x=pos();if(page()||x<-haut()/2||x>course()+haut()/2)return;if(e.key==='Escape')ouvrir(false);else if(e.key==='ArrowRight'){e.preventDefault();aller(idx+1)}else if(e.key==='ArrowLeft'){e.preventDefault();aller(idx-1)}});
 const api={aller,ouvrir:()=>ouvrir(true),fermer:()=>ouvrir(false),detruire(){vivant=false;fin.abort();ro.disconnect();if(r3)r3.dispose();racine.replaceChildren()}};

 /* 3. Salle 3D */
 let r3=null,ajuste=()=>{};const ro=new ResizeObserver(()=>{taille();ajuste()});ro.observe(boite||scene);on(window,'resize',()=>{taille();ajuste()});
 if(THREE)try{r3=new THREE.WebGLRenderer({canvas:toile,antialias:true,powerPreference:'high-performance'})}catch(e){}
 if(!r3){scene.classList.add('sans-3d');on(boite||window,'scroll',plat,{passive:true});plat();return api}
 r3.setPixelRatio(Math.min(devicePixelRatio,1.75));r3.outputColorSpace=THREE.LinearSRGBColorSpace;r3.setClearColor(css.getPropertyValue('--bg').trim()||'#050607');
 const V=(x=0,y=0)=>new THREE.Vector2(x,y),cam=new THREE.PerspectiveCamera(40,1,.1,80),monde=new THREE.Scene(),W=7.6,H=3.9;cam.position.z=9;
 const noir=new THREE.DataTexture(new Uint8Array([5,6,7,255]),1,1);noir.needsUpdate=true;
 const items=P.map(p=>{const it={tex:noir,pret:false},im=new Image();im.crossOrigin='anonymous';im.onload=()=>{ // recadrage centré au format de l'écran
   const c=el('canvas');c.width=2048;c.height=1051;const k=Math.max(c.width/im.width,c.height/im.height),x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(im,(c.width-im.width*k)/2,(c.height-im.height*k)/2,im.width*k,im.height*k);
   const t=new THREE.CanvasTexture(c);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=8;it.tex=t;it.pret=true};
  im.onerror=()=>{const c=el('canvas');c.width=c.height=8;it.tex=noir;it.pret=true;console.warn('Image introuvable : '+p.image)};im.src=p.image;return it});
 const G={mouse:{value:V(9,9)},vel:{value:V()},time:{value:12},asp:{value:1}},port={value:0};
 const WARP='uniform vec2 mouse,vel;uniform float time,asp;vec2 warp(vec2 s){vec2 d=(s-mouse)*vec2(asp,1.);return vel*exp(-dot(d,d)*7.);}\n';
 const F=(n,k=5)=>n.toFixed(k);
 const murU={port,a:{value:null},b:{value:null},k:{value:0},lit:{value:0},...G};
 const mur=new THREE.Mesh(new THREE.CylinderGeometry(15,15,26,96,1,true,Math.PI*.62,Math.PI*.76),new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:murU,
  vertexShader:'varying vec2 vUv;varying vec4 vS;void main(){vUv=uv;vS=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=vS;}',
  fragmentShader:`varying vec2 vUv;varying vec4 vS;uniform sampler2D a,b;uniform float k,lit,port;${WARP}
  vec3 bl(sampler2D x,vec2 u){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=textureLod(x,clamp(u+vec2(i,j)*vec2(.012,.023),.01,.99),4.6).rgb;return c/9.;}
  void main(){vec2 s=vS.xy/vS.w;vec2 w=warp(s);vec2 u=vec2(1.-vUv.x,vUv.y)+w*.05;vec2 q=(u-vec2(.47,.5))*1.5+.5;
   vec3 c=mix(bl(a,q),bl(b,q),k);c*=c;float v=smoothstep(1.25,-.55,s.x)*smoothstep(1.7,.1,abs(s.y));
   vec2 tile=abs(fract(u*vec2(14.,8.))-.5);float seam=smoothstep(.5,.487,max(tile.x,tile.y));
   c*=(.09+${F(MUR)}*v)*mix(.35,1.,seam)*lit*(1.-port*.6*smoothstep(.2,-.1,s.y));gl_FragColor=vec4(c+vec3(.012,.014,.017),1.);}`}));
 mur.position.z=6;monde.add(mur);
 const geo=new THREE.PlaneGeometry(W,H*(1+2*BAND),64,24);
 const ecrans=items.map(()=>{const m=new THREE.Mesh(geo,new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,uniforms:{map:{value:noir},bend:{value:0},shift:{value:0},full:{value:0},...G},
  vertexShader:`varying vec2 vUv;varying vec4 vS;uniform float bend,shift,full,time;
   void main(){vUv=vec2(uv.x,(uv.y-.5)*mix(${F(1+2*BAND)},1.,full)+.5);vec3 p=position;float x=p.x*${F(2/W)};p.y*=mix(1.,${F(1/(1+2*BAND))},full);
   p.z+=bend*(x*x-.33)+shift*sin(p.y*1.1)*.5;p.y+=.05*sin(time*.5+x)*(1.-full);vS=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_Position=vS;}`,
  fragmentShader:`varying vec2 vUv;varying vec4 vS;uniform sampler2D map;uniform float full,shift;${WARP}
   void main(){vec2 s=vS.xy/vS.w,u=vUv;vec2 w=warp(s)*.06;float e=smoothstep(.36,.5,abs(u.x-.5))*(1.-full);
    float ca=(.0016+e*.006+abs(shift)*.012+length(w)*.25)*(1.-full*.8);vec2 z=u-w;float bi=e*1.5;
    vec3 c=vec3(texture2D(map,z+vec2(ca,0.),bi).r,texture2D(map,z,bi).g,texture2D(map,z-vec2(ca,0.),bi).b);
    c*=1.-e*.35;c+=smoothstep(.12,.0,abs(u.x*.8+u.y*.35-.92+shift*.4))*(1.-full)*.05;
    float aa=fwidth(u.y);float dans=smoothstep(-aa,aa,u.y)*smoothstep(-aa,aa,1.-u.y);
    float fil=(smoothstep(aa*2.5,0.,abs(u.y))+smoothstep(aa*2.5,0.,abs(1.-u.y)))*.16*(1.-full);
    gl_FragColor=vec4(mix(vec3(.004),c,dans)+fil,mix(.86,1.,dans));}`}));m.renderOrder=2;m.frustumCulled=false;monde.add(m);return m});
 const gU={full:{value:0},port,...G};
 const grille=new THREE.Mesh(new THREE.CylinderGeometry(9,9,16,128,40,true,Math.PI*.6,Math.PI*.8),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,depthTest:false,depthWrite:false,uniforms:gU,
  vertexShader:`varying vec2 vUv;varying vec4 vS;${WARP}void main(){vUv=uv;vec4 c=projectionMatrix*modelViewMatrix*vec4(position,1.);vec2 w=warp(c.xy/c.w);c.xy+=w*c.w*.45;vS=c;gl_Position=c;}`,
  fragmentShader:`varying vec2 vUv;varying vec4 vS;uniform float full,time,port;
   float ln(float x,float w){float f=abs(fract(x-.5)-.5)/fwidth(x);return smoothstep(w+.6,w-.4,f);}
   void main(){vec2 g=vUv*vec2(66.,46.);g.y+=.05*sin(g.x*.8+time*.4);float l=max(ln(g.x,.5),ln(g.y,.5))*${F(GRID)};
    vec2 f=(fract(g/3.)-.5)*3.,px=fwidth(g);float cr=max(step(abs(f.x),.17)*smoothstep(1.3,.4,abs(f.y)/px.y),step(abs(f.y),.17)*smoothstep(1.3,.4,abs(f.x)/px.x))*${F(CROIX)};
    vec2 s=vS.xy/vS.w;float v=mix(.35,1.,smoothstep(-.1,.45,s.x));
    float tx=port>.5?smoothstep(.06,-.02,s.y)*smoothstep(-.8,-.7,s.y):smoothstep(.22,.3,s.x)*smoothstep(.97,.9,s.x)*smoothstep(.62,.54,abs(s.y));cr*=1.-tx;l*=1.-tx*.45;
    gl_FragColor=vec4(vec3(.93,.96,1.),max(l,cr)*v*(1.-full));}`}));
 grille.position.z=6.5;grille.renderOrder=5;monde.add(grille);

 const mix=(a,b,k)=>a+(b-a)*k,par=V(),ptr=V(9,9),avant=V(9,9),ray=new THREE.Raycaster();
 function placer(m,d,v){ // d = distance au projet courant : 0 pose de face, 1 aperçu à droite, -1 sortie à gauche
  const E=etroit(),asp=cam.aspect,hw=.364*asp,u=m.material.uniforms,s=E?Math.min(1.08,hw*2*9.6/W*.98):Math.min(1.06,Math.max(.6,asp/1.95));
  let x=E?0:-1.15*asp/1.95,y=E?1.62:.02,z=E?-.6:0,ry=E?TILT*.515:TILT,rz=0;
  if(d>0){const k=Math.min(d,1.6),b=Math.min(k,1),X=hw*(10.6+3.1*s)*(E?.98:.94)+2.2*s;x=mix(x,X,k);z=mix(z,-1.6,Math.sin(b*Math.PI/2))-Math.sin(b*Math.PI)*1.2;ry=mix(ry,-.95,k);y+=k*.1}
  else if(d<0){const k=Math.min(-d,1.6);x=mix(x,-hw*9-W*s*.62,k*k*.4+k*.6);z=mix(z,1.4,k);ry=mix(ry,1.35,k);y+=k*.25;rz=k*.05}
  const loin=Math.min(H/.728,W/(2*hw));
  x=mix(x,d*W*1.3,op);y=mix(y,0,op);z=mix(z,9-loin*.985,op);ry=mix(ry,0,op)+par.x*.05*(1-op);rz*=1-op;
  m.position.set(x,y,z);m.rotation.set(-par.y*.04*(1-op),ry,rz);m.scale.setScalar(mix(s,1,op));
  u.bend.value=mix(BEND,0,op);u.shift.value=Math.max(-1,Math.min(1,v*.5))*(1-op*.6);u.full.value=op;m.visible=Math.abs(d)<1.55}
 const ndc=e=>{const r=scene.getBoundingClientRect();return V((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2)};
 const touche=e=>{if(e.target.closest('button,a,article,.sp-ouverte'))return null;ray.setFromCamera(ndc(e),cam);return ray.intersectObjects(ecrans.filter(p=>p.visible))[0]||null};
 on(scene,'pointermove',e=>{if(e.pointerType==='touch')return;ptr.copy(ndc(e));if(avant.x>5)avant.copy(ptr);scene.classList.toggle('est-actif',!ouvert&&!!touche(e))});
 on(scene,'click',e=>{const h=!ouvert&&touche(e);if(!h)return;const i=ecrans.indexOf(h.object);i!==idx?aller(i):P[i].action?P[i].action.faire():ouvrir(true)});
 ajuste=()=>{const l=scene.clientWidth,h=scene.clientHeight;if(!l||!h)return;r3.setSize(l,h,false);cam.aspect=l/h;G.asp.value=l/h;port.value=etroit()?1:0;cam.updateProjectionMatrix()};ajuste();
 let hier=0,vel=0;
 function image(t){
  if(!vivant)return;requestAnimationFrame(image);
  const dt=Math.min(.05,(t-hier)/1000||.016);hier=t;const r=scene.getBoundingClientRect();if(document.hidden||page()||r.bottom<0||r.top>innerHeight)return;
  const fixe=calme.matches,vieux=cur,but=cible();cur+=(but-cur)*(fixe?1:1-Math.exp(-dt*DAMP));if(Math.abs(but-cur)<.0004)cur=but;
  op+=((ouvert?1:0)-op)*(fixe?1:1-Math.exp(-dt*5));if(op<.001)op=0;if(op>.999)op=1;vel=fixe?0:vel+((cur-vieux)/dt-vel)*.2;
  if(!fixe){G.time.value+=dt;if(ptr.x<5&&PTR){par.x+=(ptr.x*PTR-par.x)*.05;par.y+=(ptr.y*PTR-par.y)*.05;const g=G.vel.value;g.x+=((ptr.x-avant.x)*2.4*PTR-g.x)*.12;g.y+=((ptr.y-avant.y)*2.4*PTR-g.y)*.12;g.clampLength(0,.5);avant.lerp(ptr,.25);G.mouse.value.lerp(ptr,G.mouse.value.x>5?1:.2)}}else{par.set(0,0);G.vel.value.set(0,0)}
  const i0=borne(Math.floor(cur)),i1=borne(i0+1);murU.a.value=items[i0].tex;murU.b.value=items[i1].tex;murU.k.value=cur-i0;if(items[i0].pret)murU.lit.value=Math.min(1,murU.lit.value+(fixe?1:dt*1.2));gU.full.value=op;
  ecrans.forEach((m,i)=>{m.material.uniforms.map.value=items[i].tex;placer(m,i-cur,vel);m.visible=m.visible&&items[i].pret});
  cam.position.x=par.x*.18*(1-op);cam.position.y=par.y*.1*(1-op);cam.lookAt(cam.position.x*.4,cam.position.y*.4,0);
  dom();r3.render(monde,cam)}
 requestAnimationFrame(image);dom();return api}

window.SalleProjection={galerie};
})();
