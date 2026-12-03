/* Public presentation only. Values must come from the verified catalogue, never synthetic climate estimates. */
(function(root){
'use strict';
const modes={
 thermalZone:{label:'Thermal climate zone',unit:'0–8 · degree-day screening, not official code classification',colors:['#d82638','#ff702e','#ffc43b','#d4e64a','#39d99b','#22cde1','#428dff','#9866ed','#e2d3ff']},
 obsWetBulb:{label:"Observed wet bulb",unit:"°C · NOAA 2024 hot-weather observation",colors:["#26bfff","#39e6ad","#ffe24d","#ff8b2a","#e94777"]},
 obsRH:{label:"Observed relative humidity",unit:"% · NOAA 2024 hot-weather observation",colors:["#ff9551","#ffd74d","#65e795","#27caff","#8c83ff"]},
 obsHumidityRatio:{label:"Observed humidity ratio",unit:"g/kg dry air · NOAA 2024 hot-weather observation",colors:["#a68bff","#448bff","#22dce2","#52ea78","#ffe04b"]},
 obsDewPoint:{label:"Observed dew point",unit:"°C · NOAA 2024 hot-weather observation",colors:["#857aff","#36b3ff","#2ce5b1","#ffdc45","#ff673e"]},
 obsEnthalpy:{label:"Observed enthalpy",unit:"kJ/kg dry air · NOAA 2024 hot-weather observation",colors:["#2cbbff","#36e5a2","#ffdb42","#ff7b36","#f153bc"]},
 obsMoistDensity:{label:"Observed moist-air density",unit:"kg/m³ · NOAA 2024 hot-weather observation",colors:["#ff7948","#ffe04b","#34df9b","#24cfff","#ab84ff"]},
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
function beamLength(mode,value,radius,ranges){const t=normalize(mode,value,ranges);return t===null?0:radius*(.02+.28*t);}
function rgbaColor(mode,value,ranges){const t=normalize(mode,value,ranges),colors=modes[mode]?.colors;if(t===null||!colors)return null;if(mode==='thermalZone')return Number.isInteger(value)&&value>=0&&value<=8?colors[value]:null;const b=ranges[mode].colorBreaks;if(Array.isArray(b)&&b.length===colors.length-1){const i=b.findIndex(x=>value<=x);return colors[i<0?colors.length-1:i];}return colors[Math.min(colors.length-1,Math.floor(t*colors.length))];}
const api={modes,normalize,validRecord,valueOf,beamLength,rgbaColor};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
root.KQClimateMetadata=api;if(typeof document==='undefined')return;
const select=document.getElementById('hero-climate-mode'),status=document.getElementById('hero-climate-status'),scale=document.getElementById('hero-climate-scale');
let map=null,canvas=null,ctx=null,mode='coordinates',counts={},total=0,visible=true,closed=false,dirty=true,projected=[],stationFeatures=[],ranges={},metadataError='',metadataLoaded=false,raf=0,last=0;
const dynamic=()=>root.KQHomeMotion?.mode==='dynamic';
function refreshLegend(){if(!select||!status||!scale)return;const m=modes[mode];scale.replaceChildren();scale.hidden=mode==='coordinates';if(mode==='coordinates'){status.textContent='Original WMO regional station colors · no light beams.';return;}
 const range=ranges[mode],breaks=range?.colorBreaks;const ramp=document.createElement('div');ramp.className='hero-climate-bands';if(mode==='thermalZone'&&range){const names=['Extremely hot','Very hot','Hot','Warm','Mixed','Cool','Cold','Very cold','Subarctic'];for(let i=0;i<9;i++){const item=document.createElement('span'),swatch=document.createElement('i');swatch.style.background=m.colors[i];item.append(swatch,document.createTextNode(i+' '+names[i]));ramp.append(item);}scale.append(ramp);}else if(range&&Array.isArray(breaks)&&breaks.length===m.colors.length-1){const limits=[range.min,...breaks,range.max];const fmt=x=>x.toLocaleString(undefined,{maximumFractionDigits:mode==='standardDensity'?4:3});for(let i=0;i<m.colors.length;i++){const item=document.createElement('span'),swatch=document.createElement('i');swatch.style.background=m.colors[i];item.append(swatch,document.createTextNode((i===0?'':'> ')+fmt(limits[i])+' – '+fmt(limits[i+1])));ramp.append(item);}scale.append(ramp);}const label=document.createElement('span');label.textContent=range?m.unit+(mode==='thermalZone'?' · Height increases by zone number':' · Color bands by station distribution'):'Awaiting verified range';scale.append(label);
 const n=counts[mode]||0;status.textContent=n?n.toLocaleString()+' / '+total.toLocaleString()+' stations with values · '+'Global min–max · 2–30% of Earth radius.':metadataError?'Climate data loading failed: '+metadataError:metadataLoaded?'No verified values in the current catalogue. Original station points remain visible.':'Loading verified climate data…';
}
function clear(){if(ctx&&canvas)ctx.clearRect(0,0,canvas.width,canvas.height);}
function updateProjection(){
 projected=[];dirty=false;if(!map||!canvas||mode==='coordinates'||!map.getLayer('hero-points'))return;
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const dpr=Math.min(2,root.devicePixelRatio||1);
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
 const radial=map.getProjection()?.type==='globe'&&map.getZoom()<4.3,r=root.KQGlobeRadius?.()||.37*Math.min(w,h),center=map.getCenter(),rad=Math.PI/180;
 const seen=new Set();for(const f of stationFeatures){
  const p=f.properties||{},id=p.id;if(seen.has(id)||f.geometry?.type!=='Point')continue;seen.add(id);
  const value=valueOf(mode,p);if(value===null)continue;
  const [lon,lat]=f.geometry.coordinates;if(radial&&(Math.sin(lat*rad)*Math.sin(center.lat*rad)+Math.cos(lat*rad)*Math.cos(center.lat*rad)*Math.cos((lon-center.lng)*rad))<=0)continue;
  const q=map.project([lon,lat]);if(q.x<0||q.y<0||q.x>w||q.y>h)continue;
  const dx=q.x-w/2,dy=q.y-h/2;if(radial&&Math.hypot(dx,dy)>r*1.12)continue;
  const length=beamLength(mode,value,r,ranges);if(length<=0)continue;
  const x2=radial?q.x+dx/r*length:q.x,y2=radial?q.y+dy/r*length:q.y-length;
  const color=rgbaColor(mode,value,ranges);if(!color)continue;projected.push({x:q.x,y:q.y,x2,y2,color,phase:Number(id)%4||0});
 }
}
function draw(now){
 if(!ctx||!canvas)return;clear();if(mode==='coordinates'||!visible||document.hidden||closed)return;
 const dpr=Math.min(2,root.devicePixelRatio||1);ctx.save();ctx.scale(dpr,dpr);ctx.lineWidth=Math.max(1.25,Math.min(3,(root.KQGlobeRadius?.()||.37*Math.min(canvas.clientWidth,canvas.clientHeight))*.012));ctx.lineCap='round';
 const paths=new Map();for(const p of projected){const key=p.color+'|'+p.phase;let group=paths.get(key);if(!group){group={color:p.color,phase:p.phase,path:new Path2D()};paths.set(key,group);}group.path.moveTo(p.x,p.y);group.path.lineTo(p.x2,p.y2);}
 for(const g of paths.values()){ctx.strokeStyle=g.color;ctx.globalAlpha=dynamic()?.88+.08*Math.sin(now/8000*2*Math.PI+g.phase*Math.PI/2):.94;ctx.stroke(g.path);}
 ctx.restore();
}
function frame(now){raf=0;if(closed||!visible||document.hidden||mode==='coordinates')return;if(now-last>=80||!last){last=now;if(dirty)updateProjection();draw(now);}if((dynamic()&&projected.length)||dirty)raf=requestAnimationFrame(frame);}
function schedule(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(closed||!visible||document.hidden||mode==='coordinates'){clear();return;}raf=requestAnimationFrame(frame);}
function invalidate(){dirty=true;if(!raf)schedule();}
function setMode(v){mode=modes[v]?v:'coordinates';if(select)select.value=mode;refreshLegend();dirty=true;clear();schedule();root.dispatchEvent(new CustomEvent('kq-home-climate-mode',{detail:mode}));if(mode!=='coordinates')root.dispatchEvent(new CustomEvent('kq-home-climate-request'));}
root.KQClimateGlobe={attach(m,host){map=m;canvas=document.createElement('canvas');canvas.className='hero-climate-beams';canvas.setAttribute('aria-hidden','true');host.append(canvas);ctx=canvas.getContext('2d');for(const e of ['move','resize','idle','sourcedata'])m.on(e,invalidate);invalidate();},setFeatures(f){stationFeatures=Array.isArray(f)?f:[];invalidate();},setCoverage(c,n,r){counts=c||{};ranges=r||{};total=n||0;if(Object.keys(counts).length)metadataLoaded=true;refreshLegend();invalidate();},setError(message){metadataError=message;refreshLegend();},setVisible(v){visible=v;schedule();},destroy(){closed=true;schedule();canvas?.remove();map=null;},describe(p){if(mode==='coordinates')return '';const v=valueOf(mode,p||{});return v===null?' · '+modes[mode].label+': unavailable':' · '+modes[mode].label+': '+(mode==='cz'?p.cz:v.toLocaleString())+' '+modes[mode].unit+(mode.startsWith('obs')?' · representative hour '+p.noaaObservation+' UTC':'');}};
select?.addEventListener('change',()=>setMode(select.value));root.addEventListener('kq-motion-change',schedule);document.addEventListener('visibilitychange',schedule);root.addEventListener('pagehide',()=>root.KQClimateGlobe.destroy(),{once:true});setMode('coordinates');
})(typeof window==='undefined'?globalThis:window);
