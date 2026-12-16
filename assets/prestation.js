/* Préversion 9 — pages prestations : widget process, révélations, progression. */
(function(){
"use strict";
var reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
// Widget process : étapes cliquables, sortie aria-live déjà dans le HTML
document.querySelectorAll("[data-process]").forEach(function(w){
 var btns=w.querySelectorAll("[data-process-step]"),
     count=w.querySelector("[data-process-count]"),
     text=w.querySelector("[data-process-text]"),
     track=w.querySelector(".process-track span");
 function show(i){
  btns.forEach(function(b,j){b.setAttribute("aria-pressed",j===i?"true":"false");});
  if(count)count.textContent="ÉTAPE 0"+(i+1)+" / 0"+btns.length;
  if(text){var clone=btns[i].cloneNode(true),num=clone.querySelector("span");
   if(num)num.remove();text.textContent=clone.textContent.trim();}
  if(track)track.style.width=((i+1)/btns.length*100)+"%";
 }
 btns.forEach(function(b,i){b.addEventListener("click",function(){show(i);});});
 if(btns.length)show(0);
});
// Révélations au scroll (gate .js côté CSS ; sans JS tout est visible)
var reveals=document.querySelectorAll(".reveal");
if(reduced||!("IntersectionObserver" in window)){
 reveals.forEach(function(el){el.classList.add("visible");});
}else{
 var io=new IntersectionObserver(function(es){es.forEach(function(e){
  if(e.isIntersecting){e.target.classList.add("visible");io.unobserve(e.target);}
 });},{threshold:.12});
 reveals.forEach(function(el){io.observe(el);});
}
// Barre de progression du film, coalescée en rAF
var bar=document.getElementById("film-progress-bar"),ticking=false;
function progress(){ticking=false;if(!bar)return;
 var h=document.documentElement,max=h.scrollHeight-h.clientHeight;
 bar.style.transform="scaleX("+(max>0?h.scrollTop/max:0)+")";}
window.addEventListener("scroll",function(){
 if(!ticking){ticking=true;requestAnimationFrame(progress);}
},{passive:true});
progress();
})();
