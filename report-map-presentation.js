/* Original geographic map snapshot presentation recovered from scientific-report.js.
No climate analysis, formulas or report generation. */
(function(root){'use strict';
async function captureStationMap(q,kind,signal){
 if(!root.document||!root.maplibregl?.Map||signal.aborted)throw Error('Map library unavailable or capture cancelled');
 if(kind==='local'&&Math.abs(q.lat)>85)throw Error('Local map projection unavailable at polar latitude');
 // Keep the render surface attached and sized, but behind the workspace and inaccessible.
 const container=root.document.createElement('div');container.setAttribute('aria-hidden','true');container.style.cssText='position:fixed;left:0;top:0;width:720px;height:460px;pointer-events:none;z-index:-1;opacity:0.01;';root.document.body.append(container);
 let map,timer,abort;try{
  const zoom=kind==='globe'?Math.max(0,Math.min(2,1.85+Math.log2(Math.max(.15,Math.cos(q.lat*Math.PI/180))))):12;
  map=new root.maplibregl.Map({container,style:root.KQ_ATLAS_CONFIG?.mapStyle||'https://tiles.openfreemap.org/styles/liberty',center:[q.lon,q.lat],zoom,bearing:0,pitch:0,interactive:false,renderWorldCopies:false,fadeDuration:0,attributionControl:false,maxTileCacheSize:32,canvasContextAttributes:{preserveDrawingBuffer:true,antialias:true}});
  return await new Promise((resolve,reject)=>{
   let configured=false,settled=false;
   const finish=(fn,value)=>{if(settled)return;settled=true;clearTimeout(timer);fn(value);};
   abort=()=>finish(reject,Error('Snapshot cancelled'));signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}
   // Optional glyph or tile errors do not invalidate an otherwise fully rendered map.
   const capture=()=>{if(!configured||settled||signal.aborted)return false;try{
    if(!map.areTilesLoaded())return false;
    const layers=map.queryRenderedFeatures().filter(f=>f.source&&f.source!=='report-station');
    if(!layers.length)return false;
    const url=map.getCanvas().toDataURL('image/png');
    if(!url.startsWith('data:image/png;base64,')||url.length<3000)return false;
    finish(resolve,{url,fallback:false});return true;
   }catch{return false;}};
   timer=setTimeout(()=>{if(!capture())finish(reject,Error('Station basemap did not finish rendering'));},18000);
   map.once('style.load',()=>{try{
    map.setProjection({type:kind==='globe'?'globe':'mercator'});
    map.jumpTo({center:[q.lon,q.lat],zoom,bearing:0,pitch:0});
    map.addSource('report-station',{type:'geojson',data:{type:'Feature',geometry:{type:'Point',coordinates:[q.lon,q.lat]},properties:{}}});
    map.addLayer({id:'report-station-halo',type:'circle',source:'report-station',paint:{'circle-radius':12,'circle-color':'#fff','circle-opacity':.95,'circle-stroke-width':2,'circle-stroke-color':'#173b4c'}});
    map.addLayer({id:'report-station-pin',type:'circle',source:'report-station',paint:{'circle-radius':7,'circle-color':'#d33b4a','circle-stroke-width':1,'circle-stroke-color':'#fff'}});
    configured=true;map.triggerRepaint();
   }catch(e){finish(reject,e);}});
   map.on('idle',capture);
  });
 }finally{clearTimeout(timer);if(abort)signal.removeEventListener('abort',abort);map?.remove();container.remove();}
}

let library=null,record=null;
function ensureLibrary(){if(root.maplibregl?.Map)return Promise.resolve();if(!library)library=new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src='https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.js';tag.onload=resolve;tag.onerror=()=>reject(Error('Map library unavailable'));document.head.append(tag);}).catch(e=>{library=null;throw e;});return library;}
function apply(frame,maps){const doc=frame.contentDocument;if(!doc)return;const figures=Array.from(doc.querySelectorAll('.station-location .station-map'));let count=0;for(const [i,kind] of ['globe','local'].entries()){const f=figures[i],entry=maps[kind];if(!f||!entry?.url?.startsWith('data:image/png;base64,'))continue;const slot=f.querySelector('.map-slot');if(!slot)continue;const img=doc.createElement('img');img.src=entry.url;img.alt=kind==='globe'?'Earth view centered on weather station':'Local street map centered on weather station';slot.replaceChildren(img);const cap=slot.nextElementSibling;if(cap)cap.textContent=kind==='globe'?'Earth view centered on the weather station.':'Local streets and surroundings; north up.';count++;}if(count){for(const p of doc.querySelectorAll('.station-location .meta'))if(p.textContent.includes('No geographic basemap included.'))p.textContent=p.textContent.replace('No geographic basemap included.','Basemap: © OpenStreetMap contributors · OpenFreeMap (openfreemap.org).');}}
function current(){const d=typeof report!=='undefined'?report:null;const q=d?.dashboard?.station;if(!d||!Number.isFinite(q?.lat)||!Number.isFinite(q?.lon)||Math.abs(q.lat)>90||Math.abs(q.lon)>180)return null;if(record?.study===d)return record;record?.controller.abort();const controller=new AbortController(),r={study:d,controller,maps:{},promise:null};record=r;r.promise=(async()=>{try{await ensureLibrary();for(const kind of ['globe','local']){if(controller.signal.aborted)return;try{r.maps[kind]=await captureStationMap(q,kind,controller.signal);}catch{}}}catch{}if(record===r&&!controller.signal.aborted)apply(document.getElementById('report'),r.maps);return r.maps;})();return r;}
const frame=document.getElementById('report');if(!frame)return;frame.addEventListener('load',()=>{const r=current();if(r)apply(frame,r.maps);else{record?.controller.abort();record=null;}});
const print=document.getElementById('print');if(!print)return;const original=print.onclick;print.onclick=async e=>{const r=current();if(!r)return original?.call(print,e);if(print.disabled)return;print.disabled=true;const label=print.textContent;print.textContent='Preparing report maps…';try{await r.promise;if(record===r&&typeof report!=='undefined'&&report===r.study){apply(frame,r.maps);original?.call(print,e);}}finally{print.disabled=false;print.textContent=label;}};
root.firebase?.auth().onAuthStateChanged(u=>{if(!u){record?.controller.abort();record=null;}});
})(window);