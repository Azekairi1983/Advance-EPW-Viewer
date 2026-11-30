/* Source-qualified design weather. Never fetch or synthesize station tables. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.KlimaDesignWeather=factory();})(globalThis,function(){
'use strict';
const F=Number.isFinite,num=v=>typeof v==='number'&&F(v)?v:typeof v==='string'&&v.trim()!==''&&F(Number(v))?Number(v):null;
const defs=[];
const add=(id,label,kind,section,index,percentile=null,coincident=null)=>defs.push({id,label,kind,section,index,percentile,coincident});
for(const [j,p] of [99.6,99].entries()){add('heat'+p,'Heating '+p+'% dry bulb','temperature','heating',1+j,1-p/100);add('humid'+p,'Humidification '+p+'% dew point','temperature','heating',3+j*3,1-p/100);add('humidDB'+p,'Humidification '+p+'% coincident dry bulb','temperature','heating',5+j*3,null,'humid'+p);}
for(const [j,p] of [.4,1,2].entries()){add('cool'+p,'Cooling '+p+'% dry bulb','temperature','cooling',2+j*2,1-p/100);add('coolWB'+p,'Cooling '+p+'% mean coincident wet bulb','temperature','cooling',3+j*2,null,'cool'+p);add('evap'+p,'Evaporation '+p+'% wet bulb','temperature','cooling',8+j*2,1-p/100);add('evapDB'+p,'Evaporation '+p+'% coincident dry bulb','temperature','cooling',9+j*2,null,'evap'+p);add('dehum'+p,'Dehumidification '+p+'% dew point','temperature','cooling',16+j*3,1-p/100);add('dehumDB'+p,'Dehumidification '+p+'% coincident dry bulb','temperature','cooling',18+j*3,null,'dehum'+p);}
for(const [j,p] of [1,2.5,5].entries())add('wind'+p,'Extreme annual wind '+p+'%','speed','extremes',j,1-p/100);
add('annualMin','Mean annual extreme minimum dry bulb','temperature','extremes',3);add('annualMax','Mean annual extreme maximum dry bulb','temperature','extremes',4);add('range','Hottest month mean daily range','delta','cooling',1);
for(const [j,y] of [5,10,20,50].entries()){add('returnMin'+y,y+'-year minimum dry bulb','temperature','extremes',7+j*2);add('returnMax'+y,y+'-year maximum dry bulb','temperature','extremes',8+j*2);}
function parseHeader(header,location){
 const x=String(header||'').split(',').map(v=>v.trim()),source=x[2]||'',year=Number(source.match(/\b(19|20)\d{2}\b/)?.[0]),h=x.findIndex(v=>v.toLowerCase()==='heating'),c=x.findIndex(v=>v.toLowerCase()==='cooling'),e=x.findIndex(v=>v.toLowerCase()==='extremes');
 const available=x[0]?.toUpperCase()==='DESIGN CONDITIONS'&&x[1]==='1'&&/ASHRAE/i.test(source)&&year===2025&&h>=3&&c-h===17&&e-c===33&&x.length-e===28;
 const sections=available?{heating:x.slice(h+1,c),cooling:x.slice(c+1,e),extremes:x.slice(e+1)}:{};
 return {source:source||'Not available',year:F(year)?year:null,period:null,station:{name:location.city,id:location.station,latitude:location.latitude,longitude:location.longitude,elevation:location.elevation},type:'EPW embedded design header',values:Object.fromEntries(defs.map(d=>[d.id,available?num(sections[d.section][d.index]):null])),available,reason:available?'Embedded 2025 source as supplied; exact study period is not stated. Verify licensing and adopted design source.':'Unsupported or missing header layout; no positional guessing.'};
}
function match(a,b,limits={}){
 const id=x=>String(x??'').trim(),same=!!id(a.station)&&id(a.station)===id(b.id),mismatch=!!id(a.station)&&!!id(b.id)&&!same,rad=x=>x*Math.PI/180;
 let distance=null;if([a.latitude,a.longitude,b.latitude,b.longitude].every(F)){const p=rad(b.latitude-a.latitude),q=rad(b.longitude-a.longitude),u=Math.sin(p/2)**2+Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(q/2)**2;distance=6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,u))));}
 const elev=F(a.elevation)&&F(b.elevation)?b.elevation-a.elevation:null,close=F(distance)&&distance<=(limits.matchDistanceKm??25)&&F(elev)&&Math.abs(elev)<=(limits.matchElevationM??100);
 return {sameWMO:same,distanceKm:distance,elevationDifferenceM:elev,weak:!same||mismatch||(F(distance)&&distance>(limits.matchDistanceKm??25))||(F(elev)&&Math.abs(elev)>(limits.matchElevationM??100)),description:same?(close?'WMO and proximity agree':'WMO match; verify metadata if proximity differs'):'No exact WMO match; explicit user confirmation required'};
}
function importStation(text){
 const j=typeof text==='string'?JSON.parse(text):text;if(!j||typeof j!=='object'||!j.station||!j.source||!Number.isInteger(j.year)||!j.period||!j.licensed)throw Error('Provide source, Handbook year, period, station metadata and licensed-use confirmation.');
 const station={name:String(j.station.name||''),id:String(j.station.id||''),latitude:num(j.station.latitude),longitude:num(j.station.longitude),elevation:num(j.station.elevation)};
 if(!station.name||(!station.id&&(!F(station.latitude)||!F(station.longitude)||!F(station.elevation))))throw Error('Provide WMO ID or complete location metadata.');
 return {source:String(j.source),year:j.year,period:String(j.period),station,type:'User-supplied licensed data (SI)',values:Object.fromEntries(defs.map(d=>[d.id,num(j.values?.[d.id])])),available:true,confirmed:!!j.confirmed,zone:typeof j.zone==='string'?j.zone:null,zoneEdition:typeof j.zoneEdition==='string'?j.zoneEdition:null,monthly:Array.isArray(j.monthly)?j.monthly:[]};
}
function compare(r,engine,format,options={}){
 const embedded=parseHeader(r.designHeader,r.location),imported=options.designStation,selected=imported||embedded,m=match(r.location,selected.station,options),active=selected.available&&(!m.weak||selected.confirmed===true),rows=r.exposure.samples,field=d=>d.id.startsWith('humid')||d.id.startsWith('dehum')?'dp':d.id.startsWith('evap')?'wb':d.id.startsWith('wind')?'wind':'t';
 const raw={};
 for(const d of defs){if(d.percentile===null)continue;const k=field(d),v=rows.map(x=>x[k]).filter(F).sort((a,b)=>a-b);raw[d.id]=v.length===rows.length&&!(k==='wind'&&r.quality?.windMonths?.length)?engine.quantile(v,d.percentile):null;}
 for(const d of defs){if(!d.coincident)continue;const parent=defs.find(x=>x.id===d.coincident),v=raw[parent.id],k=field(parent),target=d.id.startsWith('coolWB')?'wb':'t';if(!F(v)){raw[d.id]=null;continue;}const cohort=rows.filter(x=>F(x[k])&&(parent.percentile<.5?x[k]<=v:x[k]>=v)),a=cohort.map(x=>x[target]).filter(F);raw[d.id]=a.length&&a.length===cohort.length?a.reduce((s,x)=>s+x,0)/a.length:null;}
 const table=defs.map(d=>{const av=active?selected.values[d.id]??null:null,ev=raw[d.id]??null,delta=F(av)&&F(ev)?av-ev:null,flag=d.kind==='temperature'&&F(delta)&&Math.abs(delta)>=(options.designDeltaC??3);return {id:d.id,label:d.label,ashrae:format(av,d.kind),epw:format(ev,d.kind),difference:format(delta,d.kind==='temperature'?'delta':d.kind),flag,rawAshrae:av,rawEPW:ev};});
 return {source:selected.source,year:selected.year,period:selected.period||'Not stated',station:selected.station,match:m,active,reason:!active&&selected.available?'Weak match; confirmation required.':selected.reason||'User-supplied source, not independently certified.',table,zone:active?selected.zone??null:null,zoneEdition:active?selected.zoneEdition??null:null,notice:'EPW values are file percentiles or tail cohort means. They are not multiyear ASHRAE design statistics. Differences may reflect station, period, typical-year construction or method. Return-period quantities cannot be estimated from one EPW.'};
}
return {defs,parseHeader,importStation,match,compare};
});