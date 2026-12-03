/* Public presentation only. Values must come from the verified catalogue, never synthetic climate estimates. */
(function(root){
'use strict';
const modes={
 obsCold:{label:'Cold temperature (1st percentile)',unit:'°C',colors:['#d2aaff','#4c8cff','#31d9f1','#65e497','#ffcf49']},
 obsHot:{label:'Hot temperature (99th percentile)',unit:'°C',colors:['#42c8ef','#4cdbab','#ffe059','#ff913f','#ed487e']},
 obsTemperatureRange:{label:'Temperature percentile difference',unit:'°C',colors:['#25ccdd','#42dca0','#f8e14d','#ff9450','#b67af1']},
 thermalZone:{label:'Thermal climate zone',unit:'0–8 · degree-day screening, not official code classification',colors:['#d82638','#ff702e','#ffc43b','#d4e64a','#39d99b','#22cde1','#428dff','#9866ed','#e2d3ff']},
 obsWetBulb:{label:"Derived wet-bulb temperature",unit:"°C",colors:["#26bfff","#39e6ad","#ffe24d","#ff8b2a","#e94777"]},
 obsRH:{label:"Derived relative humidity",unit:"%",colors:["#ff9551","#ffd74d","#65e795","#27caff","#8c83ff"]},
 obsHumidityRatio:{label:"Derived humidity ratio",unit:"g/kg dry air",colors:["#a68bff","#448bff","#22dce2","#52ea78","#ffe04b"]},
 obsDewPoint:{label:"Dew point temperature",unit:"°C",colors:["#857aff","#36b3ff","#2ce5b1","#ffdc45","#ff673e"]},
 obsEnthalpy:{label:"Derived moist-air enthalpy",unit:"kJ/kg dry air",colors:["#2cbbff","#36e5a2","#ffdb42","#ff7b36","#f153bc"]},
 obsMoistDensity:{label:"Derived moist-air density",unit:"kg/m³",colors:["#ff7948","#ffe04b","#34df9b","#24cfff","#ab84ff"]},
 coordinates:{label:'Coordinates',unit:'Regional colors'},
 elevation:{label:'Elevation',unit:'m above sea level',min:-500,max:6000,colors:["#3289ff","#00d5a4","#ffe04b","#ff852d","#fff4e5"]},
 hdd:{label:'Heating degree-days',unit:'°C·days, base 18°C',min:0,max:10000,colors:["#ffd447","#2ddd9b","#25dfff","#4387ff","#c078ff"]},
 cdd:{label:'Cooling degree-days',unit:'°C·days, base 10°C',min:0,max:6000,colors:["#28d8f0","#ffe34f","#ff9a31","#ff4242","#f456d8"]},
 cz:{label:'Climate zone',unit:'Published thermal zone',min:0,max:8,colors:['#ee795f','#f3bf70','#84d9ae','#70b9ed','#b6a0f4']},
 heating:{label:'Heating design DB (99%)',unit:'°C',min:-50,max:25,reverse:true,colors:['#b0edff','#62baf7','#7d8ee8','#b9a3fc']},
 cooling:{label:'Cooling design DB (1%)',unit:'°C',min:0,max:55,colors:['#91d7ed','#e8de8d','#f5a960','#e96070']},
 standardPressure:{label:"Standard atmospheric pressure",unit:"kPa · standard atmosphere",min:30,max:110,colors:["#cb72ff","#438bff","#24e4e0","#78eb47","#ffcd32"]},
 standardDensity:{label:"Standard air density",unit:"kg/m³ · standard atmosphere",min:0.4,max:1.4,colors:["#ff7850","#ffd34d","#31df9b","#28c9ff","#af82ff"]},
 designRange:{label:"Design DB difference",unit:"°C · cooling minus heating",min:0,max:100,colors:['#71d7e5','#86aee9','#bca0ef','#f3bd79']},
 maxDaylight:{label:"Maximum geometric daylight",unit:"hours · geometric horizon",min:12,max:24,colors:["#8e91ff","#32baff","#21e8c2","#ffdf45","#ff8d2f"]},
 minDaylight:{label:"Minimum geometric daylight",unit:"hours · geometric horizon",min:0,max:12,colors:["#b08aff","#4289ff","#20dce0","#a3ed47","#ffdc40"]},
 designWetBulb:{label:"Cooling coincident wet bulb",unit:"°C · annual 1% DB design",min:0,max:40,colors:['#71d7e5','#86aee9','#bca0ef','#f3bd79']},
 designRH:{label:"Cooling design relative humidity",unit:"% · annual 1% DB design",min:0,max:100,colors:['#71d7e5','#86aee9','#bca0ef','#f3bd79']},
 designHumidityRatio:{label:"Cooling design humidity ratio",unit:"g/kg dry air · annual 1% DB design",min:0,max:40,colors:['#71d7e5','#86aee9','#bca0ef','#f3bd79']},
 designDewPoint:{label:"Cooling design dew point",unit:"°C · annual 1% DB design",min:-40,max:40,colors:['#71d7e5','#86aee9','#bca0ef','#f3bd79']},
 designEnthalpy:{label:"Cooling design enthalpy",unit:"kJ/kg dry air · annual 1% DB design",min:0,max:150,colors:['#71d7e5','#86aee9','#bca0ef','#f3bd79']},
 designMoistDensity:{label:"Cooling design moist-air density",unit:"kg/m³ · annual 1% DB design",min:0.4,max:1.4,colors:['#71d7e5','#86aee9','#bca0ef','#f3bd79']}
};
function normalize(mode,value,ranges){const m=modes[mode],r=ranges?.[mode];if(!m||!r||!Number.isFinite(value)||!Number.isFinite(r.min)||!Number.isFinite(r.max))return null;return r.max===r.min?.5:Math.max(0,Math.min(1,(value-r.min)/(r.max-r.min)));}
function validRecord(row){
 if(!row||typeof row!=='object'||typeof row.source!=='string'||!row.source.startsWith('https://')||typeof row.archive!=='string'||!row.archive.endsWith('.zip'))return null;
 const fields={};for(const k of ['elevation','hdd','cdd','heating','cooling']){
  const v=row[k];if(!Number.isFinite(v))continue;
  if(k==='elevation'&&v>=-500&&v<=9000||['hdd','cdd'].includes(k)&&v>=0&&v<=25000||['heating','cooling'].includes(k)&&v>=-100&&v<=80)fields[k]=v;
 }
 if(row.hddBaseC!==18)delete fields.hdd;
 if(row.cddBaseC!==10)delete fields.cdd;
 if(row.designBasis!=='published-99-1'){delete fields.heating;delete fields.cooling;}
 if(typeof row.cz==='string'&&/^[0-8][ABC]?$/.test(row.cz)&&row.zoneSystem==='ASHRAE HOF'&&/^\d{4}$/.test(row.zoneEdition))fields.cz=row.cz;
 for(const k of ["standardPressure","standardDensity","designRange","maxDaylight","minDaylight"])if(Number.isFinite(row[k])&&row[k]>=modes[k].min&&row[k]<=modes[k].max)fields[k]=row[k];
 if(row.psychrometricBasis==='DDY annual cooling 1% DB / coincident MWB / DDY pressure'&&typeof row.ddySource==='string'&&row.ddySource.startsWith('https://')&&Number.isFinite(fields.cooling)&&Number.isFinite(row.coincidentDryBulb)&&Math.abs(fields.cooling-row.coincidentDryBulb)<=.11&&Number.isFinite(row.designPressure)&&row.designPressure>=30&&row.designPressure<=110&&Number.isFinite(row.designWetBulb)&&row.designWetBulb<=row.coincidentDryBulb){for(const k of ["designWetBulb","designRH","designHumidityRatio","designDewPoint","designEnthalpy","designMoistDensity"])if(Number.isFinite(row[k])&&row[k]>=modes[k].min&&row[k]<=modes[k].max)fields[k]=row[k];}
 return {...fields,source:row.source,archive:row.archive};
}
function valueOf(mode,p){if(mode==='cz')return typeof p.cz==='string'&&/^[0-8][ABC]?$/.test(p.cz)?Number(p.cz[0]):null;return Number.isFinite(p[mode])?p[mode]:null;}
function beamLength(mode,value,radius,ranges){const t=normalize(mode,value,ranges);return t===null?0:radius*(.03+.37*t);}
function rgbaColor(mode,value,ranges){const t=normalize(mode,value,ranges),colors=modes[mode]?.colors;if(t===null||!colors)return null;if(mode==='thermalZone')return Number.isInteger(value)&&value>=0&&value<=8?colors[value]:null;const b=ranges[mode].colorBreaks;if(Array.isArray(b)&&b.length===colors.length-1){const i=b.findIndex(x=>value<=x);return colors[i<0?colors.length-1:i];}return colors[Math.min(colors.length-1,Math.floor(t*colors.length))];}
// MapLibre 5.6.1's altitude-aware globe transform projects both ends using
// the same perspective as the map. Heights are visual, not real terrain.
function needleProjection(map,location,length,radius,radial){
 const q=map.project(location);if(!Number.isFinite(q.x)||!Number.isFinite(q.y))return null;
 if(!radial)return {x:q.x,y:q.y,x2:q.x,y2:q.y-length};
 const tr=map.transform;if(!tr||typeof tr.locationToScreenPoint!=='function'||typeof tr.isLocationOccluded!=='function')return null;
 const ll={lng:location[0],lat:location[1]};if(tr.isLocationOccluded(ll))return null;
 const altitude=length/radius*6371008.8;
 const tip=tr.locationToScreenPoint(ll,{getElevationForLngLatZoom:()=>altitude});
 if(!Number.isFinite(tip.x)||!Number.isFinite(tip.y))return null;
 return {x:q.x,y:q.y,x2:tip.x,y2:tip.y};
}
const activeModes=Object.freeze(["coordinates","elevation","hdd","cdd","thermalZone","standardPressure","standardDensity","maxDaylight","minDaylight","obsCold","obsHot","obsTemperatureRange","obsWetBulb","obsRH","obsHumidityRatio","obsDewPoint","obsEnthalpy","obsMoistDensity"]);
const minimumCoverage=0.75;
function meetsCoverage(k,counts,total){return k==='coordinates'||(Number.isInteger(total)&&total>0&&Number.isInteger(counts[k])&&counts[k]>=Math.ceil(total*minimumCoverage));}
const api={modes,activeModes,minimumCoverage,meetsCoverage,normalize,validRecord,valueOf,beamLength,rgbaColor,needleProjection};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
root.KQClimateMetadata=api;if(typeof document==='undefined')return;
const select=document.getElementById('hero-climate-mode'),status=document.getElementById('hero-climate-status'),scale=document.getElementById('hero-climate-scale');
let map=null,canvas=null,ctx=null,mode='coordinates',counts={},total=0,visible=true,closed=false,dirty=true,projected=[],stationFeatures=[],ranges={},metadataError='',metadataLoaded=false,raf=0,last=0;
const dynamic=()=>root.KQHomeMotion?.mode==='dynamic';
function refreshLegend(){if(!select||!status||!scale)return;const m=modes[mode];scale.replaceChildren();scale.hidden=mode==='coordinates';if(mode==='coordinates'){status.textContent='Original WMO regional station colors · no light beams.';return;}
 const range=ranges[mode],breaks=range?.colorBreaks;const ramp=document.createElement('div');ramp.className='hero-climate-bands';if(mode==='thermalZone'&&range){const names=['Extremely hot','Very hot','Hot','Warm','Mixed','Cool','Cold','Very cold','Subarctic'];for(let i=0;i<9;i++){const item=document.createElement('span'),swatch=document.createElement('i');swatch.style.background=m.colors[i];item.append(swatch,document.createTextNode(i+' '+names[i]));ramp.append(item);}scale.append(ramp);}else if(range&&Array.isArray(breaks)&&breaks.length===m.colors.length-1){const limits=[range.min,...breaks,range.max];const fmt=x=>x.toLocaleString(undefined,{maximumFractionDigits:mode==='standardDensity'?4:3});for(let i=0;i<m.colors.length;i++){const item=document.createElement('span'),swatch=document.createElement('i');swatch.style.background=m.colors[i];item.append(swatch,document.createTextNode((i===0?'':'> ')+fmt(limits[i])+' – '+fmt(limits[i+1])));ramp.append(item);}scale.append(ramp);}const label=document.createElement('span');label.textContent=range?m.unit+(mode.startsWith('obs')?' · 2024 NOAA stations or NASA POWER gridded estimates':'')+(mode==='thermalZone'?' · Height increases by zone number':' · Color bands by station distribution'):'Awaiting verified range';scale.append(label);
 const n=counts[mode]||0;status.textContent=n?n.toLocaleString()+' / '+total.toLocaleString()+' stations with values · '+'Global min–max · 3–40% of Earth radius.':metadataError?'Climate data loading failed: '+metadataError:metadataLoaded?'No verified values in the current catalogue. Original station points remain visible.':'Loading verified climate data…';
}
function clear(){if(ctx&&canvas)ctx.clearRect(0,0,canvas.width,canvas.height);}
function updateProjection(){
 projected=[];dirty=false;if(!map||!canvas||mode==='coordinates'||!map.getLayer('hero-points'))return;
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const dpr=Math.min(2,root.devicePixelRatio||1);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 const radial=map.getProjection()?.type==='globe'&&map.getZoom()<4.3,r=root.KQGlobeRadius?.()||.32*Math.min(w,h);
 const seen=new Set(),groups=new Map(),cells=new Map();
 for(const f of stationFeatures){
  const p=f.properties||{},id=p.id;if(seen.has(id)||f.geometry?.type!=='Point')continue;seen.add(id);
  const value=valueOf(mode,p);if(value===null)continue;
  const length=beamLength(mode,value,radial?r:Math.min(r,.32*Math.min(w,h)),ranges);if(length<=0)continue;
  let q;try{q=needleProjection(map,f.geometry.coordinates,length,r,radial);}catch{continue;}
  if(!q||q.x<0||q.y<0||q.x>w||q.y>h)continue;
  const color=rgbaColor(mode,value,ranges);if(!color)continue;
  const key=Math.floor(q.x/14)+'|'+Math.floor(q.y/14);cells.set(key,(cells.get(key)||0)+1);let g=groups.get(color);if(!g){g={color,points:[]};groups.set(color,g);}
  g.points.push({...q,key,phase:(Number(id)%32)/32});
 }
 const bins=new Map();for(const g of groups.values())for(const p of g.points){const n=cells.get(p.key),density=n>=24?2:n>=7?1:0,key=g.color+'|'+density;let b=bins.get(key);if(!b){b={color:g.color,density,lines:new Path2D(),bases:new Path2D(),tips:new Path2D(),points:[]};bins.set(key,b);}b.lines.moveTo(p.x,p.y);b.lines.lineTo(p.x2,p.y2);b.bases.moveTo(p.x+.5,p.y);b.bases.arc(p.x,p.y,.5,0,Math.PI*2);b.tips.moveTo(p.x2+.8,p.y2);b.tips.arc(p.x2,p.y2,.8,0,Math.PI*2);b.points.push(p);}projected=[...bins.values()];
}
function draw(now){
 if(!ctx||!canvas)return;clear();if(mode==='coordinates'||!visible||document.hidden||closed)return;
 const dpr=Math.min(2,root.devicePixelRatio||1);ctx.save();ctx.scale(dpr,dpr);
 ctx.lineWidth=Math.max(1,Math.min(1.5,(root.KQGlobeRadius?.()||.32*Math.min(canvas.clientWidth,canvas.clientHeight))*.006));ctx.lineCap='round';
 for(const g of projected){
  ctx.strokeStyle=g.color;ctx.fillStyle=g.color;ctx.globalAlpha=[.48,.27,.12][g.density];ctx.stroke(g.lines);
  ctx.globalAlpha=[.65,.38,.18][g.density];ctx.fill(g.bases);ctx.globalAlpha=[.86,.53,.26][g.density];ctx.fill(g.tips);
  if(dynamic()){const pulse=new Path2D();for(const p of g.points){const t=(now/8000+p.phase)%1,dx=p.x2-p.x,dy=p.y2-p.y;if(Math.hypot(dx,dy)<3)continue;const a=Math.max(0,t-.075),b=Math.min(1,t+.075);pulse.moveTo(p.x+dx*a,p.y+dy*a);pulse.lineTo(p.x+dx*b,p.y+dy*b);}
   ctx.globalAlpha=[.58,.31,.13][g.density];ctx.strokeStyle='#f6fbff';ctx.stroke(pulse);}
 }
 // Repaint already visible country/continent labels above climate needles.
 try{
 const layers=map.getStyle().layers.filter(l=>l.type==='symbol'&&/label_country|label_continent/.test(l.id)&&map.getLayer(l.id)).map(l=>l.id);
 const labels=layers.length?map.queryRenderedFeatures({layers}):[],placed=[],names=new Set();ctx.globalAlpha=1;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 10px system-ui';ctx.lineJoin='round';ctx.lineWidth=3;ctx.strokeStyle=root.KQTheme?.isNight()?'#102534':'#eff1df';ctx.fillStyle=root.KQTheme?.isNight()?'#fff8e4':'#172c35';
 for(const f of labels){if(f.geometry?.type!=='Point')continue;const name=f.properties?.['name:en']||f.properties?.name_en||f.properties?.name;if(typeof name!=='string'||names.has(name))continue;const loc=f.geometry.coordinates;if(map.getProjection()?.type==='globe'&&map.transform?.isLocationOccluded?.({lng:loc[0],lat:loc[1]}))continue;const p=map.project(loc),half=ctx.measureText(name).width/2+4;if(p.x<half||p.x>canvas.clientWidth-half||p.y<8||p.y>canvas.clientHeight-8)continue;if(placed.some(b=>Math.abs(p.y-b.y)<13&&Math.abs(p.x-b.x)<half+b.half))continue;names.add(name);placed.push({x:p.x,y:p.y,half});ctx.strokeText(name,p.x,p.y);ctx.fillText(name,p.x,p.y);}
 }catch{}
 ctx.restore();
}
function frame(now){raf=0;if(closed||!visible||document.hidden||mode==='coordinates')return;if(dirty||now-last>=80||!last){last=now;if(dirty)updateProjection();draw(now);}if((dynamic()&&projected.length)||dirty)raf=requestAnimationFrame(frame);}
function schedule(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(closed||!visible||document.hidden||mode==='coordinates'){clear();return;}raf=requestAnimationFrame(frame);}
function invalidate(){dirty=true;if(!raf)schedule();}
function setMode(v){mode=activeModes.includes(v)&&(!metadataLoaded||meetsCoverage(v,counts,total))?v:'coordinates';if(select)select.value=mode;refreshLegend();dirty=true;clear();schedule();root.dispatchEvent(new CustomEvent('kq-home-climate-mode',{detail:mode}));if(mode!=='coordinates')root.dispatchEvent(new CustomEvent('kq-home-climate-request'));}
root.KQClimateGlobe={attach(m,host){map=m;canvas=document.createElement('canvas');canvas.className='hero-climate-beams';canvas.setAttribute('aria-hidden','true');host.append(canvas);ctx=canvas.getContext('2d');for(const e of ['move','resize','idle','sourcedata'])m.on(e,invalidate);m.on('render',()=>{if(dirty&&mode!=='coordinates'&&visible&&!document.hidden&&!closed){updateProjection();draw(performance.now());}});invalidate();},setFeatures(f){stationFeatures=Array.isArray(f)?f:[];invalidate();},setCoverage(c,n,r){counts=c||{};ranges=r||{};total=n||0;if(Object.keys(counts).length){metadataLoaded=true;for(const option of select?.options||[]){option.hidden=!meetsCoverage(option.value,counts,total);}if(!meetsCoverage(mode,counts,total)){setMode('coordinates');return;}}refreshLegend();invalidate();},setError(message){metadataError=message;refreshLegend();},setVisible(v){visible=v;schedule();},destroy(){closed=true;schedule();canvas?.remove();map=null;},describe(p){if(mode==='coordinates')return '';const v=valueOf(mode,p||{});return v===null?' · '+modes[mode].label+': unavailable':' · '+modes[mode].label+': '+(mode==='cz'?p.cz:v.toLocaleString())+' '+modes[mode].unit+(mode.startsWith('obs')?' · '+(['obsCold','obsHot','obsTemperatureRange'].includes(mode)?(p.temperatureSource||'NOAA 2024 station observations'):(p.moistureSource||'NOAA 2024 hot-weather observation')):'')+(mode.startsWith('obs')&&p.noaaObservation&&!['obsCold','obsHot','obsTemperatureRange'].includes(mode)?' · representative hour '+p.noaaObservation+' UTC':'');}};
select?.addEventListener('focus',()=>root.dispatchEvent(new CustomEvent('kq-home-climate-request')),{once:true});
select?.addEventListener('change',()=>setMode(select.value));root.addEventListener('kq-motion-change',schedule);document.addEventListener('visibilitychange',schedule);root.addEventListener('pagehide',()=>root.KQClimateGlobe.destroy(),{once:true});setMode('coordinates');
})(typeof window==='undefined'?globalThis:window);
