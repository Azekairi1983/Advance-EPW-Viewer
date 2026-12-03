/* Shared homepage motion preference. Dynamic is default; OS reduction cannot be overridden. */
(function(root){
'use strict';
function effectiveMode(preference,reduced){return reduced||preference==='reduced'?'reduced':preference==='calm'?'calm':'dynamic';}
if(typeof module==='object'&&module.exports){module.exports={effectiveMode};return;}
const query=root.matchMedia('(prefers-reduced-motion: reduce)'),key='kq-home-motion-v1';
let preference='dynamic';try{const saved=root.localStorage.getItem(key);if(['calm','dynamic','reduced'].includes(saved))preference=saved;}catch{}
const control=document.getElementById('hero-motion-mode'),note=document.getElementById('hero-motion-note');
function apply(){const mode=effectiveMode(preference,query.matches);document.documentElement.dataset.kqMotion=mode;if(control){control.value=mode;control.disabled=query.matches;}if(note)note.textContent=query.matches?'Device reduced-motion preference is active.':mode==='dynamic'?'Motion enabled. Use this menu to stop all decorative motion.':mode==='reduced'?'All decorative motion is disabled.':'Static globe and background. Explore manually.';root.dispatchEvent(new CustomEvent('kq-motion-change',{detail:{mode}}));}
root.KQHomeMotion={get mode(){return effectiveMode(preference,query.matches);}};
control?.addEventListener('change',()=>{if(query.matches)return;preference=control.value;try{root.localStorage.setItem(key,preference);}catch{}apply();});
query.addEventListener?.('change',apply);
apply();
})(typeof window==='undefined'?globalThis:window);
