(function(){
"use strict";
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var fine=window.matchMedia("(pointer: fine)").matches;
if(reduced){document.body.classList.add("reduced");
 document.querySelectorAll("video[autoplay]").forEach(function(v){v.removeAttribute("autoplay");v.pause();});}

// Chargeur médias même domaine : vidéos encodées base64 dans le dépôt, décodées en Blob
var mediaCache={};
function loadMedia(name){
 if(mediaCache[name])return mediaCache[name];
 mediaCache[name]=((window.__mediaEarly&&window.__mediaEarly[name])?window.__mediaEarly[name].then(function(t){return{ok:true,text:function(){return Promise.resolve(t)}}}) : fetch("./assets/"+name+".b64.txt?v=20261216-film")).then(function(r){if(!r.ok)throw new Error(r.status);return r.text();})
 .then(function(t){t=t.trim();
  // décodage base64 natif asynchrone, repli boucle si data: refusé
  return fetch("data:application/octet-stream;base64,"+t)
   .then(function(r){return r.arrayBuffer();})
   .then(function(buf){return URL.createObjectURL(new Blob([buf],{type:"video/mp4"}));})
   .catch(function(){var bin=atob(t),bytes=new Uint8Array(bin.length);
    for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    return URL.createObjectURL(new Blob([bytes],{type:"video/mp4"}));});});
 mediaCache[name].catch(function(){delete mediaCache[name];});return mediaCache[name];
}
function attach(v){
 if(v.dataset.attached)return Promise.resolve();
 v.dataset.attached="1";
 return loadMedia(v.dataset.media).then(function(url){v.src=url;v.muted=true;v.load();})
 .catch(function(){delete v.dataset.attached;});
}
var heroV=document.querySelector(".hero video"),scrubV=document.getElementById("scrub-video");
if(heroV)attach(heroV).then(function(){if(!reduced)heroV.play().catch(function(){});});
if(scrubV)attach(scrubV);
if("IntersectionObserver" in window){
 var mio=new IntersectionObserver(function(es){es.forEach(function(e){
  if(e.isIntersecting){attach(e.target).then(function(){if(!reduced)e.target.play().catch(function(){});});mio.unobserve(e.target);}
 });},{rootMargin:"500px"});
 document.querySelectorAll("video.fond-video").forEach(function(v){mio.observe(v);});
}

// Vidéos de fond : lecture seulement quand la scène est à l'écran (performance mobile)
if(!reduced&&"IntersectionObserver" in window){
 var vio=new IntersectionObserver(function(es){es.forEach(function(e){
  if(e.isIntersecting){e.target.play().catch(function(){});}else{e.target.pause();}
 });},{threshold:.15});
 document.querySelectorAll("video.fond-video").forEach(function(v){vio.observe(v);});
 if(heroV){var hio=new IntersectionObserver(function(es){es.forEach(function(e){
   if(e.isIntersecting){if(!reduced)heroV.play().catch(function(){});}
   else heroV.pause();
  });},{threshold:.12});hio.observe(heroV);}
}

// --- Ouverture film : autoplay immédiat, reprise au premier geste si bloqué
function playHero(){if(heroV&&!reduced){if(!window.__soundOn){heroV.muted=true;}var pr=heroV.play();if(pr)pr.catch(function(){});}}
if(heroV){heroV.addEventListener("canplay",playHero);["pointerdown","touchstart","scroll","keydown"].forEach(function(ev){window.addEventListener(ev,playHero,{passive:true,once:true});});}
// --- Son fluide : même vidéo, même lecture, aucun redémarrage.
// Correctif Android (bug signalé par Mo, revue Codex) : suppression du
// routage WebAudio (createMediaElementSource reroute la sortie ; contexte
// suspendu = silence malgré muted=false) et du double basculement
// (pointerdown global activait, puis le click du bouton coupait).
// Voie principale fiable : démutage direct dans le geste, fondu volume rAF.
var soundBtn=document.getElementById("sound-toggle"),caption=document.getElementById("hero-caption");
window.__soundOn=false;
var userMuted=false;try{userMuted=sessionStorage.getItem("moez-son")==="off";}catch(e){}
var heroVisible=1,fadeRaf=null;
function fadeVolume(to,ms){
 if(!heroV)return;
 if(fadeRaf)cancelAnimationFrame(fadeRaf);
 var from=heroV.volume,t0=null;to=Math.max(0,Math.min(1,to));
 if(ms<=0){heroV.volume=to;return;}
 function step(t){if(!t0)t0=t;var p=Math.min(1,(t-t0)/ms);
  heroV.volume=from+(to-from)*p;
  if(p<1)fadeRaf=requestAnimationFrame(step);else fadeRaf=null;}
 fadeRaf=requestAnimationFrame(step);
}
var ICON_ON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path class="arc arc1" d="M15.5 8.5a5 5 0 0 1 0 7"/><path class="arc arc2" d="M18.4 5.6a9 9 0 0 1 0 12.8"/></svg>',ICON_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor" stroke="none"/><path d="m16 9 6 6M22 9l-6 6"/></svg>';
var docked=false;
function setIcon(){var ic=document.getElementById("son-icone");
 if(ic)ic.innerHTML=(window.__soundOn||!docked)?ICON_ON:ICON_OFF;}
function moveBtn(parent){if(!soundBtn||!parent||soundBtn.parentNode===parent)return;
 var hadFocus=document.activeElement===soundBtn;parent.appendChild(soundBtn);
 if(hadFocus)soundBtn.focus({preventScroll:true});}
function placeBtn(){if(!soundBtn||docked)return;
 var mobile=window.matchMedia("(max-width:640px)").matches;
 moveBtn(mobile?document.getElementById("son-slot"):document.querySelector(".hero"));}
function dockBtn(instant){if(!soundBtn||docked)return;
 var before=soundBtn.getBoundingClientRect();
 docked=true;
 // parent section.hero : jamais dans .contenu transformé (fixed préservé)
 moveBtn(document.querySelector(".hero"));
 soundBtn.classList.remove("chute","flotte");soundBtn.classList.add("dock","posee");
 if(!instant&&!reduced){var after=soundBtn.getBoundingClientRect();
  soundBtn.classList.add("morph");
  soundBtn.style.width=before.width+"px";soundBtn.style.height=before.height+"px";
  soundBtn.style.transform="translate("+(before.left-after.left)+"px,"+(before.top-after.top)+"px)";
  requestAnimationFrame(function(){requestAnimationFrame(function(){
   soundBtn.style.width="";soundBtn.style.height="";soundBtn.style.transform="";});});
  setTimeout(function(){soundBtn.classList.remove("morph");},740);}
 setIcon();}
function undockBtn(){if(!soundBtn||!docked)return;docked=false;
 soundBtn.classList.remove("dock","morph");
 soundBtn.style.width="";soundBtn.style.height="";soundBtn.style.transform="";
 placeBtn();soundBtn.classList.add("posee");setIcon();}
function reflectBtn(){
 if(!soundBtn)return;
 if(window.__soundOn||userMuted)dockBtn(false);
 else if(docked)undockBtn(); // lecture refusée : ne pas afficher son activé
 setIcon();
 soundBtn.setAttribute("aria-pressed",window.__soundOn?"true":"false");
 soundBtn.setAttribute("aria-label",window.__soundOn?"Couper le son du film":"Activer le son du film, 40 secondes");
 document.body.classList.toggle("son-on",!!window.__soundOn);
 var st=document.getElementById("son-statut");
 if(st)st.textContent=window.__soundOn?"Son activé":(userMuted?"Son coupé":"");
}
function activateSound(){
 if(!heroV||window.__soundOn||userMuted)return;
 // Dans le geste, avant tout await : démutage direct, voie native.
 heroV.volume=0;heroV.muted=false;heroV.defaultMuted=false;heroV.loop=true;
 var pr=heroV.play();
 if(pr)pr.catch(function(){heroV.muted=true;window.__soundOn=false;reflectBtn();});
 window.__soundOn=true;
 fadeVolume(Math.max(0,heroVisible),700);
 try{sessionStorage.setItem("moez-son","on");}catch(e){}
 reflectBtn();
}
function deactivateSound(byUser){
 if(!heroV)return;
 fadeVolume(0,300);
 window.__soundOn=false;
 if(byUser){userMuted=true;try{sessionStorage.setItem("moez-son","off");}catch(e){}}
 setTimeout(function(){if(!window.__soundOn&&heroV)heroV.muted=true;},330);
 reflectBtn();
}
if(heroV){
 // Première interaction naturelle : pointerdown couvre tactile et souris.
 // Le bouton son est exclu, sinon son click rebascule et coupe aussitôt.
 window.addEventListener("pointerdown",function(e){
  if(e.target&&e.target.closest&&e.target.closest("a,button,input,textarea,select,[role=button]"))return;
  activateSound();
 },{passive:true});
 window.addEventListener("keydown",function(e){if(e.key==="Tab"||e.key==="Escape")return;activateSound();},{passive:true});
}
if(soundBtn&&heroV){soundBtn.addEventListener("click",function(e){
 e.stopPropagation();
 if(window.__soundOn)deactivateSound(true);
 else{userMuted=false;activateSound();}
});}
placeBtn();
if(soundBtn){
 if(userMuted)dockBtn(true);
 else if(reduced)soundBtn.classList.add("posee");
 else{soundBtn.classList.add("chute");
  setTimeout(function(){if(!docked)soundBtn.classList.add("posee","flotte");},2550);
  setTimeout(function(){soundBtn.classList.remove("chute");},3150);}
 if(window.matchMedia){var mqSon=window.matchMedia("(max-width:640px)");
  if(mqSon.addEventListener)mqSon.addEventListener("change",placeBtn);}
}
reflectBtn();
// Fondu sortant piloté par la sortie du héros, coalescé en rAF avec la
// barre de progression : un seul écouteur scroll, aucune lecture de layout
// répétée dans la même frame.
var scrollTicking=false;
function onScrollFrame(){
 scrollTicking=false;
 progress();
 if(!heroV||!heroSec)return;
 var r=heroSec.getBoundingClientRect(),vh=window.innerHeight;
 var out=Math.max(0,Math.min(1,-r.top/Math.max(1,r.height-vh*.35)));
 heroVisible=1-out;
 if(window.__soundOn&&!fadeRaf)heroV.volume=Math.max(0,Math.min(1,1-out*1.15));
}
window.addEventListener("scroll",function(){
 if(!scrollTicking){scrollTicking=true;requestAnimationFrame(onScrollFrame);}
},{passive:true});
document.addEventListener("visibilitychange",function(){
 if(document.hidden&&window.__soundOn)fadeVolume(0,150);
 else if(window.__soundOn)fadeVolume(Math.max(0,heroVisible),400);
});
// Sous-titres français synchronisés (le message passe sans le son)
var SUBS=[[0.6,2.95,"Vos clients mécontents écrivent des avis !"],[2.95,6.15,"Vos clients satisfaits, eux, disparaissent en silence."],[8.6,12.35,"Chaque semaine, des clients livrés et contents ne diront jamais rien de vous."],[12.35,15.4,"Parce que personne ne leur a demandé, au bon moment !"],[16.6,18.1,"Moi, c'est Moez !"],[18.1,23,"Plus de dix ans d'expérience en relation client et suivi commercial, pour des entreprises francophones !"],[24.5,26.2,"Je vérifie chaque dossier."],[26.2,27.9,"Je règle ce qui ne va pas."],[27.9,30.05,"Et quand tout va bien, je demande l'avis !"],[30.05,31.6,"Sans pression, sans faux avis."],[32.1,35.55,"Vos prochains avis cinq étoiles sont déjà chez vos clients livrés !"],[35.55,37.25,"Allons les chercher ensemble."],[37.25,39.95,"contact@moezthabet.com"]];
var sceneTc=document.getElementById("scene-tc");
if(heroV&&caption){
 heroV.addEventListener("timeupdate",function(){
  var t=heroV.currentTime,txt="";
  for(var i=0;i<SUBS.length;i++){if(t>=SUBS[i][0]&&t<SUBS[i][1]){txt=SUBS[i][2];break;}}
  if(caption.textContent!==txt)caption.textContent=txt;
  caption.classList.toggle("on",!!txt);
  if(sceneTc){var tcTxt="00:"+("0"+Math.min(40,Math.floor(t))).slice(-2)+"/00:40";
   if(sceneTc.textContent!==tcTxt)sceneTc.textContent=tcTxt;}
 });
}
// La vidéo bouge avec la souris (desktop) / inclinaison (mobile si dispo sans permission)
var heroMedia=document.getElementById("hero-media"),heroSec=document.querySelector(".hero");
if(heroMedia&&!reduced){
 var tx=0,ty=0,cx=0,cy=0,raf=null;
 function loop(){cx+=(tx-cx)*.06;cy+=(ty-cy)*.06;heroMedia.style.transform="translate3d("+(cx*-26)+"px,"+(cy*-18)+"px,0) scale(1.06)";if(Math.abs(tx-cx)>.001||Math.abs(ty-cy)>.001)raf=requestAnimationFrame(loop);else raf=null;}
 function kick(){if(!raf)raf=requestAnimationFrame(loop);}
 heroSec.addEventListener("pointermove",function(e){if(e.pointerType&&e.pointerType!=="mouse"&&e.pointerType!=="pen")return;tx=(e.clientX/window.innerWidth-.5)*2;ty=(e.clientY/window.innerHeight-.5)*2;kick();},{passive:true});
  heroSec.addEventListener("pointerleave",function(){tx=0;ty=0;kick();});
 window.addEventListener("deviceorientation",function(e){if(e.gamma==null)return;tx=Math.max(-1,Math.min(1,e.gamma/28));ty=Math.max(-1,Math.min(1,(e.beta-45)/28));kick();},{passive:true});
}
// --- Vol continu sans coupes, adapté de scroll-world (MIT, Copyright (c) 2026 cyw,
// https://github.com/oso95/scroll-world) : blob-seek coalescé, crossfade aux
// raccords, linger, poster jusqu'à première frame peinte, prime au premier toucher.
// Connecteurs générés localement : dernière frame d'une scène -> première de la suivante.
(function(){
 var stage=document.getElementById("flight-media"),wrap=document.getElementById("douleur");
 if(!stage||!wrap)return;
 var segs=[
  {media:"pub-hero",w:1.5,copy:0,linger:.35},
  {media:"conn1",w:.55,copy:-1},
  {media:"scene-livraison",w:1,copy:1,linger:.4},
  {media:"conn2",w:.55,copy:-1},
  {media:"scene-cliente",w:1,copy:2,linger:.4},
  {media:"conn3",w:.55,copy:-1},
  {media:"scene-bureau",w:1,copy:3,linger:.4},
  {media:"conn4",w:.55,copy:-1},
  {media:"scene-portrait",w:1.1,copy:4,linger:.45}
 ];
 var copies=document.querySelectorAll(".flight-copy"),barFill=document.getElementById("flight-bar-fill");
 segs.forEach(function(sg){
  var v=document.createElement("video");v.muted=true;v.defaultMuted=true;v.playsInline=true;v.preload="auto";
  v.setAttribute("muted","");v.setAttribute("playsinline","");v.dataset.media=sg.media;
  stage.appendChild(v);sg.video=v;sg.ready=false;sg.loading=false;sg.cur=-1;
 });
 var total=segs.reduce(function(a,s){return a+s.w},0);
 function loadSeg(sg){if(sg.loading||sg.ready)return;sg.loading=true;
  loadMedia(sg.media).then(function(url){sg.video.src=url;sg.video.load();})
  .catch(function(){sg.loading=false;});
  sg.video.addEventListener("loadedmetadata",function(){sg.ready=true;sg.dur=sg.video.duration||8;});
 }
 // précharge le segment courant et le suivant seulement
 function preloadAround(idx){for(var i=idx;i<Math.min(segs.length,idx+2);i++)loadSeg(segs[i]);}
 if("IntersectionObserver" in window){var fio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){preloadAround(0);fio.disconnect();}});},{rootMargin:"120%"});fio.observe(wrap);}
 else preloadAround(0);
 window.addEventListener("touchstart",function(){segs.forEach(function(sg){if(sg.ready&&sg.video.paused){var p=sg.video.play();if(p)p.then(function(){sg.video.pause();}).catch(function(){});}});},{passive:true,once:true});
 function lingerEase(x,L){if(!L)return x;var c=x-.5;return (1-L)*x+L*(4*c*c*c+.5);}
 var ticking=false,wrapH=0,trailT=null;
 copies.forEach(function(c){c.style.transition="opacity .45s,transform .45s";});
 function read(){
  ticking=false;
  var rect=wrap.getBoundingClientRect(),vh=window.innerHeight;
  if(rect.bottom<-vh||rect.top>vh*2)return;
  if(!wrapH)wrapH=wrap.offsetHeight;
  var span=wrapH-vh;if(span<=0)return;
  var prog=Math.max(0,Math.min(1,-rect.top/span));
  if(barFill)barFill.style.transform="scaleX("+prog+")";
  var pos=prog*total,acc=0,active=0;
  segs.forEach(function(sg,i){
   var start=acc,end=acc+sg.w;acc=end;
   var local=Math.max(0,Math.min(1,(pos-start)/sg.w));
   var fade=.09/sg.w; // crossfade aux raccords
   var op=1;
   if(pos<start-fade*sg.w||pos>end+fade*sg.w)op=0;
   else if(pos<start)op=(pos-(start-fade*sg.w))/(fade*sg.w);
   else if(pos>end)op=1-(pos-end)/(fade*sg.w);
   var opR=Math.round(op*200)/200;
   if(sg._op!==opR){sg._op=opR;sg.video.style.opacity=opR;
    sg.video.style.visibility=opR>0?"visible":"hidden";}
   if(op>0)sg.video.style.transform="scale("+(1.1-.07*local)+")";
   if(op>0){active=i;preloadAround(i);
    if(sg.ready&&!reduced){
     var target=lingerEase(local,sg.linger||0)*(sg.dur||8),nowT=performance.now();
     if(Math.abs(target-sg.cur)>=1/24&&!sg.video.seeking){
      if(nowT-(sg.lastSeek||0)>=1000/12){sg.lastSeek=nowT;sg.cur=target;try{sg.video.currentTime=target;}catch(e){}}
      else if(!trailT){trailT=setTimeout(function(){trailT=null;read();},90);}
     }
    }
   }
  });
  syncNav(active);
  copies.forEach(function(c,ci){
   var segIdx=-1;segs.forEach(function(sg,i){if(sg.copy===ci)segIdx=i;});
   var on=(segIdx===active);
   if(c._on!==on){c._on=on;c.style.opacity=on?1:0;c.style.transform="translateY("+(on?0:26)+"px)";c.setAttribute("aria-hidden",on?"false":"true");if("inert" in c)c.inert=!on;}
  });
 }
 var navBtns=document.querySelectorAll(".flight-nav button");
 navBtns.forEach(function(b){b.addEventListener("click",function(){
   var ci=+b.dataset.chapter,segIdx=0;segs.forEach(function(sg,i){if(sg.copy===ci)segIdx=i;});
   var acc2=0;for(var i=0;i<segIdx;i++)acc2+=segs[i].w;
   var prog2=(acc2+segs[segIdx].w/2)/total;
   var span2=wrap.offsetHeight-window.innerHeight;
   window.scrollTo({top:wrap.offsetTop+prog2*span2,behavior:reduced?"auto":"smooth"});
 });});
 var numeroEl=wrap.querySelector(".numero");
 var lastCi=-2;
 function syncNav(activeSeg){var ci=segs[activeSeg]?segs[activeSeg].copy:-1;
   if(numeroEl&&ci>=0&&ci!==lastCi){numeroEl.textContent="0"+(ci+1);
    if(lastCi!==-2&&!reduced){numeroEl.classList.remove("flash");
     void numeroEl.offsetWidth;numeroEl.classList.add("flash");}}
   if(ci>=0)lastCi=ci;
   navBtns.forEach(function(b){b.classList.toggle("on",+b.dataset.chapter===ci);});}
 function onScroll(){if(!ticking){ticking=true;requestAnimationFrame(read);}}
 window.addEventListener("scroll",onScroll,{passive:true});
 window.addEventListener("resize",function(){wrapH=0;onScroll();},{passive:true});
 read();
})();
// Compteurs animés
if("IntersectionObserver" in window){
 var cio=new IntersectionObserver(function(es){es.forEach(function(e){
  if(!e.isIntersecting)return;cio.unobserve(e.target);
  var end=+e.target.dataset.count,suf=e.target.dataset.suffix||"",t0=null;
  function step(t){if(!t0)t0=t;var p=Math.min(1,(t-t0)/1400);e.target.textContent=Math.round(end*(1-Math.pow(1-p,3)))+suf;if(p<1)requestAnimationFrame(step);}
  if(reduced)e.target.textContent=end+suf;else requestAnimationFrame(step);
 });},{threshold:.4});
 document.querySelectorAll("[data-count]").forEach(function(el){cio.observe(el);});
}

