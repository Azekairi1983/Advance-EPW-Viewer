/* Shared site and Atlas appearance; no changes to engineering values or map sources. */
(function(root){
'use strict';
const media=root.matchMedia('(prefers-color-scheme: dark)');
let mode='auto';try{const saved=localStorage.getItem('kq-theme');if(['auto','day','night'].includes(saved))mode=saved;}catch{}
const original=new WeakMap();
function dark(){return mode==='night'||(mode==='auto'&&media.matches);}
function apply(){document.documentElement.dataset.kqTheme=dark()?'night':'day';document.documentElement.style.colorScheme=dark()?'dark':'light';for(const el of document.querySelectorAll('[data-kq-theme-select]'))el.value=mode;root.dispatchEvent(new CustomEvent('kq-theme-change'));}
function setMode(value){if(!['auto','day','night'].includes(value))return;mode=value;try{localStorage.setItem('kq-theme',mode);}catch{}apply();}
function palette(layer){
 const key=(layer.id+' '+(layer['source-layer']||'')).toLowerCase();
 if(/^(hero-|kq-)/.test(layer.id))return {};
 const water=/water|ocean|river|lake/.test(key),green=/park|forest|wood|grass|vegetation|landcover/.test(key);
 if(layer.type==='background')return {'background-color':'#10202d'};
 if(layer.type==='fill')return {'fill-color':water?'#102b44':green?'#253c38':/building/.test(key)?'#36444c':'#293b46'};
 if(layer.type==='fill-extrusion')return {'fill-extrusion-color':'#35434b'};
 if(layer.type==='line')return {'line-color':water?'#294e66':/road|highway|motorway|transportation/.test(key)?'#52616b':'#43545e'};
 if(layer.type==='symbol')return {'text-color':'#c4d4dd','text-halo-color':'#14232e'};
 return {};
}
function applyMap(map,night=dark()){
 if(!map||!map.getStyle()?.layers)return;
 let saved=original.get(map);if(!saved){saved=new Map();original.set(map,saved);}
 for(const layer of map.getStyle().layers){const changes=palette(layer);for(const [prop,value] of Object.entries(changes)){const id=layer.id+'|'+prop;try{if(!saved.has(id))saved.set(id,map.getPaintProperty(layer.id,prop));map.setPaintProperty(layer.id,prop,night?value:saved.get(id));}catch{}}}
}
root.KQTheme={setMode,applyMap,isNight:dark,getMode:()=>mode};
function init(){for(const el of document.querySelectorAll('[data-kq-theme-select]'))el.addEventListener('change',()=>setMode(el.value));apply();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
media.addEventListener?.('change',()=>{if(mode==='auto')apply();});root.addEventListener('storage',e=>{if(e.key==='kq-theme'&&['auto','day','night'].includes(e.newValue)){mode=e.newValue;apply();}});
})(window);
