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
// Style a copy of the chart presentation, never the private analysis data.
function chartAppearance(chart,night=dark()){
 if(!night||!chart)return chart;
 const copy=JSON.parse(JSON.stringify(chart)),ink='#e3edf2',grid='#354855',surface='#192630';
 if(copy.library==='plotly'){
  const l=copy.layout||={};l.paper_bgcolor=surface;l.plot_bgcolor=surface;l.font={...l.font,color:ink};
  const title=t=>typeof t==='object'&&t?{...t,font:{...t.font,color:ink}}:t;
  const axis=a=>{if(!a||typeof a!=='object')return;a.tickfont={...a.tickfont,color:ink};a.gridcolor=grid;a.linecolor='#607b8a';a.zerolinecolor='#607b8a';if(a.title)a.title=title(a.title);};
  for(const k of Object.keys(l))if(/^[xy]axis\d*$/.test(k))axis(l[k]);
  for(const k of ['polar','polar2','polar3'])if(l[k]){l[k].bgcolor=surface;axis(l[k].radialaxis);axis(l[k].angularaxis);}
  for(const k of Object.keys(l).filter(k=>/^scene\d*$/.test(k))){const scene=l[k];scene.bgcolor=surface;for(const key of ['xaxis','yaxis','zaxis'])if(scene[key]){axis(scene[key]);scene[key].backgroundcolor=surface;}}
  if(l.title)l.title=title(l.title);if(l.legend)l.legend={...l.legend,font:{...l.legend.font,color:ink}};
  for(const trace of copy.data||[]){if(trace.colorbar){trace.colorbar.tickfont={...trace.colorbar.tickfont,color:ink};if(trace.colorbar.title)trace.colorbar.title=title(trace.colorbar.title);}if(trace.marker?.colorbar){const bar=trace.marker.colorbar;bar.tickfont={...bar.tickfont,color:ink};if(bar.title)bar.title=title(bar.title);}}
 }else if(copy.library==='chartjs'){
  const o=(copy.config.options||={});o.color=ink;
  for(const scale of Object.values(o.scales||{})){if(!scale||typeof scale!=='object')continue;scale.ticks={...scale.ticks,color:ink};scale.grid={...scale.grid,color:grid};if(scale.title)scale.title={...scale.title,color:ink};if(scale.pointLabels)scale.pointLabels={...scale.pointLabels,color:ink};}
  const plugins=(o.plugins||={});if(plugins.legend!==false)plugins.legend={...plugins.legend,labels:{...plugins.legend?.labels,color:ink}};for(const k of ['title','subtitle'])if(plugins[k]&&typeof plugins[k]==='object')plugins[k].color=ink;
 }
 return copy;
}
root.KQTheme={setMode,applyMap,chartAppearance,isNight:dark,getMode:()=>mode};
function init(){for(const el of document.querySelectorAll('[data-kq-theme-select]'))el.addEventListener('change',()=>setMode(el.value));apply();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
media.addEventListener?.('change',()=>{if(mode==='auto')apply();});root.addEventListener('storage',e=>{if(e.key==='kq-theme'&&['auto','day','night'].includes(e.newValue)){mode=e.newValue;apply();}});
})(window);
