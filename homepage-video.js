/* Muted decorative hero video. Never blocks navigation or the weather atlas. */
(function(){
'use strict';
const video=document.getElementById('hero-background-video'),button=document.getElementById('hero-video-toggle');if(!video||!button)return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');let paused=reduce.matches||!!navigator.connection?.saveData,visible=true,failed=false,closed=false;
function label(){button.textContent=paused?'Play background video':'Pause background video';button.setAttribute('aria-pressed',String(paused));}
function sync(){if(closed||failed)return;if(paused||!visible||document.hidden){video.pause();return;}if(!video.src){video.src=video.dataset.src;video.load();}video.play().catch(error=>{if(error.name==='AbortError'||closed||document.hidden||!visible)return;paused=true;label();});}
video.muted=true;video.defaultMuted=true;video.playsInline=true;button.hidden=false;label();
video.addEventListener('playing',()=>video.classList.add('is-playing'));video.addEventListener('error',()=>{failed=true;video.classList.remove('is-playing');button.hidden=true;});
button.addEventListener('click',()=>{paused=!paused;label();sync();});reduce.addEventListener?.('change',e=>{paused=e.matches;label();sync();});document.addEventListener('visibilitychange',sync);
let observer;if('IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:.05});observer.observe(video);}else sync();
window.addEventListener('pagehide',()=>{closed=true;video.pause();observer?.disconnect();},{once:true});
})();
