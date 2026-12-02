/* Original report geographic snapshot functions, presentation only. */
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

function apply(frame,maps){const doc=frame.contentDocument;if(!doc)return;const figures=Array.from(doc.querySelectorAll('.station-location .station-map'));let count=0;for(const [i,kind] of ['globe','local'].entries()){const f=figures[i],entry=maps[kind];if(!f||!entry?.url?.startsWith('data:image/png;base64,'))continue;const slot=f.querySelector('.map-slot');if(!slot)continue;const img=doc.createElement('img');img.src=entry.url;img.alt=kind==='globe'?'Earth view centered on weather station':'Local street map centered on weather station';slot.replaceChildren(img);const cap=slot.nextElementSibling;if(cap)cap.textContent=kind==='globe'?'Earth view centered on the weather station.':'Local streets and surroundings; north up.';count++;}if(count){for(const p of doc.querySelectorAll('.station-location .meta'))if(p.textContent.includes('No geographic basemap included.'))p.textContent=p.textContent.replace('No geographic basemap included.','Basemap: © OpenStreetMap contributors · OpenFreeMap (openfreemap.org).');}}

root.KQReportMaps={async prepare(frame,study,signal){const q=study?.dashboard?.station;if(!q||!Number.isFinite(q.lat)||!Number.isFinite(q.lon)||signal.aborted)return 0;try{await root.KQAtlas.ensureMapLibrary();}catch{return 0;}const maps={};for(const kind of ['globe','local']){if(signal.aborted)return 0;try{maps[kind]=await captureStationMap(q,kind,signal);}catch{}}if(!signal.aborted&&frame.isConnected)apply(frame,maps);return Object.keys(maps).length;}};
})(window);