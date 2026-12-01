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
 const recognized=x[0]?.toUpperCase()==='DESIGN CONDITIONS'&&x[1]==='1'&&/ASHRAE/i.test(source)&&h>=3;
 const modern=recognized&&year===2025&&c-h===17&&e-c===33&&x.length-e===28;
 const legacy=recognized&&year===2009&&c-h===16&&e-c===33&&x.length-e===17;
 // 2021 heating/cooling blocks share the published 16/32-field schema. Do not infer extreme-field positions.
 const hof2021=recognized&&year===2021&&c-h===17&&e-c===33;
 const available=modern||legacy||hof2021;
 const sections=available?{heating:x.slice(h+1,c),cooling:x.slice(c+1,e),extremes:x.slice(e+1)}:{};
 return {source:source||'Not available',year:F(year)?year:null,period:null,station:{name:location.city,id:location.station,latitude:location.latitude,longitude:location.longitude,elevation:location.elevation},type:'EPW embedded design header',values:Object.fromEntries(defs.map(d=>{const index=legacy&&d.section==='extremes'?(d.id.startsWith('wind')?d.index:d.index+1):d.index;return [d.id,available&&!(hof2021&&d.section==='extremes')?num(sections[d.section][index]):null];})),available,reason:available?'Embedded '+year+' ASHRAE source as supplied; '+(hof2021?'Heating and cooling decoded; extremes withheld pending layout verification. ':'')+'Exact study period is not stated. Verify licensing and adopted design source.':'Unsupported or missing header layout; no positional guessing.'};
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
 return {source:String(j.source),year:j.year,period:String(j.period),station,type:'User-supplied licensed data (SI)',values:Object.fromEntries(defs.map(d=>[d.id,num(j.values?.[d.id])])),available:true,confirmed:false,zone:typeof j.zone==='string'?j.zone:null,zoneEdition:typeof j.zoneEdition==='string'?j.zoneEdition:null,monthly:Array.isArray(j.monthly)?j.monthly:[]};
}
function parseCompanion(text,filename,licensed=false,confirmed=false){
 if(!licensed)throw Error('Confirm that you may use these supplied design conditions.');
 const content=String(text||''),year=Number(content.match(/(?:from\s+["“]?|Data Source\s*=\s*["“]?)(20\d{2})\s+ASHRAE Handbook/i)?.[1]),id=content.match(/\bWMO(?:\s+Station|\s*=)\s*(\d{5,7})/i)?.[1]||'',source=year?'ASHRAE Handbook—Fundamentals '+year+' (supplied '+filename+')':null;
 if(year!==2025||!id)throw Error('Unrecognized companion source year or WMO identifier. Enter verified design values manually.');
 const values={},station={id,name:filename,latitude:null,longitude:null,elevation:null};
 const zone=content.match(/Climate Zone\s+"([^"]+)"\s*\(ASHRAE Standard\s+(169-\d{4})\)/i);
 const coords=content.match(/\{([NS])\s*(\d+)[^\d\r\n]+([\d.]+)'\}\s*\{([EW])\s*(\d+)[^\d\r\n]+([\d.]+)'/i);
 if(coords){station.latitude=(coords[1].toUpperCase()==='S'?-1:1)*(+coords[2]+ +coords[3]/60);station.longitude=(coords[4].toUpperCase()==='W'?-1:1)*(+coords[5]+ +coords[6]/60);}
 const elevation=content.match(/Elevation\s*--\s*(-?[\d.]+)\s*m/i);if(elevation)station.elevation=num(elevation[1]);
 const sections={};
 if(/\.stat$/i.test(filename)){
  for(const line of content.split(/\r?\n/)){const a=line.trim().split(/\t+/).map(v=>v.trim());const section=a[0]?.toLowerCase();if(['heating','cooling','extremes'].includes(section)&&a.length>=4&&!sections[section])sections[section]=a.slice(1);}
  for(const d of defs){if(d.section==='extremes'&&d.index>=7)continue;const v=sections[d.section];if(v&&((d.section==='heating'&&v.length>=16)||(d.section==='cooling'&&v.length>=23)||(d.section==='extremes'&&d.index<=4&&v.length>=5)))values[d.id]=num(v[d.index]);}
 }else if(/\.ddy$/i.test(filename)){
  const extract=(line,pattern)=>num(line.match(pattern)?.[1]);
  for(const line of content.split(/\r?\n/)){if(!line.trimStart().startsWith('!'))continue;
   const h=line.match(/Annual Heating (99\.6|99)%,\s*MaxDB\s*=\s*(-?[\d.]+)/i);if(h)values['heat'+h[1]]=num(h[2]);
   const c=line.match(/Annual Cooling \(DB\s*=>\s*MWB\)\s*(\.4|0\.4|1|2)%,\s*MaxDB\s*=\s*(-?[\d.]+)C?\s*MWB\s*=\s*(-?[\d.]+)/i);if(c){const p=Number(c[1]);values['cool'+p]=num(c[2]);values['coolWB'+p]=num(c[3]);}
   const w=line.match(/Annual Cooling \(WB\s*=>\s*MDB\)\s*(\.4|0\.4|1|2)%,\s*MDB\s*=\s*(-?[\d.]+)C?\s*WB\s*=\s*(-?[\d.]+)/i);if(w){const p=Number(w[1]);values['evap'+p]=num(w[3]);values['evapDB'+p]=num(w[2]);}
   const d=line.match(/Annual Cooling \(DP\s*=>\s*MDB\)\s*(\.4|0\.4|1|2)%,\s*MDB\s*=\s*(-?[\d.]+)C?\s*DP\s*=\s*(-?[\d.]+)/i);if(d){const p=Number(d[1]);values['dehum'+p]=num(d[3]);values['dehumDB'+p]=num(d[2]);}
   const u=line.match(/Annual Humidification (99\.6|99)% Design Conditions.*?\bDP\s*=\s*(-?[\d.]+)/i);if(u)values['humid'+u[1]]=num(u[2]);
  }
  const loc=content.match(/Site:Location,\s*([^,\r\n]+),[^\n]*\n\s*(-?[\d.]+),[^\n]*\n\s*(-?[\d.]+),[^\n]*\n\s*(-?[\d.]+),[^\n]*\n\s*(-?[\d.]+);/i);if(loc){station.name=loc[1].trim();station.latitude=num(loc[2]);station.longitude=num(loc[3]);station.elevation=num(loc[5]);}
 }else throw Error('Choose .stat or .ddy companion data.');
 if(!Object.values(values).some(F))throw Error('No supported explicitly labeled design values found.');
 return {source,year,period:null,station,type:'User-supplied companion file',available:true,values,confirmed,zone:zone?.[1]||null,zoneEdition:zone?.[2]||null,reason:'Companion data as supplied; design period not stated. No data redistribution.'};
}
// Individual station facts: 2025 replacement tables in Addendum a to 169-2021 (approved 2025-11-28).
// Riyadh retains the 2021 base reference until the replacement row is independently verified.
const latestZoneEdition='169-2025',addendumEdition='169-2021 + Addendum a (2025)',zoneRank=e=>e===addendumEdition?2025:Number(String(e||'').match(/^169-(\d{4})$/)?.[1]||0),addendumSource='https://www.ashrae.org/File%20Library/Technical%20Resources/Standards%20and%20Guidelines/Standards%20Addenda/169_2021_a_20251231.pdf';
// Do not bundle the licensed standard or its full station database.
const zoneReferences={
 '711180':['Wainwright CFB',52.831,-111.096,'7','A-5'],
 '712010':['Vancouver Harbour',49.295,-123.122,'4C','A-5'],
 '014890':['Bjørnholt',60.05,10.683,'6A','A-6'],
 '722580':['Dallas Love Field, Dallas County',32.838,-96.836,'2A','A-3'],
 '722583':['Dallas Love Field TMY3 legacy identifier (Dallas County)',32.850,-96.850,'2A','A-3'],
 '945780':['Brisbane AP',-27.392,153.129,'2A','A-6'],
 '984290':['Manila Ninoy Aquino Intl',14.509,121.02,'0A','A-6'],
 '875850':['Buenos Aires Observatorio',-34.590,-58.484,'3A','A-6'],
 '875530':['Buenos Aires San Fernando',-34.455,-58.584,'3A','A-6'],
 '450070':['Hong Kong International',22.309,113.922,'1A','A-6'],
 '450050':['Hong Kong Observatory',22.302,114.174,'2A','A-6'],
 '450350':['Lau Fau Shan',22.469,113.984,'2A','A-6'],
 '450390':['Sha Tin',22.402,114.21,'2A','A-6'],
 '450320':['Ta Kwu Ling',22.529,114.156,'2A','A-6'],
 '450440':['Cheung Chau',22.201,114.027,'2A','A-6'],
 '404370':['Riyadh King Khaled Intl',24.958,46.699,'1B','A-6']
};
const zoneCode=z=>/^(?:[0-6][ABC]|[78])$/.test(String(z||''));
function zoneMatch(location,record){
 if(!record||String(location.station).trim()!==String(record.id).trim()||!zoneCode(record.zone)||!record.edition)return false;
 const m=match(location,{id:record.id,latitude:record.latitude,longitude:record.longitude,elevation:null});
 return F(m.distanceKm)&&m.distanceKm<=25;
}
function parseZoneText(text,location,licensed=false){
 if(!licensed)throw Error('Confirm permitted local use of the supplied standard.');
 const content=String(text||'').replace(/[−–]/g,'-'),header=content.slice(0,10000);
 const edition=/ANSI\/ASHRAE\s+Standard\s+169-2025\b/i.test(header)?latestZoneEdition:/Addendum\s+a\s+to[\s\S]{0,100}ANSI\/ASHRAE\s+Standard\s+169-2021\b/i.test(header)&&/November\s+28,\s+2025/i.test(header)?addendumEdition:/ANSI\/ASHRAE\s+Standard\s+169-2021\b/i.test(header)?'169-2021':null;
 if(!edition)throw Error('Supply a labelled Standard 169-2025, 169-2021 with 2025 Addendum a, or legacy 169-2021 text export.');
 const id=String(location.station||'').trim();if(!/^\d{6}$/.test(id))throw Error('A six-digit WMO station identifier is required.');
 let section=null,found=[];
 const pattern=new RegExp('\\b'+id+'\\s+(-?\\d+(?:\\.\\d+)?)\\s+(-?\\d+(?:\\.\\d+)?)\\s+([0-6][ABC]|[78])(?=\\s|$)','g');
 for(const line of content.split(/\r?\n/)){
  const h=line.match(/Table A-([3456])\s+(?:United States|Canadian|International|U\.S\.)/i);if(h)section=h[1];
  if(/INFORMATIVE APPENDIX B/i.test(line))section=null;
  if(!['5','6'].includes(section))continue;
  for(const m of line.matchAll(pattern)){const row={id,latitude:+m[1],longitude:+m[2],zone:m[3],edition,source:'User-supplied ASHRAE '+edition+', Table A-'+section};if(zoneMatch(location,row))found.push(row);}
 }
 const unique=[...new Map(found.map(x=>[JSON.stringify(x),x])).values()];
 if(unique.length!==1)throw Error(unique.length?'Conflicting matching station records; verify manually.':'No unique coordinate-verified A-5/A-6 station found. For US county-based or unlisted sites, import a verified station JSON or .stat with edition.');
 return unique[0];
}
function referenceZone(location,options={}){
 const supplied=options.zoneReference,id=String(location.station||'').trim(),v=zoneReferences[id];let record=null;
 if(v){const [name,latitude,longitude,zone,table]=v,edition=id==='404370'||['450070','450050','450350','450390','450320','450440'].includes(id)?'169-2021':addendumEdition;record={id,name,latitude,longitude,zone,edition,source:'ANSI/ASHRAE Standard '+edition+', Table '+table+(edition==='169-2021'?'':' ('+addendumSource+')')};if(id==='722583'){record.source+='; Dallas County classification; TMY3 identifier 722583 cross-reference to listed station 722580 (NOAA Love Field / NREL TMY3 station list)';record.scope='County classification; legacy TMY3 station identifier cross-reference';}if(!zoneMatch(location,record))record=null;}
 if(zoneMatch(location,supplied)&&zoneRank(supplied.edition)>=zoneRank(record?.edition))return supplied;
 return record;
}
function compare(r,engine,format,options={}){
 const embedded=parseHeader(r.designHeader,r.location),imported=options.designStation,selected=imported||embedded,m=match(r.location,selected.station,options),active=selected.available&&(!m.weak||selected.confirmed===true),rows=r.exposure.samples,field=d=>d.id.startsWith('humid')||d.id.startsWith('dehum')?'dp':d.id.startsWith('evap')?'wb':d.id.startsWith('wind')?'wind':'t';
 const raw={};
 for(const d of defs){if(d.percentile===null)continue;const k=field(d),v=rows.map(x=>x[k]).filter(F).sort((a,b)=>a-b);raw[d.id]=v.length===rows.length&&!(k==='wind'&&r.quality?.windMonths?.length)?engine.quantile(v,d.percentile):null;}
 // ASHRAE mean coincident design quantities are not averages of all exceedance hours.
 // Until the edition-specific bin/interpolation method is verified, present a clearly separate
 // narrow-bin EPW diagnostic, with sample size, and never flag its difference as a discrepancy.
 const cohortInfo={};
 for(const d of defs){if(!d.coincident)continue;const parent=defs.find(x=>x.id===d.coincident),v=raw[parent.id],k=field(parent),target=d.id.startsWith('coolWB')?'wb':'t';if(!F(v)){raw[d.id]=null;continue;}const cohort=rows.filter(x=>F(x[k])&&Math.abs(x[k]-v)<=.5),a=cohort.map(x=>x[target]).filter(F);raw[d.id]=a.length&&a.length===cohort.length?a.reduce((s,x)=>s+x,0)/a.length:null;cohortInfo[d.id]={n:a.length,method:'EPW diagnostic: within ±0.5°C of file percentile; not a verified ASHRAE coincident cohort'};}
 const table=defs.map(d=>{const av=active?selected.values[d.id]??null:null,ev=raw[d.id]??null,delta=F(av)&&F(ev)&&!d.coincident?av-ev:null,flag=d.kind==='temperature'&&F(delta)&&Math.abs(delta)>=(options.designDeltaC??3);return {id:d.id,label:d.label,ashrae:format(av,d.kind),epw:format(ev,d.kind),difference:d.coincident?'Not comparable':format(delta,d.kind==='temperature'?'delta':d.kind),flag,rawAshrae:av,rawEPW:ev,method:cohortInfo[d.id]?.method||(d.coincident?'EPW diagnostic unavailable':'File percentile; different period from design source'),n:cohortInfo[d.id]?.n??null};});
 const ref=referenceZone(r.location,options),suppliedZone=active&&m.sameWMO&&zoneCode(selected.zone)&&/^169-\d{4}$/.test(selected.zoneEdition||'')&&!m.weak;const z=suppliedZone&&zoneRank(selected.zoneEdition)>=zoneRank(ref?.edition)?{zone:selected.zone,edition:selected.zoneEdition,source:selected.source}:ref;
 return {source:selected.source,year:selected.year,period:selected.period||'Not stated',station:selected.station,match:m,active,reason:!active&&selected.available?'Weak match; confirmation required.':selected.reason||'User-supplied source, not independently certified.',table,zone:z?.zone??null,zoneEdition:z?.edition??null,zoneSource:z?.source??null,zoneTargetEdition:latestZoneEdition,zoneCurrent:zoneRank(z?.edition)>=2025,notice:'EPW percentiles are not multiyear design statistics. Coincident EPW diagnostics use a ±0.5°C band around the file percentile, not a verified edition-specific ASHRAE method; their differences are not flagged. Differences in comparable percentiles may reflect station, period or typical-year construction. Return-period quantities cannot be estimated from one EPW.'};
}

 // CEC public polygon lookup; only weather-station coordinates are sent, never EPW contents.
 const cecURL='https://services3.arcgis.com/bWPjFyq029ChCGur/arcgis/rest/services/BuildingClimateZones_CEC_2015/FeatureServer/0';
 const cecSource='https://data.ca.gov/@california-energy-commission/california-building-climate-zones';
 const normal=v=>String(v??'').trim().toUpperCase();
 function isUS(l){return ['USA','US','UNITED STATES','UNITED STATES OF AMERICA'].includes(normal(l.country));}
 function isCalifornia(l){return isUS(l)&&['CA','CALIFORNIA'].includes(normal(l.state));}
 function coordinateKey(l){return [normal(l.country),normal(l.state),String(l.station??''),l.latitude,l.longitude].join('|');}
 function californiaRecord(l,payload){
  const base={key:coordinateKey(l),system:'California Title 24 / CEC',source:cecSource,scope:'Weather-station location; project address and adopted code edition require confirmation'};
  if(!payload||payload.error||!Array.isArray(payload.features)||payload.exceededTransferLimit)return {...base,status:'unavailable',reason:'CEC service returned incomplete or invalid data'};
  const raw=payload.features.map(f=>String(f?.attributes?.BZone??'').trim());
  if(raw.some(v=>!/^0?[1-9]$|^1[0-6]$/.test(v)))return {...base,status:'unavailable',reason:'Unrecognized CEC zone field'};
  const zones=[...new Set(raw.map(Number))];
  return zones.length===1?{...base,status:'matched',zone:String(zones[0]),method:'Official CEC polygon intersection'}:{...base,status:'unavailable',reason:zones.length?'Multiple intersecting zones; confirm project address':'No intersecting CEC zone'};
 }
 async function lookupCalifornia(l,fetcher=globalThis.fetch){
  if(!isCalifornia(l))return null;
  const fail=reason=>({key:coordinateKey(l),system:'California Title 24 / CEC',source:cecSource,status:'unavailable',reason});
  if(![l.latitude,l.longitude].every(F)||Math.abs(l.latitude)>90||Math.abs(l.longitude)>180)return fail('Invalid station coordinates');
  const q=new URLSearchParams({f:'json',where:'1=1',geometry:l.longitude+','+l.latitude,geometryType:'esriGeometryPoint',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'BZone',returnGeometry:'false'});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{const response=await fetcher(cecURL+'/query?'+q,{signal:controller.signal});if(!response.ok)throw Error('HTTP error');return californiaRecord(l,await response.json());}
  catch{return fail('CEC geographic lookup unavailable; retry online or confirm with CEC');}finally{clearTimeout(timer);}
 }
 const ieccURL='https://services2.arcgis.com/LYMgRMwHfrWWEg3s/ArcGIS/rest/services/IECC_Climate_Zones_Detailed/FeatureServer/0';
 const ieccSource=ieccURL;
 const ieccBase=l=>({key:coordinateKey(l),system:'US IECC / DOE-PNNL map',source:ieccSource,edition:'Map edition not independently confirmed',scope:'Station coordinates; verify county, adopted IECC edition and local amendments'});
 function ieccRecord(l,payload){
  const base=ieccBase(l),raw=payload?.features;
  if(!Array.isArray(raw)||payload.error||payload.exceededTransferLimit)return {...base,status:'unavailable',reason:'Incomplete or invalid county map response'};
  const zones=[...new Set(raw.map(f=>normal(f?.attributes?.Climate_Zones).replace(/\\s+/g,'')))];
  if(zones.length!==1||!/^(?:[0-6][ABC]|[78])$/.test(zones[0]))return {...base,status:'unavailable',reason:'No unique recognized IECC zone; verify county map manually'};
  return {...base,status:'map reference',zone:zones[0],method:'DOE-PNNL attributed county polygon intersection; not an ASHRAE 169 assignment'};
 }
 async function lookupIECC(l,fetcher=globalThis.fetch){
  if(!isUS(l))return null;
  const fail=reason=>({...ieccBase(l),status:'unavailable',reason});
  if(![l.latitude,l.longitude].every(F)||Math.abs(l.latitude)>90||Math.abs(l.longitude)>180)return fail('Invalid station coordinates');
  const q=new URLSearchParams({f:'json',where:'1=1',geometry:l.longitude+','+l.latitude,geometryType:'esriGeometryPoint',inSR:'4326',spatialRel:'esriSpatialRelIntersects',outFields:'Climate_Zones',returnGeometry:'false'});
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
  try{const response=await fetcher(ieccURL+'/query?'+q,{signal:controller.signal});if(!response.ok)throw Error('HTTP error');return ieccRecord(l,await response.json());}
  catch{return fail('County map unavailable; retry online or confirm with local authority');}finally{clearTimeout(timer);}
 }
 // A typical-year estimate must never be represented as an authoritative station zone.
 function thermalScreen(exposure){
  const h=exposure?.hAshrae,c=exposure?.c10;
  if(![h,c].every(F)||h<0||c<0)return null;
  let z=null;
  if(h>4000&&c<=3500)z=h>7000?'8':h>5000?'7':'6';
  else if(c<=3500&&h<=4000)z=h>3000?'5':h>2000?'4':'3';
  else if(h<=2000&&c>3500)z=c>6000?'0':c>5000?'1':'2';
  return z===null?null:{system:'ASHRAE thermal-zone screening',zone:z,status:'EPW estimate',edition:'169-2021 Table A-2 thermal screening (65°F and 50°F bases)',source:'ANSI/ASHRAE Standard 169-2021, Appendix A, Table A-2',reason:'HDD65°F '+Math.round(h*1.8)+'; CDD50°F '+Math.round(c*1.8)+'; typical year, not a published station classification'+(/[0-6]/.test(z)?'; moisture letter not assigned':'')};
 }
 // Appendix A-3 moisture screening: EPW is a typical year, not station normals.
 function moistureScreen(r,thermal){
  const z=Number(thermal?.zone),months=r?.monthly,latitude=r?.location?.latitude;
  if(!thermal||!Number.isInteger(z)||z<0||z>6||!Array.isArray(months)||months.length!==12||!F(latitude))return null;
  const t=months.map(m=>m.temperatureSamples===m.hours?m.meanTemperatureC:null),p=months.map(m=>m.precipitationMM);
  const sum=a=>a.reduce((x,y)=>x+y,0),annual=r.annual?.meanTemperatureC;
  if(!t.every(F)||!p.every(v=>F(v)&&v>=0)||!F(r.predesign?.rain)||!F(annual)||sum(p)<=0)return null;
  const summer=latitude>=0?[3,4,5,6,7,8]:[9,10,11,0,1,2],sp=summer.map(i=>p[i]),wp=p.filter((_,i)=>!summer.includes(i)),total=sum(p),fraction=sum(sp)/total,low=Math.min(...t),high=Math.max(...t);
  const marine=z>=3&&z<=5&&low>=-3&&low<=18.3&&high<22&&t.filter(v=>v>10).length>=4&&Math.max(...wp)>0&&Math.max(...wp)>=3*Math.min(...sp);
  const threshold=Math.max(0,20*(annual+(fraction>=.7?14:fraction<=.3?0:7)));
  const letter=marine?'C':total<threshold?'B':'A';
  return {...thermal,zone:String(z)+letter,system:'ASHRAE thermal and moisture screening',status:'EPW estimate',edition:'169-2021 Appendix A-3 and Table A-2',reason:thermal.reason.replace('; moisture letter not assigned','')+'; '+(marine?'monthly marine temperature and precipitation gates passed':'annual rain '+Math.round(total)+' mm; dry threshold '+Math.round(threshold)+' mm; high-sun rain share '+Math.round(fraction*100)+'%')+'; provisional typical-year result, not an adopted classification'};
 }
 // The supplied unamended 90.1-2022 reference list cites 169-2013.
 // Do not silently substitute a newer station classification or an IECC polygon.
 const annex901Stations={
  '450070':[22.32,113.92,'1A'],
  '450050':[22.30,114.17,'2A'],
  '984290':[14.52,121.00,'0A'],
  '404370':[24.93,46.72,'1B']
 };
 function energyCodeZone(location,design){
  const id=String(location.station||'').trim(),v=annex901Stations[id],us=isUS(location),can=['CAN','CA','CANADA'].includes(normal(location.country));
  const section=us?'5.1.5.1':'5.1.5.2',table=us?'B-1':can?'A-5':'A-6';
  const base={system:'ASHRAE 90.1-2022 reference climate zone',zone:null,edition:'169-2013 (as cited in unamended 90.1-2022)',source:'ASHRAE 90.1-2022 Section '+section+'; Section 13; Annex 1 / 169-2013 Table '+table,scope:'Reference for the supplied edition only; confirm adoption, amendments and actual project location'};
  if(!us&&!can&&v){const [latitude,longitude,zone]=v;if(zoneMatch(location,{id,latitude,longitude,zone,edition:'169-2013'}))return {...base,zone,status:'published reference',reason:'Coordinate-matched Annex 1 station'+(design.zone&&design.zone!==zone?'; differs from newer published station classification '+design.zone:'')+'; no compliance or local adoption implied'};}
  return {...base,status:'unverified',reason:(us?'Verify actual project county in referenced Table B-1; historical site data require building-official approval.':can?'Verify referenced Table A-5 station or applicable unlisted-site classification.':'Verify referenced Table A-6 station or use A3/Table A-3 with qualified climatic data for unlisted sites.')+' Newer published zone and EPW estimates are separate engineering context.'};
 }
 function jurisdictionRows(location,design,options={}){
  const result=[{system:'ASHRAE Standard 169',zone:design.zone??null,edition:design.zoneEdition??null,source:design.zoneSource??null,status:design.zone?'published reference':'unavailable',reason:design.zone?'Published station or county reference, not adopted project code':'No qualified published station reference'}];
  if(!design.zone){const screen=thermalScreen(options.exposure);if(screen)result.push(moistureScreen(options.weather,screen)||screen);}
  if(isCalifornia(location)){
   const ca=options.californiaZone;
   result.push(ca?.key===coordinateKey(location)?ca:{system:'California Title 24 / CEC',source:cecSource,status:'pending',reason:'Online station-coordinate lookup not completed'});
  }
  if(isUS(location)){
   const us=options.ieccZone;
   result.push(us?.key===coordinateKey(location)?us:{...ieccBase(location),status:'pending',reason:'Online county polygon lookup not completed'});
  }
  if(['KOR','KR','KOREA','SOUTH KOREA','REPUBLIC OF KOREA','KOREA, REPUBLIC OF'].includes(normal(location.country)))result.push({system:'Korea — Building Energy Conservation Design Standards',zone:null,edition:'MOLIT Notice 2026-360 (effective 2026-07-08)',source:'https://www.law.go.kr/LSW/admRulLsInfoP.do?admRulSeq=2100000282390',status:'unverified',reason:'Confirm official project region, building use, assembly exposure and applicable permit-date edition; prescribed envelope U-values must be obtained from the adopted tables. Current screening U-values are illustrative, not Korean compliance values.'});
  result.push(energyCodeZone(location,design));
  return result;
 }

return {defs,parseHeader,parseCompanion,importStation,match,compare,parseZoneText,referenceZone,isCalifornia,coordinateKey,californiaRecord,lookupCalifornia,jurisdictionRows,isUS,ieccRecord,lookupIECC,thermalScreen,moistureScreen,energyCodeZone};
});