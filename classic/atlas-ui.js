/* KlimaKoIQ original weather-atlas controller; no weather files stored on disk. */
(function(){
'use strict';
const $=id=>document.getElementById(id),cfg=window.KQ_ATLAS_CONFIG||{},panel=$('weather-atlas');
if(!panel)return;
let map=null,worker=null,opened=false,generation=0,searchSeq=0,debounce=0,geocode=null,selected=null,activeRequest=null,archiveDeadline=0,selectionSeq=0,ready=false,features=null,library=null,resizeObserver=null,selectedMarker=null,clusteredView=false;
const touch=()=>matchMedia('(any-pointer: coarse)').matches||navigator.maxTouchPoints>0;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches||matchMedia('(max-width: 640px)').matches||(navigator.deviceMemory&&navigator.deviceMemory<=4);
// Same globe geometry as the existing landing-page visualization. Only the initial overview camera changes.
function atlasOverviewZoom(width,height,lat=20){
 if(!(width>0&&height>0))return 1.2;
 const target=.465*Math.min(width,height),d=1.5*height,t=target*target/d,r=t+Math.hypot(target,t);
 return Math.max(0,Math.min(4.2,Math.log2(r*2*Math.PI*Math.cos(lat*Math.PI/180)/512)));
}
function status(s){$('atlas-status').textContent=s;}
function endpoint(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
const configuredRelay=endpoint(cfg.relay),geo=endpoint(cfg.geocoder);let cooldownUntil=0;let relay=null,relayPending=false,relayAbort=null,relayMessage='Weather access has not been checked.';const regions=window.KQAtlasCore.regions,colors=['match',['get','region'],...regions.flatMap(r=>[r.id,r.color]),'#64748b'];const clusterProps=Object.fromEntries(regions.map(r=>['r'+r.id,['+',['case',['==',['get','region'],r.id],1,0]]]));const clusterColor=['case',...regions.flatMap(r=>[['==',['get','r'+r.id],['get','point_count']],r.color]),'#64748b'];
function legend(counts=Array(8).fill(0)){const el=$('atlas-region-legend');if(!el)return;el.replaceChildren();for(const r of [...regions,{id:0,name:'Shared / unclassified',color:'#64748b'}]){if(r.id===0&&!counts[0])continue;const b=document.createElement('span'),dot=document.createElement('i');dot.style.background=r.color;b.append(dot,document.createTextNode(r.name+' · '+Number(counts[r.id]||0).toLocaleString()));el.append(b);}}
function drawBenchmarkRadius(recenter=false){
 const info=window.kqAtlasBenchmark?.(),api=window.KQReportMaps,note=$('atlas-benchmark-note');
 const b=info?.benchmarking,q=info?.station;const match=!!b&&(!selected||(Math.abs(selected.lat-q.lat)<=.001&&Math.abs(selected.lon-q.lon)<=.001));
 if(note){note.hidden=!match;note.textContent=match?(b.reference?'Analyzed weather comparison':'Configured extent only; catalogue screening unavailable')+' · '+b.radiusMiles+' mi ('+b.radiusKm.toFixed(1)+' km) · '+b.peers.length+' qualified peers.': '';}
 if(!map||!map.isStyleLoaded())return;
 const empty={type:'FeatureCollection',features:[]};
 const ring=match&&api?api.radiusGeometry(q,b):empty,peers=match&&api?api.radiusPeerFeatures(b):empty;
 for(const [id,data] of [['kq-benchmark-radius',ring],['kq-benchmark-peers',peers]]){const src=map.getSource(id);if(src)src.setData(data);else map.addSource(id,{type:'geojson',data});}
 if(!map.getLayer('kq-benchmark-radius-line'))map.addLayer({id:'kq-benchmark-radius-line',type:'line',source:'kq-benchmark-radius',paint:{'line-color':'#2ba79d','line-width':3,'line-dasharray':[2,1]}});
 if(!map.getLayer('kq-benchmark-peer-pins'))map.addLayer({id:'kq-benchmark-peer-pins',type:'circle',source:'kq-benchmark-peers',paint:{'circle-radius':5,'circle-color':['case',['get','representative'],'#16834f','#91b5cd'],'circle-stroke-width':1,'circle-stroke-color':'#fff'}});
 if(match&&recenter&&!selected&&api)map.jumpTo({center:[q.lon,q.lat],zoom:api.reportLocalZoom(q,b)});
}
function clearSelection(){selectionSeq++;selected=null;selectedMarker?.remove();selectedMarker=null;$('atlas-selection').hidden=true;$('atlas-variants').replaceChildren();$('atlas-selected-file').value='';$('atlas-manual').hidden=true;}
function stopArchive(){clearTimeout(archiveDeadline);archiveDeadline=0;if(activeRequest!==null){worker?.postMessage({type:'cancel'});window.kqCancelAtlasLoad?.(activeRequest);activeRequest=null;}$('atlas-load').disabled=relayPending||!configuredRelay;$('atlas-cancel').hidden=true;$('atlas-import').disabled=false;}
// MapLibre emits AbortError when a pending style/tile fetch is canceled during remove().
function disposeAtlasMap(instance){
 if(!instance)return;
 const isAbort=error=>error?.name==='AbortError';
 // Handle only cancellation from this retiring map; all other errors remain visible.
 instance.on('error',event=>{if(!isAbort(event.error))console.error('Weather Atlas map cleanup:',event.error||event);});
 try{instance.remove();}catch(error){if(!isAbort(error))console.error('Weather Atlas map cleanup:',error);}
}
function close(){if(!opened&&!map&&!worker&&!relayAbort&&!geocode&&activeRequest===null)return;opened=false;generation++;relayAbort?.abort();relayAbort=null;relay=null;relayPending=false;clearTimeout(debounce);geocode?.abort();geocode=null;stopArchive();worker?.terminate();worker=null;resizeObserver?.disconnect();resizeObserver=null;selectedMarker?.remove();selectedMarker=null;const retiring=map;map=null;disposeAtlasMap(retiring);ready=false;features=null;clusteredView=false;const mode=$('atlas-station-mode');if(mode){mode.disabled=true;mode.textContent='Performance mode';mode.setAttribute('aria-pressed','false');}legend();clearSelection();$('atlas-results').replaceChildren();}
function libraryLoad(){
 if(window.maplibregl)return Promise.resolve();
 if(library)return library;
 library=new Promise((resolve,reject)=>{const css=document.createElement('link');css.rel='stylesheet';css.href='https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.css';document.head.append(css);const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.js';const timer=setTimeout(()=>{s.remove();reject(Error('Map library timed out'));},20000);s.onload=()=>{clearTimeout(timer);resolve();};s.onerror=()=>{clearTimeout(timer);s.remove();reject(Error('Map library unavailable'));};document.head.append(s);}).catch(e=>{library=null;throw e;});return library;
}
function pickStationFeature(m,p,radius){
 const hits=m.queryRenderedFeatures([[p.x-radius,p.y-radius],[p.x+radius,p.y+radius]],{layers:['kq-points','kq-clusters']});
 let best=null,distance=Infinity;
 for(const f of hits){if(f.geometry?.type!=='Point')continue;const q=m.project(f.geometry.coordinates);const d=Math.hypot(q.x-p.x,q.y-p.y);if(d<=radius&&d<distance){best=f;distance=d;}}
 return best;
}
// Small GPU-rendered circles at world scale; the touch hit area remains independent.
function stationRadius(){return ['interpolate',['linear'],['zoom'],0,1.25,2,1.8,4,2.8,6,4.5,9,7,12,9,14,11];}
function stationStroke(){return ['interpolate',['linear'],['zoom'],0,.15,3,.3,6,.7,9,1.2,14,1.5];}
function updateStationMode(){
 const button=$('atlas-station-mode'),source=map?.getSource('kq-stations');
 if(button){button.disabled=!source||typeof source.setClusterOptions!=='function';button.textContent=clusteredView?'Show all station dots':'Performance mode';button.setAttribute('aria-pressed',String(clusteredView));}
 $('atlas-map-note').textContent=clusteredView?'Performance mode · tap a cluster to expand it':touch()?'All stations shown · pinch to enlarge dots · tap to select':'All stations shown · zoom to enlarge dots · click to select';
}
async function toggleStationMode(){
 const m=map,source=m?.getSource('kq-stations'),button=$('atlas-station-mode');
 if(!source||typeof source.setClusterOptions!=='function'||button?.disabled)return;
 const next=!clusteredView;if(button)button.disabled=true;
 try{await source.setClusterOptions({cluster:next,clusterMaxZoom:6,clusterRadius:42});if(map===m&&opened){clusteredView=next;updateStationMode();}}
 catch{if(map===m&&opened){updateStationMode();$('atlas-map-note').textContent='Could not switch station display mode. Current map remains available.';}}
}
function addStations(){if(!map||!features)return;const source=map.getSource('kq-stations');if(source){source.setData(features);features=null;return;}if(!map.isStyleLoaded())return;map.addSource('kq-stations',{type:'geojson',data:features,cluster:clusteredView,clusterProperties:clusterProps,clusterMaxZoom:6,clusterRadius:42,maxzoom:14,attribution:'Weather stations: Climate.OneBuilding.org'});features=null;
 map.addLayer({id:'kq-clusters',type:'circle',source:'kq-stations',filter:['has','point_count'],paint:{'circle-color':clusterColor,'circle-opacity':.9,'circle-stroke-color':'#fff','circle-stroke-width':1,'circle-radius':['step',['get','point_count'],touch()?19:13,30,touch()?22:17,150,touch()?25:22]}});
 map.addLayer({id:'kq-counts',type:'symbol',source:'kq-stations',filter:['has','point_count'],layout:{'text-field':['get','point_count_abbreviated'],'text-size':11},paint:{'text-color':'#fff'}});
 map.addLayer({id:'kq-points',type:'circle',source:'kq-stations',filter:['!',['has','point_count']],paint:{'circle-radius':stationRadius(),'circle-color':colors,'circle-stroke-color':'#fff','circle-stroke-width':stationStroke(),'circle-opacity':.95}});
 updateStationMode();
 // One click path for touch and mouse. The nearest rendered feature wins; tapping empty space does nothing.
 map.on('click',async e=>{
  const m=map;if(!m||!m.getLayer('kq-points'))return;
  const f=pickStationFeature(m,e.point,touch()?22:6);if(!f)return;
  if(f.properties?.cluster_id!=null){
   try{const z=await m.getSource('kq-stations').getClusterExpansionZoom(f.properties.cluster_id);if(map===m)m.easeTo({center:f.geometry.coordinates,zoom:Math.min(14,Math.max(z,m.getZoom()+1)),duration:reduced()?0:350});}catch(error){if(map===m)$('atlas-map-note').textContent='Could not expand this cluster. Zoom in or search by city.';}
  }else if(f.properties?.id!=null)choose(f.properties.id);
 });
 for(const layer of ['kq-points','kq-clusters']){map.on('mouseenter',layer,()=>{if(map)map.getCanvas().style.cursor='pointer';});map.on('mouseleave',layer,()=>{if(map)map.getCanvas().style.cursor='';});}
}
async function initMap(n){try{await libraryLoad();if(!opened||n!==generation)return;maplibregl.setWorkerCount?.(2);const canvas=$('atlas-map');let overviewZoom=reduced()?1.2:atlasOverviewZoom(canvas.clientWidth,canvas.clientHeight),overviewActive=true;map=new maplibregl.Map({container:'atlas-map',style:cfg.mapStyle||'https://tiles.openfreemap.org/styles/liberty',center:[-20,20],zoom:overviewZoom,maxZoom:14,maxPitch:0,pitchWithRotate:false,dragRotate:false,renderWorldCopies:false,fadeDuration:0,maxTileCacheSize:24,attributionControl:{compact:true},canvasContextAttributes:{antialias:false}});map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');map.touchZoomRotate?.enable();map.touchZoomRotate?.disableRotation();for(const event of ['dragstart','zoomstart','rotatestart'])map.on(event,e=>{if(e.originalEvent)overviewActive=false;});if(typeof ResizeObserver==='function'){resizeObserver=new ResizeObserver(()=>{if(!map||!opened)return;const atOverview=overviewActive&&!selected&&map.getProjection()?.type==='globe'&&Math.abs(map.getZoom()-overviewZoom)<.15;map.resize();if(atOverview){overviewZoom=atlasOverviewZoom(canvas.clientWidth,canvas.clientHeight,map.getCenter().lat);map.jumpTo({zoom:overviewZoom});}});resizeObserver.observe(canvas);}map.on('style.load',()=>{if(!opened||n!==generation||!map)return;try{map.setProjection({type:reduced()?'mercator':'globe'});}catch{}window.KQTheme?.applyMap(map);addStations();drawBenchmarkRadius(true);});map.on('load',()=>{map?.resize();if(map&&overviewActive&&!selected&&map.getProjection()?.type==='globe'){overviewZoom=atlasOverviewZoom(canvas.clientWidth,canvas.clientHeight,map.getCenter().lat);map.jumpTo({zoom:overviewZoom});}addStations();drawBenchmarkRadius(true);});map.on('idle',addStations);map.getCanvas().addEventListener('webglcontextlost',()=>{$('atlas-map-note').textContent='Graphics context lost. Station search and local upload remain available.';});updateStationMode();}catch(e){if(opened&&n===generation)$('atlas-map-note').textContent='Map unavailable. Use station search or local EPW upload.';}}
function choose(id){stopArchive();clearSelection();worker?.postMessage({type:'station',id,seq:selectionSeq});}
function results(items){const el=$('atlas-results');el.replaceChildren();for(const s of items){const b=document.createElement('button');b.type='button';b.className='atlas-result';b.style.borderLeft='4px solid '+(regions.find(r=>r.id===s.region)?.color||'#64748b');b.textContent=s.name+' · '+(s.station||s.country||'Station')+(Number.isFinite(s.distance)?' · '+s.distance.toFixed(1)+' km':'');b.onclick=()=>{choose(s.id);map?.easeTo({center:[s.lon,s.lat],zoom:Math.max(map.getZoom(),5),duration:reduced()?0:300});};el.append(b);}if(!items.length&&$('atlas-query').value.trim())el.textContent='No matching station in the loaded catalogue.';}
function search(){const q=$('atlas-query').value.trim(),seq=++searchSeq;clearTimeout(debounce);if(!ready){if(q)$('atlas-results').textContent='Station index not ready. Search will run when metadata is available.';return;}debounce=setTimeout(()=>{const match=q.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);if(match){const lat=+match[1],lon=+match[2];if(Math.abs(lat)<=90&&Math.abs(lon)<=180){worker?.postMessage({type:'nearest',seq,lat,lon});map?.jumpTo({center:[lon,lat],zoom:5});return;}}worker?.postMessage({type:'search',query:q,seq});},140);}
function open(){if(opened)return;opened=true;const n=++generation;status('Loading worldwide TMYx station locations…');legend();$('atlas-address').disabled=!geo;$('atlas-address').title=geo?'Search address via configured provider':'Address service not configured; use city, WMO or coordinates';void initMap(n);startWorker(n);void checkRelay(n);}
async function checkRelay(n){
 relayPending=!!configuredRelay;relay=null;relayMessage='Checking authenticated weather access…';
 if(!configuredRelay){relayMessage='Weather service is not configured.';return;}
 relayAbort?.abort();const ctl=new AbortController();relayAbort=ctl;const timer=setTimeout(()=>ctl.abort(),25000);
 if(selected)updateSelectedAccess();
 const current=()=>opened&&n===generation&&relayAbort===ctl&&!ctl.signal.aborted;
 try{
  const user=window.firebaseAuth?.currentUser;
  if(!user){relayMessage='Sign in again, then retry weather access.';return;}
  // A valid signed Firebase ID token is sufficient for the registered relay.
  if(!current()||window.firebaseAuth?.currentUser?.uid!==user.uid)return;
  const token=await user.getIdToken();
  if(!current()||window.firebaseAuth?.currentUser?.uid!==user.uid)return;
  const response=await fetch(new URL('/status',configuredRelay),{headers:{Authorization:'Bearer '+token},signal:ctl.signal,credentials:'omit',cache:'no-store'});
  if(!current()||window.firebaseAuth?.currentUser?.uid!==user.uid)return;
  if(response.status===204){relay=configuredRelay;relayMessage='Automatic retrieval available.';}
  else if([401,403,503].includes(response.status)){
   const reason=await response.text();if(!current()||window.firebaseAuth?.currentUser?.uid!==user.uid)return;
   const messages={'registered-account-required':'Sign in with a registered KlimaKoIQ account to retrieve weather.','pilot-account-mismatch':'Signed Firebase account is not on the pilot allowlist. Your current UID: '+user.uid,'token-claims-invalid':'Firebase token claims were rejected (project, issuer or time).','token-key-unknown':'Firebase signing key not recognized.','token-signature-invalid':'Firebase token signature was rejected.','token-invalid':'Firebase token missing or invalid.','identity-keys-unavailable':'Google identity signing keys unavailable (HTTP 503).'};
   relayMessage=messages[reason]||(response.status===503?'Weather relay configuration unavailable (HTTP 503).':'Weather access denied (HTTP '+response.status+'). Current account UID: '+user.uid);
  }
  else if(response.status===429)relayMessage='Weather access rate limited (HTTP 429). Retry after a minute.';
  else relayMessage='Weather relay returned HTTP '+response.status+'. Retry weather access.';
 }catch(e){if(opened&&n===generation&&relayAbort===ctl)relayMessage=ctl.signal.aborted?'Weather access check timed out. Retry.':'Weather access check failed. Check connection, sign in again and retry.';}
 finally{clearTimeout(timer);if(opened&&n===generation&&relayAbort===ctl){relayPending=false;if(selected){updateSelectedAccess();}else if(ready)status(relayMessage);}}
}
const verifyButton=document.createElement('button');verifyButton.type='button';verifyButton.className=$('atlas-load').className;verifyButton.textContent='Send verification email';verifyButton.hidden=true;$('atlas-load').insertAdjacentElement('afterend',verifyButton);
verifyButton.onclick=async()=>{const user=window.firebaseAuth?.currentUser;if(!user||user.emailVerified)return;verifyButton.disabled=true;try{await user.sendEmailVerification();status('Verification email sent. Open its link, then select Retry weather access.');}catch(e){const code=typeof e?.code==='string'&&/^auth\/[a-z-]+$/.test(e.code)?' ('+e.code+')':'';status('Unable to send verification email'+code+'. Check your inbox or retry later.');}finally{verifyButton.disabled=false;}};
function updateSelectedAccess(){verifyButton.hidden=relayPending||!!relay||window.firebaseAuth?.currentUser?.emailVerified!==false;const btn=$('atlas-load');btn.disabled=relayPending||!configuredRelay;btn.textContent=relay?'Analyze this weather':relayPending?'Checking weather access…':'Retry weather access';btn.title=relay?'Retrieve selected archive':relayMessage;$('atlas-manual').hidden=!!relay||relayPending;if(!relay)status(relayMessage+' Optional local import remains available.');else if(activeRequest===null)status('Weather selected. Choose the reference period and click Analyze this weather.');}
async function startWorker(n,files=null){try{worker?.terminate();const w=new Worker('atlas-worker.js?v=bounded-retrieval-20261205');worker=w;worker.onerror=()=>{if(n!==generation)return;stopArchive();if(selected)$('atlas-manual').hidden=false;status('Weather worker unavailable. Retry or use local upload.');};worker.onmessage=({data:m})=>{if(!opened||n!==generation||worker!==w)return;
 if(m.type==='progress')status('Loading weather catalogue · '+m.done+'/'+m.total+' regions'+(m.failed?' · '+m.failed+' unavailable':''));
 if(m.type==='ready'){ready=true;features=m.features;addStations();legend(m.counts);status(m.count.toLocaleString()+' station locations'+(m.local?' · supplied metadata':m.partial?' · initial region ready; more regions loading':m.failed?' · partial coverage: '+m.failed+' catalogue(s) unavailable':' · catalogue ready')+(m.generatedAt?' · index '+m.generatedAt.slice(0,10):'')+(relayPending?' · checking weather access':!relay?' · '+relayMessage:''));search();}
 if(m.type==='results'&&m.seq===searchSeq)results(m.items);
 if(m.type==='station'&&m.seq===selectionSeq){selected=m.station;drawBenchmarkRadius();updateSelectedAccess();$('atlas-import').textContent='Optional: import local ZIP / EPW';$('atlas-selection').hidden=false;if(map&&Number.isFinite(selected.lon)&&Number.isFinite(selected.lat)){selectedMarker?.remove();const el=document.createElement('div');el.className='atlas-selected-pin';el.setAttribute('aria-label','Selected weather station');selectedMarker=new maplibregl.Marker({element:el,anchor:'center'}).setLngLat([selected.lon,selected.lat]).addTo(map);}if(touch())$('atlas-selection').scrollIntoView({block:'nearest',behavior:'auto'});$('atlas-station-name').textContent=selected.name+' · '+(selected.station||selected.country);const v=$('atlas-variants');v.replaceChildren();for(const x of KQAtlasCore.orderVariants(selected.variants)){const o=document.createElement('option');o.value=x.path;o.textContent=x.period+' · '+x.file;v.append(o);}$('atlas-source').href='https://climate.onebuilding.org'+v.value;updateSelectedAccess();}
 if(m.type==='archiveProgress'&&activeRequest!==null&&m.request===activeRequest)status(m.message);
 if(m.type==='weather'&&activeRequest!==null&&m.request===activeRequest){const req=activeRequest;clearTimeout(archiveDeadline);archiveDeadline=0;activeRequest=null;$('atlas-cancel').hidden=true;$('atlas-load').disabled=false;status('Weather retrieved. Validating and analyzing…');window.kqAcceptAtlasWeather?.(typeof m.content==='string'?new File([m.content],m.filename,{type:'application/octet-stream'}):m.file,m.filename,req,{source:'https://climate.onebuilding.org'+m.source,companions:m.companions||[],localImport:!!m.local,selectedStation:{path:m.source,station:selected.station||'',lat:selected.lat,lon:selected.lon},retrievalMode:m.mode||'local',transferred:m.transferred,archiveBytes:m.archiveBytes});}
 if(m.type==='error'){if(m.operation==='snapshot'){ready=false;status('Worldwide station index unavailable. Import the official regional KML maps below to search stations; local EPW upload remains available.');return;}if(['archive','localArchive'].includes(m.operation)&&m.request!==activeRequest)return;stopArchive();if(['archive','localArchive'].includes(m.operation))$('atlas-manual').hidden=false;if(m.status===429){const seconds=Number.isFinite(m.retryAfter)?Math.max(60,m.retryAfter):60;cooldownUntil=Math.max(cooldownUntil,Date.now()+seconds*1000);status(m.message+' — rate limit reached. Retry after '+seconds+' seconds.');}else status(m.message+' — automatic retrieval could not complete. Retry this station when the service is available.');}
 };if(files)worker.postMessage({type:'localCatalog',files});else worker.postMessage({type:'snapshot'});}catch(e){status('Cannot initialize catalogue worker: '+e.message);}}
$('atlas-query').addEventListener('input',search);$('atlas-variants').onchange=()=>{stopArchive();$('atlas-selected-file').value='';$('atlas-source').href='https://climate.onebuilding.org'+$('atlas-variants').value;updateSelectedAccess();};
async function loadSelected(){if(!selected||!worker||!relay||activeRequest!==null)return;if(Date.now()<cooldownUntil){status('Weather retrieval rate limited. Retry in '+Math.ceil((cooldownUntil-Date.now())/1000)+' seconds.');return;}stopArchive();const req=window.kqBeginAtlasLoad?.();if(req==null)return;activeRequest=req;$('atlas-load').disabled=true;$('atlas-cancel').hidden=false;archiveDeadline=setTimeout(()=>{if(activeRequest!==req)return;stopArchive();$('atlas-manual').hidden=false;status('Weather provider retrieval timed out. Retry this station or import its original EPW/ZIP.');},120000);status('Retrieving selected station archive…');try{const token=await window.firebaseAuth.currentUser.getIdToken();if(activeRequest!==req||!opened)return;worker?.postMessage({type:'archive',relay,id:selected.id,path:$('atlas-variants').value,request:req,token});}catch(e){if(activeRequest===req){stopArchive();$('atlas-manual').hidden=false;status('Sign in again before retrieving weather.');}}}
$('atlas-load').onclick=()=>{if(relay)void loadSelected();else if(!relayPending)void checkRelay(generation).then(()=>{if(relay&&selected&&opened)void loadSelected();});};
$('atlas-import').onclick=()=>{if(selected&&!activeRequest)$('atlas-selected-file').click();};
$('atlas-selected-file').onchange=()=>{const file=$('atlas-selected-file').files?.[0];$('atlas-selected-file').value='';if(!file||!selected||!worker)return;stopArchive();const req=window.kqBeginAtlasLoad?.(true);if(req==null)return;activeRequest=req;$('atlas-load').disabled=true;$('atlas-import').disabled=true;$('atlas-cancel').hidden=false;status('Checking station and dataset, then analyzing selected weather…');worker.postMessage({type:'localArchive',id:selected.id,path:$('atlas-variants').value,request:req,file});};
$('atlas-cancel').onclick=()=>{stopArchive();status('Weather retrieval cancelled.');};
if($('atlas-station-mode'))$('atlas-station-mode').onclick=()=>void toggleStationMode();
$('atlas-mode').onclick=()=>{if(!map)return;try{const flat=map.getProjection()?.type!=='mercator';map.setProjection({type:flat?'mercator':'globe'});$('atlas-mode').textContent=flat?'Globe view':'Flat map';}catch{$('atlas-map-note').textContent='Globe not supported on this device.';}};
$('atlas-address').onclick=async()=>{if(!geo||!ready)return;const q=$('atlas-query').value.trim();if(!q)return;geocode?.abort();geocode=new AbortController();const ctl=geocode,n=generation;try{status('Locating address via configured geocoder…');const u=new URL(geo);u.searchParams.set('q',q);const r=await fetch(u,{signal:ctl.signal,cache:'no-store',credentials:'omit'});if(!r.ok)throw Error('Address lookup HTTP '+r.status);const p=await r.json(),lat=Number(p.lat),lon=Number(p.lon);if(!opened||n!==generation||ctl.signal.aborted)return;if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('No valid address match');worker?.postMessage({type:'nearest',seq:++searchSeq,lat,lon});map?.easeTo({center:[lon,lat],zoom:7,duration:reduced()?0:300});status('Nearest stations to matched address · verify elevation, terrain and coastal exposure.');}catch(e){if(e.name!=='AbortError')status(e.message);}};
$('atlas-local-catalog').onchange=()=>{const files=Array.from($('atlas-local-catalog').files||[]);$('atlas-local-catalog').value='';if(!files.length)return;if(files.length>10){status('Select up to ten permitted regional TMYx KML catalogues.');return;}stopArchive();ready=false;clearSelection();$('atlas-results').replaceChildren();features=null;map?.getSource('kq-stations')?.setData({type:'FeatureCollection',features:[]});status('Reading supplied station metadata…');startWorker(generation,files);};
$('atlas-retry').onclick=()=>{close();open();};$('atlas-sample').onclick=()=>window.kqAtlasSample?.();
window.addEventListener('kq-theme-change',()=>{if(map)window.KQTheme?.applyMap(map);});window.KQAtlas={open,close,stopArchive,ensureMapLibrary:libraryLoad,drawBenchmarkRadius};window.addEventListener('pagehide',close);
if(panel.classList.contains('active')&&window.firebaseAuth?.currentUser)open();
})();


