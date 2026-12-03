/* Public landing globe: existing published station catalogue, no weather archives or auth. */
(function(){
'use strict';
const globe=document.getElementById('hero-globe'),button=document.getElementById('hero-spin'),count=document.getElementById('hero-station-count'),detail=document.getElementById('hero-station-detail'),legend=document.getElementById('hero-region-legend');
if(!globe||!button||!count||!detail||!legend)return;
const regions=[{id:1,name:'Africa',color:'#ffd46a'},{id:2,name:'Asia',color:'#ff82a0'},{id:3,name:'South America',color:'#47e7a1'},{id:4,name:'North & Central America / Caribbean',color:'#63aaff'},{id:5,name:'Southwest Pacific',color:'#c9a1ff'},{id:6,name:'Europe',color:'#ffad65'},{id:7,name:'Antarctica',color:'#a4e9fa'},{id:0,name:'Shared / unclassified',color:'#e2e8f0'}];
const dynamic=()=>window.KQHomeMotion?.mode==='dynamic';let popup=null,selectedPoint=null,map=null,worker=null,features=null,active=false,visible=true,manualPause=!dynamic(),interacting=false,lastInput=performance.now(),lastFrame=0,raf=0,closed=false,seq=0,observer;
const homeLat=0,axialTilt=23.44,rotationPeriod=90000,delay=6000;
const radians=Math.PI/180;
// Open on a daylight view with twilight near the limb. The simulation
// advances from this time, independent of the visitor's time zone.
const openingDate=new Date();
openingDate.setUTCHours(10,0,0,0);
let simulatedUtc=openingDate.getTime(),sunlight,sunlightContext,sunlightImage,sunlightDiameter=0,lastSunlightFrame=-Infinity;
let nightMap,nightContainer,nightReady=false,nightUnavailable=false,stationData;
let flat=false,climateRequested=false,climateReady=false,climateMode='coordinates';
window.addEventListener('kq-home-climate-request',()=>{climateRequested=true;if(climateReady)worker?.postMessage({type:'enrich'});});
// MapLibre v5 globe radius is worldSize/(2π cos latitude). Perspective reduces its apparent limb radius.
function globeRadius(zoom,lat,height){const r=512*Math.pow(2,zoom)/(2*Math.PI*Math.cos(lat*Math.PI/180)),d=1.5*height;return r/Math.sqrt(1+2*r/d);}
function fitZoom(width,height,lat=homeLat){const target=(climateMode==='coordinates'?.465:.32)*Math.min(width,height),d=1.5*height,t=target*target/d,r=t+Math.hypot(target,t);return Math.max(0,Math.min(4.2,Math.log2(r*2*Math.PI*Math.cos(lat*Math.PI/180)/512)));}
window.KQGlobeRadius=()=>map?globeRadius(map.getZoom(),map.getCenter().lat,globe.clientHeight):0;
window.addEventListener('kq-home-climate-mode',e=>{climateMode=e.detail;if(map&&!flat){const c=map.getCenter();homeZoom=fitZoom(globe.clientWidth,globe.clientHeight);map.jumpTo({zoom:fitZoom(globe.clientWidth,globe.clientHeight,c.lat)});updateShade();}applyGeography();if(nightReady)applyGeography(nightMap,true);});
let homeZoom=fitZoom(globe.clientWidth||600,globe.clientHeight||600),resizeObserver;
function drawSunlight(now){
 if(!nightReady||!sunlightDiameter||now-lastSunlightFrame<50)return;
 lastSunlightFrame=now;
 const center=map.getCenter(),latitude=center.lat*radians;
 const north=map.project([center.lng,Math.min(89.99,center.lat+.01)]);
 const middle=map.project(center);
 const angle=Math.atan2(north.x-middle.x,middle.y-north.y);
 const utc=new Date(simulatedUtc),year=utc.getUTCFullYear();
 const day=(simulatedUtc-Date.UTC(year,0,1))/86400000;
 const gamma=2*Math.PI*(day-.5)/((Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/86400000);
 const declination=.006918-.399912*Math.cos(gamma)+.070257*Math.sin(gamma)
  -.006758*Math.cos(2*gamma)+.000907*Math.sin(2*gamma)-.002697*Math.cos(3*gamma)+.00148*Math.sin(3*gamma);
 const equationOfTime=229.18*(.000075+.001868*Math.cos(gamma)-.032077*Math.sin(gamma)
  -.014615*Math.cos(2*gamma)-.040849*Math.sin(2*gamma));
 const hourAngle=(180-360*(day%1)-equationOfTime/4-center.lng)*radians;
 const east=Math.cos(declination)*Math.sin(hourAngle);
 const northward=Math.cos(latitude)*Math.sin(declination)-Math.sin(latitude)*Math.cos(declination)*Math.cos(hourAngle);
 const forward=Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(hourAngle);
 const sunX=east*Math.cos(angle)+northward*Math.sin(angle);
 const sunY=northward*Math.cos(angle)-east*Math.sin(angle);
 const radius=globeRadius(map.getZoom(),center.lat,globe.clientHeight);
 const distance=1.5*globe.clientHeight;
 const ratio=radius/Math.hypot(radius,distance);
 const size=sunlight.width,pixels=sunlightImage.data;
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const dx=(2*x+1)/size-1,dy=1-(2*y+1)/size;
  const radial=dx*dx+dy*dy,offset=4*(y*size+x);
  if(radial>=1){pixels[offset+3]=0;continue;}
  // Intersect the camera ray with the near side of the sphere.
  const depth=(ratio*radial+Math.sqrt(1-radial)*(1-ratio*ratio))/(1-ratio*ratio+ratio*ratio*radial);
  const xyScale=(1-ratio*depth)/Math.sqrt(1-ratio*ratio);
  const light=xyScale*(dx*sunX+dy*sunY)+depth*forward;
  const twilight=Math.max(0,Math.min(1,(.025-light)/.16));
  pixels[offset+3]=Math.round(255*twilight*twilight*(3-2*twilight)*Math.min(1,(1-radial)*size));
 }
 sunlightContext.putImageData(sunlightImage,0,0);
 const mask='url("'+sunlight.toDataURL()+'")';
 nightContainer.style.maskImage=nightContainer.style.webkitMaskImage=mask;
 nightContainer.style.maskSize=nightContainer.style.webkitMaskSize=sunlightDiameter+'px '+sunlightDiameter+'px';
 nightContainer.style.visibility='visible';
}
function installSunlight(){
 sunlight=document.createElement('canvas');
 sunlight.width=sunlight.height=128;
 sunlightContext=sunlight.getContext('2d');
 if(sunlightContext)sunlightImage=sunlightContext.createImageData(128,128);
}
function isSplitTheme(){
 return window.KQTheme?.getMode?.()==='auto'&&!flat;
}
function removeNightMap(){
 nightMap?.remove();
 nightContainer?.remove();
 nightMap=nightContainer=null;
 nightReady=false;
}
function updateNightStations(){
 if(!nightReady||!stationData)return;
 const existing=nightMap.getSource('hero-stations');
 if(existing){existing.setData(stationData);return;}
 nightMap.addSource('hero-stations',{type:'geojson',data:stationData,maxzoom:12});
 nightMap.addLayer({id:'hero-points',type:'circle',source:'hero-stations',paint:{
  'circle-color':colors,'circle-radius':1.6,'circle-stroke-color':'#d4ecff','circle-stroke-width':.3
 }});
 applyGeography(nightMap,true);
}
function ensureNightMap(){
 if(nightMap||nightUnavailable||!sunlightContext||!isSplitTheme()||!sunlightDiameter)return;
 nightContainer=document.createElement('div');
 nightContainer.setAttribute('aria-hidden','true');
 Object.assign(nightContainer.style,{
  position:'absolute',inset:'0',pointerEvents:'none',visibility:'hidden',maskRepeat:'no-repeat',
  maskPosition:'center',webkitMaskRepeat:'no-repeat',webkitMaskPosition:'center'
 });
 map.getCanvasContainer().append(nightContainer);
 try{
  const mirror=new maplibregl.Map({
   container:nightContainer,style:'https://tiles.openfreemap.org/styles/liberty',
   center:map.getCenter(),zoom:map.getZoom(),bearing:map.getBearing(),
   interactive:false,attributionControl:false,renderWorldCopies:false,fadeDuration:0,
   maxTileCacheSize:24,trackResize:false,canvasContextAttributes:{alpha:true,antialias:true}
  });
  nightMap=mirror;
  mirror.getCanvas().tabIndex=-1;
  mirror.getCanvas().addEventListener('webglcontextlost',()=>{nightUnavailable=true;removeNightMap();},{once:true});
  mirror.on('style.load',()=>{
   mirror.setProjection({type:'globe'});
   window.KQTheme?.applyMap(mirror,true);
   applyGeography(mirror,true);
  });
  mirror.once('load',()=>{
   if(nightMap!==mirror||closed)return;
   nightReady=true;
   updateNightStations();
   lastSunlightFrame=-Infinity;
   updateShade();
  });
 }catch{nightUnavailable=true;removeNightMap();}
}
function applyGlobeTheme(){
 if(!map)return;
 const night=!isSplitTheme()&&window.KQTheme?.isNight();
 window.KQTheme?.applyMap(map,night);
 applyGeography(map,night);
 if(flat)removeNightMap();
 lastSunlightFrame=-Infinity;
 updateShade();
}
function updateShade(){if(!map)return;const w=globe.clientWidth,h=globe.clientHeight,z=map.getZoom(),r=globeRadius(z,map.getCenter().lat,h);const fits=Number.isFinite(r)&&r>0&&r<Math.min(w,h)*.51&&z<4.3;globe.style.setProperty('--earth-diameter',Math.max(0,2*r)+'px');globe.classList.toggle('earth-depth-active',fits);
 sunlightDiameter=fits&&isSplitTheme()?2*r:0;
 ensureNightMap();
 if(!nightMap)return;
 if(!sunlightDiameter){nightContainer.style.visibility='hidden';return;}
 const center=map.getCenter(),nightCenter=nightMap.getCenter(),bearing=map.getBearing();
 if(nightCenter.lng!==center.lng||nightCenter.lat!==center.lat||nightMap.getZoom()!==z||nightMap.getBearing()!==bearing){
  nightMap.jumpTo({center,zoom:z,bearing});
 }
 drawSunlight(performance.now());
}
function resizeEarth(){if(!map)return;const old=homeZoom;homeZoom=fitZoom(globe.clientWidth||600,globe.clientHeight||600);map.resize();nightMap?.resize();if(!interacting&&Math.abs(map.getZoom()-old)<.15)map.jumpTo({zoom:homeZoom});updateShade();}
// Climate layers are deliberately subordinate to the basemap's geography.
function applyGeography(target=map,night=!isSplitTheme()&&window.KQTheme?.isNight()){
 if(!target||!target.getStyle()?.layers)return;
 for(const l of target.getStyle().layers){
  try{
   if(l.type==='fill'&&/water/i.test(l.id))target.setPaintProperty(l.id,'fill-color',night?'#102c48':'#83b9d1');
   if(l.type==='background')target.setPaintProperty(l.id,'background-color',night?'#63766b':'#d9dfbe');
   if(l.type==='line'&&l['source-layer']==='boundary'&&/boundary_2(?:_|$)/.test(l.id)){target.setPaintProperty(l.id,'line-color',night?'#e3e2bf':'#46565b');target.setPaintProperty(l.id,'line-opacity',.95);target.setPaintProperty(l.id,'line-width',['interpolate',['linear'],['zoom'],0,.7,4,1.1,8,1.8]);}
   if(l.type==='symbol'&&/label_country|label_continent/.test(l.id)){target.setPaintProperty(l.id,'text-color',night?'#fff6dc':'#142b36');target.setPaintProperty(l.id,'text-halo-color',night?'#192f38':'#f5f4df');target.setPaintProperty(l.id,'text-halo-width',1.4);}
  }catch{}
 }
 if(target.getLayer('hero-points')){target.setPaintProperty('hero-points','circle-opacity',climateMode==='coordinates'?.95:.22);target.setPaintProperty('hero-points','circle-radius',climateMode==='coordinates'?['interpolate',['linear'],['zoom'],0,1.6,5,3,12,5]:['interpolate',['linear'],['zoom'],0,.65,5,1.2,12,3]);}
}
const colors=['match',['get','region'],...regions.flatMap(r=>[r.id,r.color]),'#e2e8f0'];
function updateButton(){const label=manualPause?'Play globe rotation':'Pause globe rotation';button.disabled=!active||!dynamic();button.textContent=manualPause?'▶':'Ⅱ';button.title=label;button.setAttribute('aria-label',label);button.setAttribute('aria-pressed',String(manualPause));}
function touch(){lastInput=performance.now();}
function pause(){interacting=true;touch();}
function resume(){interacting=false;touch();}
function tick(now){raf=0;if(closed||!active||!visible||document.hidden||!dynamic()||manualPause||flat)return;const dt=lastFrame?Math.min(100,now-lastFrame):0;lastFrame=now;
 if(!flat&&!manualPause&&!interacting&&now-lastInput>=delay&&!map.isMoving()){
  if(popup){popup.remove();popup=null;}const c=map.getCenter(),z=map.getZoom(),step=Math.min(1,dt/1200);
  simulatedUtc+=dt*86400000/rotationPeriod;
  map.jumpTo({center:[((c.lng-dt*360/rotationPeriod+180)%360+360)%360-180,c.lat+(homeLat-c.lat)*step],zoom:z+(homeZoom+Math.log2(Math.cos((c.lat+(homeLat-c.lat)*step)*Math.PI/180)/Math.cos(homeLat*Math.PI/180))-z)*step,bearing:axialTilt,pitch:0});
 }
 raf=requestAnimationFrame(tick);
}
function schedule(){if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0;if(active&&visible&&!document.hidden&&!closed&&dynamic()&&!manualPause&&!flat)raf=requestAnimationFrame(tick);}
function showLegend(counts){legend.replaceChildren();for(const r of regions){if(!counts[r.id])continue;const el=document.createElement('span'),dot=document.createElement('i');dot.style.background=r.color;el.append(dot,document.createTextNode(r.name));legend.append(el);}}
function install(){if(!map||!features||!map.isStyleLoaded())return;stationData=features;updateNightStations();const existing=map.getSource('hero-stations');if(existing){existing.setData(features);features=null;return;}
 map.addSource('hero-stations',{type:'geojson',data:features,maxzoom:12,attribution:'Weather stations: Climate.OneBuilding.org'});features=null;
 // Coordinate mode retains the original regional dots, without animated or glowing beams.
 map.addLayer({id:'hero-points',type:'circle',source:'hero-stations',paint:{'circle-color':colors,'circle-radius':['interpolate',['linear'],['zoom'],0,1.6,5,3,12,5],'circle-opacity':.95,'circle-stroke-color':'#ffffff','circle-stroke-width':.18}});
 applyGeography();
 map.on('click',e=>{const pt=e.point;const f=map.getLayer('hero-points')?map.queryRenderedFeatures([[pt.x-7,pt.y-7],[pt.x+7,pt.y+7]],{layers:['hero-points']})[0]:null;if(!f)return;touch();manualPause=true;updateButton();schedule();selectedPoint=f.geometry.coordinates;worker?.postMessage({type:'station',id:f.properties.id,seq:++seq});});
 map.on('mouseenter','hero-points',()=>map.getCanvas().style.cursor='pointer');
 map.on('mouseleave','hero-points',()=>map.getCanvas().style.cursor='');
}
function script(){return new Promise((resolve,reject)=>{if(window.maplibregl)return resolve();const link=document.createElement('link');link.rel='stylesheet';link.href='https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.css';document.head.append(link);const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.js';const timer=setTimeout(()=>{s.remove();reject(Error('Map library timed out'));},15000);s.onload=()=>{clearTimeout(timer);resolve();};s.onerror=()=>{clearTimeout(timer);reject(Error('Map library unavailable'));};document.head.append(s);});}
function fallback(){count.textContent='Interactive globe unavailable';detail.textContent='Open the workspace to search the published station catalogue.';button.disabled=true;if(raf)cancelAnimationFrame(raf);active=false;removeNightMap();sunlight=null;resizeObserver?.disconnect();globe.classList.remove('earth-depth-active');worker?.terminate();worker=null;window.KQClimateGlobe?.destroy();map?.remove();map=null;globe.replaceChildren();const el=document.createElement('div');el.className='hero-globe-placeholder';el.textContent='◎';el.setAttribute('aria-hidden','true');globe.append(el);}
async function start(){try{await script();if(closed)return;globe.replaceChildren();maplibregl.setWorkerCount?.(2);map=new maplibregl.Map({container:globe,style:'https://tiles.openfreemap.org/styles/liberty',center:[-20,homeLat],bearing:axialTilt,zoom:homeZoom,minZoom:0,maxZoom:13,maxPitch:0,pitchWithRotate:false,dragRotate:false,renderWorldCopies:false,fadeDuration:0,maxTileCacheSize:24,attributionControl:{compact:true},canvasContextAttributes:{alpha:true,antialias:true}});
 installSunlight();map.addControl(new maplibregl.NavigationControl({showCompass:false}),'top-right');map.scrollZoom.disable();map.setMaxPitch(0);window.KQClimateGlobe?.attach(map,globe);map.on('style.load',()=>{map.setProjection({type:flat?'mercator':'globe'});applyGlobeTheme();install();});map.on('load',()=>{install();resizeEarth();active=true;lastInput=performance.now()-delay;updateButton();schedule();});map.on('idle',()=>{install();ensureNightMap();});map.on('move',updateShade);map.on('resize',updateShade);if('ResizeObserver'in window){resizeObserver=new ResizeObserver(resizeEarth);resizeObserver.observe(globe);}
 for(const e of ['dragstart','zoomstart','rotatestart','pitchstart'])map.on(e,x=>{if(x.originalEvent)pause();});
 for(const e of ['dragend','zoomend','rotateend','pitchend'])map.on(e,x=>{if(x.originalEvent)resume();});
 // Pointer and keyboard events also handle controls, touch and interrupted gestures.
 globe.addEventListener('pointerdown',pause);window.addEventListener('pointerup',resume);window.addEventListener('pointercancel',resume);globe.addEventListener('keydown',touch);globe.addEventListener('wheel',touch,{passive:true});
 map.getCanvas().addEventListener('webglcontextlost',()=>fallback(),{once:true});
 worker=new Worker('globe-display-worker.js?v=coverage75-20261203');worker.onmessage=({data:m})=>{if(closed)return;if(m.type==='ready'){features=m.features;window.KQClimateGlobe?.setFeatures(m.features.features);window.KQClimateGlobe?.setCoverage(m.coverage,m.count,m.ranges);install();count.textContent=m.count.toLocaleString()+' published weather station locations';showLegend(m.counts);if(!climateReady){climateReady=true;if(climateRequested)worker.postMessage({type:'enrich'});}}else if(m.type==='metadata-error'){window.KQClimateGlobe?.setError(m.message);}else if(m.type==='station'&&m.seq===seq){detail.textContent=m.station.name+' · '+(m.station.station||m.station.country)+' · '+m.station.variants.length+' catalogue dataset(s)'+(window.KQClimateGlobe?.describe(m.station.climate)||'');globe.dispatchEvent(new CustomEvent('kq-station-selected',{detail:{id:m.station.rowId}}));if(selectedPoint&&map){popup?.remove();popup=new maplibregl.Popup({closeButton:true,closeOnClick:false,maxWidth:'240px',className:'hero-station-popup'}).setLngLat(selectedPoint).setText(detail.textContent).addTo(map);}}else if(m.type==='error'){count.textContent='Station catalogue unavailable';detail.textContent='Open the workspace to try again.';}};
 worker.onerror=()=>{count.textContent='Station catalogue unavailable';};worker.postMessage({type:'snapshot'});
 }catch(e){fallback();}}
globe.addEventListener('kq-map-mode',()=>{if(!map)return;flat=!flat;manualPause=true;map.setProjection({type:flat?'mercator':'globe'});map.jumpTo({bearing:flat?0:axialTilt});map.resize();applyGlobeTheme();updateButton();schedule();});button.addEventListener('click',()=>{if(!dynamic())return;manualPause=!manualPause;lastInput=performance.now()-delay;updateButton();schedule();});
window.addEventListener('kq-motion-change',()=>{manualPause=!dynamic();lastInput=performance.now()-delay;if(!dynamic())map?.stop();updateButton();schedule();});
document.addEventListener('visibilitychange',schedule);window.addEventListener('kq-theme-change',applyGlobeTheme);
window.addEventListener('pagehide',()=>{closed=true;active=false;schedule();observer?.disconnect();resizeObserver?.disconnect();worker?.terminate();removeNightMap();map?.remove();},{once:true});
if('IntersectionObserver'in window){observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;window.KQClimateGlobe?.setVisible(visible);schedule();},{threshold:.05});observer.observe(globe);}
void start();
})();

