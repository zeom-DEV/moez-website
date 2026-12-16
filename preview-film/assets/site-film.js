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
 mediaCache[name]=((window.__mediaEarly&&window.__mediaEarly[name])?window.__mediaEarly[name].then(function(t){return{ok:true,text:function(){return Promise.resolve(t)}}}) : fetch("./assets/"+name+".b64.txt")).then(function(r){if(!r.ok)throw new Error(r.status);return r.text();})
 .then(function(t){var bin=atob(t.trim()),bytes=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes],{type:"video/mp4"}));});
 return mediaCache[name];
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
}

// --- Ouverture film : autoplay immédiat, reprise au premier geste si bloqué
function playHero(){if(heroV&&!reduced){heroV.muted=heroV.defaultMuted=true;var pr=heroV.play();if(pr)pr.catch(function(){});}}
if(heroV){heroV.addEventListener("canplay",playHero);["pointerdown","touchstart","scroll","keydown"].forEach(function(ev){window.addEventListener(ev,playHero,{passive:true,once:true});});}
// Petit contrôle son en coin : bascule la pub complète avec son dans le héros même
var soundBtn=document.getElementById("sound-toggle"),soundOn=false;
if(soundBtn&&heroV){soundBtn.addEventListener("click",function(){
 if(!soundOn){loadMedia("pub-complete").then(function(url){var t=heroV.currentTime;heroV.src=url;heroV.muted=false;heroV.loop=false;heroV.currentTime=Math.min(t,40);heroV.play().catch(function(){});soundOn=true;soundBtn.textContent="🔊";soundBtn.setAttribute("aria-pressed","true");soundBtn.setAttribute("aria-label","Couper le son");});}
 else{heroV.muted=true;soundOn=false;soundBtn.textContent="🔇";soundBtn.setAttribute("aria-pressed","false");soundBtn.setAttribute("aria-label","Activer le son de la publicité");}
});}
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
 // charge les 3 premiers segments dès l'approche, puis en avance
 function preloadAround(idx){for(var i=Math.max(0,idx-1);i<Math.min(segs.length,idx+3);i++)loadSeg(segs[i]);}
 if("IntersectionObserver" in window){var fio=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){preloadAround(0);fio.disconnect();}});},{rootMargin:"120%"});fio.observe(wrap);}
 else preloadAround(0);
 window.addEventListener("touchstart",function(){segs.forEach(function(sg){if(sg.ready&&sg.video.paused){var p=sg.video.play();if(p)p.then(function(){sg.video.pause();}).catch(function(){});}});},{passive:true,once:true});
 function lingerEase(x,L){if(!L)return x;var c=x-.5;return (1-L)*x+L*(4*c*c*c+.5);}
 var ticking=false;
 function read(){
  ticking=false;
  var rect=wrap.getBoundingClientRect(),vh=window.innerHeight;
  var span=wrap.offsetHeight-vh;if(span<=0)return;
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
   sg.video.style.opacity=op.toFixed(3);
   sg.video.style.transform="scale("+(1.1-.07*local)+")";
   if(op>0){active=i;preloadAround(i);
    if(sg.ready&&!reduced){
     var target=lingerEase(local,sg.linger||0)*(sg.dur||8);
     if(Math.abs(target-sg.cur)>.04&&!sg.video.seeking){sg.cur=target;try{sg.video.currentTime=target;}catch(e){}}
    }
   }
  });
  copies.forEach(function(c,ci){
   var segIdx=-1;segs.forEach(function(sg,i){if(sg.copy===ci)segIdx=i;});
   var on=(segIdx===active);
   c.style.opacity=on?1:0;c.style.transform="translateY("+(on?0:26)+"px)";c.style.transition="opacity .45s,transform .45s";
  });
 }
 function onScroll(){if(!ticking){ticking=true;requestAnimationFrame(read);}}
 window.addEventListener("scroll",onScroll,{passive:true});
 window.addEventListener("resize",onScroll,{passive:true});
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
window.addEventListener("scroll",progress,{passive:true});progress();
// Titres lettre par lettre (préserve les .script et les <br>)
function split(el){
 Array.prototype.slice.call(el.childNodes).forEach(function(node){
  if(node.nodeType===3){
   var frag=document.createDocumentFragment();
   node.textContent.split(/(\s+)/).forEach(function(part){
    if(!part)return;
    if(/^\s+$/.test(part)){frag.appendChild(document.createTextNode(" "));return;}
    var mot=document.createElement("span");mot.className="mot";
    part.split("").forEach(function(ch){
     var l=document.createElement("span");l.className="lettre";l.textContent=ch;mot.appendChild(l);});
    frag.appendChild(mot);
   });
   el.replaceChild(frag,node);
  }else if(node.nodeType===1&&node.tagName!=="BR"){split(node);}
 });
}
function fallback(){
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
 gsap.to(".hero .contenu",{yPercent:-14,opacity:.25,ease:"none",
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
 [".etape",".poste",".presta"].forEach(function(sel){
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
  document.querySelectorAll(".presta").forEach(function(c){
   c.addEventListener("mousemove",function(e){
    var r=c.getBoundingClientRect();
    gsap.to(c,{rotateY:((e.clientX-r.left)/r.width-.5)*7,rotateX:-((e.clientY-r.top)/r.height-.5)*7,transformPerspective:800,duration:.4});
   });
   c.addEventListener("mouseleave",function(){gsap.to(c,{rotateX:0,rotateY:0,duration:.6});});
  });
  // Curseur discret
  var cur=document.createElement("div");cur.className="cursor";document.body.appendChild(cur);
  window.addEventListener("mousemove",function(e){
   gsap.to(cur,{x:e.clientX,y:e.clientY,duration:.35,ease:"power3.out"});},{passive:true});
  document.querySelectorAll("a,button").forEach(function(el){
   el.addEventListener("mouseenter",function(){cur.classList.add("big");});
   el.addEventListener("mouseleave",function(){cur.classList.remove("big");});
  });
 }
}
})();
