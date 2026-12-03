/* Decorative video loads only after explicit opt-in; static background otherwise. */
(function(){
'use strict';
const video=document.getElementById('hero-background-video');if(!video)return;
let visible=true,closed=false,failed=false,observer;
function allowed(){return window.KQHomeMotion?.mode==='dynamic'&&!navigator.connection?.saveData;}
function sync(){
 if(closed||failed)return;
 if(!allowed()||!visible||document.hidden){
  video.pause();video.classList.remove('is-playing');
  if(!allowed()&&video.hasAttribute('src')){video.removeAttribute('src');video.load();}
  return;
 }
 if(!video.hasAttribute('src')){video.src=video.dataset.src;video.load();}
 video.playbackRate=.75;
 video.play().catch(()=>video.classList.remove('is-playing'));
}
video.muted=true;video.defaultMuted=true;video.playsInline=true;
video.addEventListener('playing',()=>{if(allowed()&&visible&&!document.hidden)video.classList.add('is-playing');else sync();});
video.addEventListener('pause',()=>video.classList.remove('is-playing'));
video.addEventListener('error',()=>{if(video.hasAttribute('src')){failed=true;video.classList.remove('is-playing');}});
window.addEventListener('kq-motion-change',sync);document.addEventListener('visibilitychange',sync);
navigator.connection?.addEventListener?.('change',sync);
if('IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.05});observer.observe(video);}else sync();
window.addEventListener('pagehide',()=>{closed=true;video.pause();observer?.disconnect();},{once:true});
})();
