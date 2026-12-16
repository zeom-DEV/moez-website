(function(){
"use strict";
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
var fine=window.matchMedia("(pointer: fine)").matches;
if(reduced){document.body.classList.add("reduced");
 document.querySelectorAll("video[autoplay]").forEach(function(v){v.removeAttribute("autoplay");v.pause();});}
// Dialogue publicité avec son
var dlg=document.getElementById("pub-dialog"),vid=document.getElementById("pub-video");
function ouvrir(){if(dlg.showModal){dlg.showModal();vid.play().catch(function(){});}}
["lancer-pub","lancer-pub-2"].forEach(function(id){var b=document.getElementById(id);if(b)b.addEventListener("click",ouvrir);});
document.getElementById("fermer-pub").addEventListener("click",function(){vid.pause();dlg.close();});
dlg.addEventListener("close",function(){vid.pause();});

// Chargeur médias même domaine : vidéos encodées base64 dans le dépôt, décodées en Blob
var mediaCache={};
function loadMedia(name){
 if(mediaCache[name])return mediaCache[name];
 mediaCache[name]=fetch("./assets/"+name+".b64.txt").then(function(r){if(!r.ok)throw new Error(r.status);return r.text();})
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
var pubV=document.getElementById("pub-video");
if(pubV){var oldOuvrir=ouvrir;ouvrir=function(){attach(pubV).then(function(){oldOuvrir();});};
 ["lancer-pub","lancer-pub-2"].forEach(function(id){var b=document.getElementById(id);if(b){b.replaceWith(b.cloneNode(true));}});
 ["lancer-pub","lancer-pub-2"].forEach(function(id){var b=document.getElementById(id);if(b)b.addEventListener("click",ouvrir);});}

// Vidéos de fond : lecture seulement quand la scène est à l'écran (performance mobile)
if(!reduced&&"IntersectionObserver" in window){
 var vio=new IntersectionObserver(function(es){es.forEach(function(e){
  if(e.isIntersecting){e.target.play().catch(function(){});}else{e.target.pause();}
 });},{threshold:.15});
 document.querySelectorAll("video.fond-video").forEach(function(v){vio.observe(v);});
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
 // Scrubbing du film, scène 01, avec zoom traversant en sortie
 var sv=document.getElementById("scrub-video");
 if(sv){
  var proxy={t:0};
  sv.addEventListener("loadedmetadata",function(){
   gsap.to(proxy,{t:sv.duration||41,ease:"none",
    scrollTrigger:{trigger:"#douleur",start:"top top",end:"bottom bottom",scrub:.4,
     onUpdate:function(){var cible=Math.min(proxy.t,(sv.duration||41)-.05);if(sv.readyState>1&&Math.abs(sv.currentTime-cible)>.04&&!sv.seeking)sv.currentTime=cible;}}});
  });
  gsap.fromTo(sv,{scale:1.15},{scale:1.3,opacity:.35,ease:"none",
   scrollTrigger:{trigger:"#douleur",start:"60% top",end:"bottom bottom",scrub:true}});
  gsap.to("#douleur .contenu",{yPercent:-20,opacity:0,ease:"none",
   scrollTrigger:{trigger:"#douleur",start:"70% top",end:"bottom bottom",scrub:true}});
 }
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