// Indicateur de scène (fonctionne aussi sans GSAP)
var now=document.getElementById("scene-now"),name=document.getElementById("scene-name");
if("IntersectionObserver" in window){
 var sio=new IntersectionObserver(function(es){es.forEach(function(e){
  if(e.isIntersecting&&now){now.textContent=e.target.getAttribute("data-scene");name.textContent=e.target.getAttribute("data-name");}
 });},{rootMargin:"-45% 0px -45% 0px"});
 document.querySelectorAll("[data-scene]").forEach(function(s){sio.observe(s);});
}
// Barre de progression du film (sans GSAP : scroll natif)
var bar=document.getElementById("film-progress-bar");
function progress(){
 var h=document.documentElement,max=h.scrollHeight-h.clientHeight;
 if(bar)bar.style.transform="scaleX("+(max>0?h.scrollTop/max:0)+")";
}
progress();
// Titres lettre par lettre (préserve les .script et les <br>)
function split(el){
 if(!el.getAttribute("aria-label"))el.setAttribute("aria-label",el.textContent.replace(/\s+/g," ").trim());
 Array.prototype.slice.call(el.childNodes).forEach(function(node){
  if(node.nodeType===3){
   var frag=document.createDocumentFragment();
   node.textContent.split(/(\s+)/).forEach(function(part){
    if(!part)return;
    if(/^\s+$/.test(part)){frag.appendChild(document.createTextNode(" "));return;}
    var mot=document.createElement("span");mot.className="mot";
    part.split("").forEach(function(ch){
     var l=document.createElement("span");l.className="lettre";l.setAttribute("aria-hidden","true");l.textContent=ch;mot.appendChild(l);});
    frag.appendChild(mot);
   });
   el.replaceChild(frag,node);
  }else if(node.nodeType===1&&node.tagName!=="BR"){split(node);}
 });
}
function fallback(){
 if(!("IntersectionObserver" in window)){document.querySelectorAll(".reveal").forEach(function(el){el.style.opacity=1;el.style.transform="none";});return;}
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.style.opacity=1;e.target.style.transform="none";io.unobserve(e.target);}});},{threshold:.15});
 document.querySelectorAll(".reveal").forEach(function(el){el.style.transition="opacity .8s,transform .8s";io.observe(el);});
}
if(reduced||!window.gsap||!window.ScrollTrigger){fallback();}
else{
 gsap.registerPlugin(ScrollTrigger);
 document.querySelectorAll("h1,h2").forEach(split);
 // Ouverture : le titre monte lettre par lettre, la caméra zoome lentement
 gsap.from(".hero .lettre",{yPercent:115,duration:1.1,ease:"power4.out",stagger:.028,delay:.15});
 gsap.fromTo(".hero video.fond",{scale:1.18},{scale:1.02,ease:"none",
  scrollTrigger:{trigger:".hero",start:"top top",end:"bottom top",scrub:true}});
 gsap.fromTo(".hero .contenu",{yPercent:0,opacity:1},{yPercent:-14,opacity:.25,ease:"none",immediateRender:false,
  scrollTrigger:{trigger:".hero",start:"top top",end:"bottom top",scrub:true}});
 // Révélations
 gsap.utils.toArray(".reveal").forEach(function(el){
  if(el.closest(".hero")){gsap.to(el,{opacity:1,y:0,duration:1,ease:"power3.out",delay:.5});return;}
  gsap.to(el,{opacity:1,y:0,duration:1,ease:"power3.out",
   scrollTrigger:{trigger:el,start:"top 88%"}});
 });
 // Titres de scènes : lettres au scroll
 gsap.utils.toArray("section h2").forEach(function(h){
  gsap.from(h.querySelectorAll(".lettre"),{yPercent:115,duration:.9,ease:"power4.out",stagger:.02,
   scrollTrigger:{trigger:h,start:"top 82%"}});
 });
 // Caméra continue : chaque fond vidéo zoome et glisse pendant que la scène traverse l'écran
 gsap.utils.toArray("video.fond-video").forEach(function(v){
  gsap.fromTo(v,{scale:1.22,yPercent:-4},{scale:1.04,yPercent:4,ease:"none",
   scrollTrigger:{trigger:v.closest("section"),start:"top bottom",end:"bottom top",scrub:true}});
 });
 // Contenu en parallaxe inverse léger (multi-plans)
 gsap.utils.toArray(".scene-inner").forEach(function(inner){
  if(window.innerWidth<640)return;
  gsap.fromTo(inner,{y:50},{y:-30,ease:"none",
   scrollTrigger:{trigger:inner.closest("section"),start:"top bottom",end:"bottom top",scrub:true}});
 });
 // Numéros de scènes qui défilent en sens inverse
 gsap.utils.toArray(".numero").forEach(function(n){
  var amp=window.innerWidth<640?25:90;
  gsap.fromTo(n,{y:amp,x:amp/3},{y:-amp,x:-amp/3,ease:"none",
   scrollTrigger:{trigger:n.closest("section, .scrub-wrap")||n.parentElement,start:"top bottom",end:"bottom top",scrub:true}});
 });
 // Étapes et postes : entrée en cascade décalée
 [".etape",".poste",".situation"].forEach(function(sel){
  gsap.utils.toArray(sel).forEach(function(el,i){
   gsap.from(el,{x:i%2?40:-40,opacity:0,duration:.8,ease:"power3.out",
    scrollTrigger:{trigger:el,start:"top 92%"}});
  });
 });
 // Boutons magnétiques + cartes qui réagissent (desktop uniquement)
 if(fine){
  document.querySelectorAll(".btn").forEach(function(b){
   b.addEventListener("mousemove",function(e){
    var r=b.getBoundingClientRect();
    gsap.to(b,{x:(e.clientX-r.left-r.width/2)*.25,y:(e.clientY-r.top-r.height/2)*.35,duration:.4});
   });
   b.addEventListener("mouseleave",function(){gsap.to(b,{x:0,y:0,duration:.5,ease:"elastic.out(1,.4)"});});
  });
 }
}
})();
