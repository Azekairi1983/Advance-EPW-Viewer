/* Original report geographic snapshot functions, presentation only. */
(function(root){'use strict';
// Radius and peer coordinates are outputs of the private engine, not client-side station selection.
function reportBenchmark(study,q){
 const b=study?.benchmarking||study?.dashboard?.benchmarking;
 if(!b||!['screened','insufficient','unavailable'].includes(b.status)||!b.anchor||!validStation(b.anchor)||!validStation(q)||Math.abs(b.anchor.lat-q.lat)>.001||Math.abs(b.anchor.lon-q.lon)>.001||![5,10,25,50,100,200,300,500,750,1000].includes(b.radiusMiles)||Math.abs(b.radiusKm-b.radiusMiles*1.609344)>.001||!Array.isArray(b.peers)||b.peers.some(p=>!validStation(p))||(!b.reference&&b.peers.length))return null;
 return b;
}
function radiusGeometry(q,b){
 const rad=Math.PI/180,lat=q.lat*rad,lon=q.lon*rad,d=b.radiusKm/6371,ring=[];
 for(let i=0;i<=120;i++){
  const az=2*Math.PI*i/120,phi=Math.asin(Math.sin(lat)*Math.cos(d)+Math.cos(lat)*Math.sin(d)*Math.cos(az)),lam=lon+Math.atan2(Math.sin(az)*Math.sin(d)*Math.cos(lat),Math.cos(d)-Math.sin(lat)*Math.sin(phi));
  ring.push([lam/rad,phi/rad]);
 }
 return {type:'Feature',properties:{},geometry:{type:'LineString',coordinates:ring}};
}
function radiusPeerFeatures(b){
 return {type:'FeatureCollection',features:b.peers.map(p=>({type:'Feature',geometry:{type:'Point',coordinates:[p.lon,p.lat]},properties:{representative:p.station===b.representative?.station}}))};
}
function reportLocalZoom(q,b){return Math.max(2,Math.min(14,Math.log2(40075*Math.max(.08,Math.cos(q.lat*Math.PI/180))*185/(512*b.radiusKm))));}
async function captureStationMap(q,kind,signal){
 if(!root.document||!root.maplibregl?.Map||signal.aborted)throw Error('Map library unavailable or capture cancelled');
 if(kind==='local'&&Math.abs(q.lat)>85)throw Error('Local map projection unavailable at polar latitude');
 // Keep the render surface attached and sized, but behind the workspace and inaccessible.
 const container=root.document.createElement('div');container.setAttribute('aria-hidden','true');container.style.cssText='position:fixed;left:0;top:0;width:720px;height:460px;pointer-events:none;z-index:-1;opacity:0.01;';root.document.body.append(container);
 let map,timer,abort;try{
  const b=q.benchmarking;const zoom=kind==='globe'?Math.max(0,Math.min(2,1.85+Math.log2(Math.max(.15,Math.cos(q.lat*Math.PI/180))))):b?reportLocalZoom(q,b):12;
  map=new root.maplibregl.Map({container,style:root.KQ_ATLAS_CONFIG?.mapStyle||'https://tiles.openfreemap.org/styles/liberty',center:[q.lon,q.lat],zoom,bearing:0,pitch:0,interactive:false,renderWorldCopies:false,fadeDuration:0,attributionControl:false,maxTileCacheSize:32,canvasContextAttributes:{preserveDrawingBuffer:true,antialias:true}});
  return await new Promise((resolve,reject)=>{
   let configured=false,settled=false;
   const finish=(fn,value)=>{if(settled)return;settled=true;clearTimeout(timer);fn(value);};
   abort=()=>finish(reject,Error('Snapshot cancelled'));signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}
   // Optional glyph or tile errors do not invalidate an otherwise fully rendered map.
   const capture=()=>{if(!configured||settled||signal.aborted)return false;try{
    if(!map.areTilesLoaded())return false;
    const layers=map.queryRenderedFeatures().filter(f=>f.source&&!['report-station','report-radius','report-peers'].includes(f.source));
    if(!layers.length)return false;
    const url=map.getCanvas().toDataURL('image/png');
    if(!url.startsWith('data:image/png;base64,')||url.length<3000)return false;
    finish(resolve,{url,fallback:false,radiusMiles:b?.radiusMiles||null});return true;
   }catch{return false;}};
   timer=setTimeout(()=>{if(!capture())finish(reject,Error('Station basemap did not finish rendering'));},18000);
   map.once('style.load',()=>{try{
    map.setProjection({type:kind==='globe'?'globe':'mercator'});
    map.jumpTo({center:[q.lon,q.lat],zoom,bearing:0,pitch:0});
    if(b){
     map.addSource('report-radius',{type:'geojson',data:radiusGeometry(q,b)});
     map.addLayer({id:'report-radius-line',type:'line',source:'report-radius',paint:{'line-color':'#137b76','line-width':3,'line-dasharray':[2,1]}});
     map.addSource('report-peers',{type:'geojson',data:radiusPeerFeatures(b)});
     map.addLayer({id:'report-peer-pins',type:'circle',source:'report-peers',paint:{'circle-radius':4,'circle-color':['case',['get','representative'],'#16834f','#708c9f'],'circle-stroke-width':1,'circle-stroke-color':'#fff'}});
    }
    map.addSource('report-station',{type:'geojson',data:{type:'Feature',geometry:{type:'Point',coordinates:[q.lon,q.lat]},properties:{}}});
    map.addLayer({id:'report-station-halo',type:'circle',source:'report-station',paint:{'circle-radius':12,'circle-color':'#fff','circle-opacity':.95,'circle-stroke-width':2,'circle-stroke-color':'#173b4c'}});
    map.addLayer({id:'report-station-pin',type:'circle',source:'report-station',paint:{'circle-radius':7,'circle-color':'#d33b4a','circle-stroke-width':1,'circle-stroke-color':'#fff'}});
    configured=true;map.triggerRepaint();
   }catch(e){finish(reject,e);}});
   map.on('idle',capture);
  });
 }finally{clearTimeout(timer);if(abort)signal.removeEventListener('abort',abort);map?.remove();container.remove();}
}

// All three report editions share the same location block and the same in-memory
// map pair, including a clearly labeled coordinate locator if tiles are unavailable.
const stationMaps=new WeakMap();
const validStation=q=>q&&Number.isFinite(q.lat)&&Number.isFinite(q.lon)&&Math.abs(q.lat)<=90&&Math.abs(q.lon)<=180;
const coord=q=>q.lat.toFixed(4)+'°, '+q.lon.toFixed(4)+'°';
function makeNode(d,tag,cls,text){const n=d.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function normalizeLocation(doc,study){
 const h=doc.querySelector('header');if(!h)return null;
 const existing=Array.from(doc.querySelectorAll('section')).filter(s=>s.classList.contains('station-location')||s.querySelector('h2')?.textContent.trim()==='Weather station location');
 const section=makeNode(doc,'section','station-location kq-unified-location');
 section.append(makeNode(doc,'div','kicker','00 / WEATHER STATION LOCATION'),makeNode(doc,'h2',null,'Weather station location'));
 const q=study?.dashboard?.station;
 let validatedMetadata='';
 if(typeof study?.full==='string'){try{const full=new doc.defaultView.DOMParser().parseFromString(study.full,'text/html');validatedMetadata=full.querySelector('.station-location p.meta')?.textContent.trim()||'';}catch{}}
 const meta=makeNode(doc,'p','meta',validStation(q)?validatedMetadata||'EPW station coordinates: '+coord(q):'Valid station coordinates were not supplied in the EPW header.');
 section.append(meta);const benchmark=reportBenchmark(study,q);if(benchmark)section.append(makeNode(doc,'p','meta','Comparison boundary: '+benchmark.radiusMiles+' mi ('+benchmark.radiusKm.toFixed(1)+' km) · '+benchmark.peers.length+' retained peers.'+(!benchmark.reference?' Configured extent only; screening unavailable.':'')));
 const grid=makeNode(doc,'div','station-maps');
 for(const kind of ['globe','local']){
  const fig=makeNode(doc,'figure','station-map'),head=makeNode(doc,'figcaption'),slot=makeNode(doc,'div','map-slot'),cap=makeNode(doc,'figcaption');
  head.append(makeNode(doc,'strong',null,kind==='globe'?'Global station locator':'Local station context'));slot.dataset.stationMap=kind;
  slot.append(makeNode(doc,'p',null,validStation(q)?'Preparing station locator…':'Map withheld — coordinates unavailable.'));
  fig.append(head,slot,cap);grid.append(fig);
 }
 section.append(grid,makeNode(doc,'p','meta kq-map-source','Marker identifies the EPW station, not necessarily the project address. Geographic context is not a survey or site hazard assessment.'));
 for(const old of existing)old.remove();
 h.after(section);
 const style=makeNode(doc,'style');style.textContent='.kq-unified-location{break-inside:avoid;page-break-inside:avoid;margin:18px 0!important}.kq-unified-location .station-maps{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}.kq-unified-location .station-map{min-width:0;margin:0;padding:7px;border:1px solid #d2dce0}.kq-unified-location .map-slot{aspect-ratio:720/460;min-height:0;display:flex;align-items:center;justify-content:center;background:#edf3f5;overflow:hidden}.kq-unified-location .map-slot img{display:block;width:100%;height:auto;aspect-ratio:720/460;object-fit:contain}.kq-unified-location figcaption{font-size:9pt;margin:4px 0}.kq-unified-location .kq-map-source{font-size:8pt}';
 doc.head.append(style);return section;
}
function coordinateLocator(q,kind){
 const b=q.benchmarking,world=kind==='globe',x=48+(q.lon+180)/360*624,y=52+(90-q.lat)/180*312;
 let drawing='<rect width="720" height="460" fill="#edf3f5"/><rect x="48" y="52" width="624" height="312" rx="4" fill="#f8fbfc" stroke="#8ca9b4"/>';
 if(world){
  for(let a=-180;a<=180;a+=30){const p=48+(a+180)/360*624;drawing+='<path d="M'+p+' 52V364" stroke="#c8d9df"/>';if(a%60===0)drawing+='<text x="'+p+'" y="383" text-anchor="middle">'+a+'°</text>';}
  for(let a=-90;a<=90;a+=30){const p=52+(90-a)/180*312;drawing+='<path d="M48 '+p+'H672" stroke="#c8d9df"/><text x="39" y="'+(p+4)+'" text-anchor="end">'+a+'°</text>';}
  drawing+='<path d="M'+x+' 52V364 M48 '+y+'H672" stroke="#176b64" stroke-dasharray="5 5"/><circle cx="'+x+'" cy="'+y+'" r="7" fill="#c43b42" stroke="white" stroke-width="2"/>';
 }else{
  for(let i=0;i<=8;i++){const p=48+i*78;drawing+='<path d="M'+p+' 52V364" stroke="#d4e2e7"/>';}
  for(let i=0;i<=4;i++){const p=52+i*78;drawing+='<path d="M48 '+p+'H672" stroke="#d4e2e7"/>';}
  drawing+='<path d="M360 52V364 M48 208H672" stroke="#176b64" stroke-dasharray="5 5"/><circle cx="360" cy="208" r="9" fill="#c43b42" stroke="white" stroke-width="3"/><path d="M626 121V76L617 91M626 76L635 91" fill="none" stroke="#173b4c" stroke-width="2"/><text x="626" y="69" text-anchor="middle">N</text><text x="360" y="383" text-anchor="middle">Station centered · schematic, not to scale</text>';
 }
 if(b){
  if(world){
   const rr=b.radiusKm/6371*180/Math.PI;
   drawing+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+(rr*624/360/Math.max(.01,Math.cos(q.lat*Math.PI/180)))+'" ry="'+(rr*312/180)+'" fill="none" stroke="#137b76" stroke-width="1"/>';
  }else{
   drawing+='<circle cx="360" cy="208" r="140" fill="none" stroke="#137b76" stroke-width="2" stroke-dasharray="5 4"/>';
   for(const p of b.peers){const rad=Math.PI/180,a=q.lat*rad,z=p.lat*rad,d=(p.lon-q.lon)*rad,az=Math.atan2(Math.sin(d)*Math.cos(z),Math.cos(a)*Math.sin(z)-Math.sin(a)*Math.cos(z)*Math.cos(d)),dist=140*p.distanceKm/b.radiusKm;if(Number.isFinite(dist))drawing+='<circle cx="'+(360+dist*Math.sin(az))+'" cy="'+(208-dist*Math.cos(az))+'" r="4" fill="'+(p.station===b.representative?.station?'#16834f':'#708c9f')+'" stroke="white"/>';}
   drawing+='<rect x="95" y="369" width="530" height="24" fill="#edf3f5"/><text x="360" y="385" text-anchor="middle">Azimuthal radius schematic; '+b.radiusMiles+' mi search</text>';
  }
 }
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 460" font-family="Arial,sans-serif" font-size="13" fill="#284d60">'+drawing+'<text x="360" y="29" text-anchor="middle" font-size="19" font-weight="bold">'+(world?'Global coordinate locator':'Local coordinate reference')+'</text><text x="360" y="416" text-anchor="middle" font-size="16" font-weight="bold">'+coord(q)+'</text><text x="360" y="440" text-anchor="middle">Coordinate-only view — geographic basemap not captured</text></svg>';
 return {url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),fallback:true,radiusMiles:b?.radiusMiles||null};
}
function apply(frame,maps){const doc=frame.contentDocument;if(!doc)return 0;let count=0,real=0;
 for(const kind of ['globe','local']){const slot=doc.querySelector('.kq-unified-location [data-station-map="'+kind+'"]'),entry=maps[kind];if(!slot||!entry)continue;const img=makeNode(doc,'img');img.src=entry.url;img.alt=kind==='globe'?'Global station locator':'Local station context';slot.replaceChildren(img);const cap=slot.nextElementSibling;if(cap)cap.textContent=(entry.fallback?'Coordinate-only schematic; geographic basemap unavailable.':kind==='globe'?'Earth view centered on the weather station.':'Local streets and surroundings; north up.')+(entry.radiusMiles?' Comparison radius: '+entry.radiusMiles+' mi.':'');count++;if(!entry.fallback)real++;}
 const note=doc.querySelector('.kq-unified-location .kq-map-source');if(note&&real)note.textContent+=' Basemap: © OpenStreetMap contributors · OpenFreeMap (openfreemap.org).';
 if(maps.globe?.radiusMiles&&maps.local?.radiusMiles&&count===2){for(const label of ['Globe radius locator','Local radius map'])doc.querySelector('svg[aria-label="'+label+'"]')?.remove();}
 return count;
}
function getMaps(study,timeout=10000){
 if(stationMaps.has(study))return stationMaps.get(study);
 const station=study?.dashboard?.station;if(!validStation(station))return Promise.resolve({});const q={...station,benchmarking:reportBenchmark(study,station)};
 const ctl=new AbortController();
 const task=(async()=>{const maps={globe:coordinateLocator(q,'globe'),local:coordinateLocator(q,'local')};let timer;
 try{
 const capture=(async()=>{try{await root.KQAtlas.ensureMapLibrary();if(ctl.signal.aborted)return;await Promise.all(['globe','local'].map(async kind=>{try{const m=await captureStationMap(q,kind,ctl.signal);if(!ctl.signal.aborted)maps[kind]=m;}catch{}}));}catch{}})();
 await Promise.race([capture,new Promise(resolve=>{timer=setTimeout(()=>{ctl.abort();resolve();},timeout);})]);
 }finally{clearTimeout(timer);ctl.abort();}
 return maps;
 })();
 stationMaps.set(study,task);return task;
}
const api={normalizeLocation,coordinateLocator,getMaps,reportBenchmark,radiusGeometry,radiusPeerFeatures,reportLocalZoom,async prepare(frame,study,signal){const maps=await getMaps(study);if(!signal.aborted&&frame.isConnected){const n=apply(frame,maps);await Promise.race([Promise.allSettled(Array.from(frame.contentDocument.querySelectorAll('.kq-unified-location img'),img=>img.decode?.())),new Promise(resolve=>setTimeout(resolve,500))]);return n;}return 0;}};
if(typeof module==='object'&&module.exports)module.exports=api;else root.KQReportMaps=api;
})(typeof window!=='undefined'?window:globalThis);
