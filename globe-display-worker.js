/* Presentation only: public station metadata. No EPW downloads or engineering analysis. */
'use strict';
importScripts('homepage-climate.js?v=power2024');
const {validRecord,valueOf,modes}=self.KQClimateMetadata;
let rows=[],properties=[],enriched=false,snapshotBytes=null,globalRanges={},observed=new Map(),thermalZones=new Map(),observedTemperatures=new Map(),power=new Map();
async function metadata(){
 try{
  const res=await fetch('atlas-data/climate-metadata.json?v=20261203contrast',{credentials:'same-origin',cache:'reload',signal:AbortSignal.timeout(20000)});
  if(!res.ok)return new Map();const d=await res.json();
  if(d.version===2){
   if(!snapshotBytes||!Array.isArray(d.files)||d.files.length>20||d.snapshotCount!==rows.length||!Array.isArray(d.sources))throw Error('Climate snapshot mismatch');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',snapshotBytes)),x=>x.toString(16).padStart(2,'0')).join('');if(digest!==d.snapshotSha256)throw Error('Climate snapshot checksum mismatch');
   const chunks=await Promise.all(d.files.map(async f=>{if(!/^part-\d{2}\.json$/.test(f.name))throw Error('Invalid shard');const r=await fetch('atlas-data/climate-factual/'+f.name+'?v=20261203contrast',{credentials:'same-origin',cache:'reload',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Climate shard unavailable');const a=await r.json();if(!Array.isArray(a)||a.length!==f.count)throw Error('Climate shard mismatch');return a;}));
   const seen=new Set(),map=new Map();for(const a of chunks.flat()){if(!Array.isArray(a)||a.length!==10||!Number.isInteger(a[0])||seen.has(a[0])||!Number.isInteger(a[1])||!Number.isInteger(a[2]))throw Error('Invalid climate record');seen.add(a[0]);const archive=rows[a[0]]?.[5]?.[a[1]],source=d.sources[a[2]];const v=validRecord({archive,source,elevation:a[3],hdd:a[4],cdd:a[5],hddBaseC:18,cddBaseC:10,standardPressure:a[6],standardDensity:a[7],maxDaylight:a[8],minDaylight:a[9]});if(!v||map.has(archive))throw Error('Invalid climate identity');map.set(archive,v);}
   if(map.size!==d.count)throw Error('Incomplete climate payload');globalRanges=d.ranges||{};try{await loadObserved(digest);}catch(e){postMessage({type:'metadata-error',message:'NOAA: '+e.message});}try{await loadThermal(digest);}catch(e){postMessage({type:'metadata-error',message:'Thermal zones: '+e.message});}try{await loadTemperatures(digest);}catch(e){postMessage({type:'metadata-error',message:'NOAA temperatures: '+e.message});}try{await loadPower(digest);}catch(e){postMessage({type:'metadata-error',message:'NASA POWER: '+e.message});}snapshotBytes=null;return map;
  }
  if(d.version!==1||!Array.isArray(d.records)||d.records.length>150000)return new Map();
  const map=new Map();for(const row of d.records){const v=validRecord(row);if(!v)continue;if(map.has(v.archive)){map.set(v.archive,null);continue;}map.set(v.archive,v);}return map;
 }catch(e){postMessage({type:'metadata-error',message:e.message||'Climate data request failed'});return new Map();}
}

async function readNoaa(name,digest){
 const res=await fetch('atlas-data/'+name+'.json?v=full1',{credentials:'same-origin',cache:'reload',signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error('NOAA catalogue unavailable');const d=await res.json();
 if(d.year!==2024||d.snapshotSha256!==digest)throw Error('NOAA snapshot mismatch');
 if(d.version===1)return d;
 if(d.version!==2||!Number.isInteger(d.count)||d.count<1||d.count>rows.length||!Number.isInteger(d.attempted)||d.attempted<d.count||d.attempted>rows.length||!Array.isArray(d.files)||d.files.length<1||d.files.length>42)throw Error('Invalid NOAA manifest');
 const names=new Set(),records=[];
 for(let i=0;i<d.files.length;i+=4){
  const chunks=await Promise.all(d.files.slice(i,i+4).map(async f=>{
   if(!f||typeof f.name!=='string'||!f.name.startsWith(name+'-')||!/^\d{2}\.json$/.test(f.name.slice(name.length+1))||names.has(f.name)||!Number.isInteger(f.count)||f.count<1||f.count>500||!/^[a-f0-9]{64}$/.test(f.sha256))throw Error('Invalid NOAA shard');names.add(f.name);
   const r=await fetch('atlas-data/noaa-full/'+f.name+'?sha='+f.sha256,{credentials:'same-origin',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('NOAA shard unavailable');const b=await r.arrayBuffer(),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==f.sha256)throw Error('NOAA shard checksum mismatch');const a=JSON.parse(new TextDecoder().decode(b));if(!Array.isArray(a)||a.length!==f.count)throw Error('NOAA shard count mismatch');return a;
  }));for(const a of chunks)records.push(...a);
 }
 if(records.length!==d.count)throw Error('Incomplete NOAA catalogue');return {...d,version:1,records};
}
async function loadTemperatures(digest){
 const d=await readNoaa('noaa-2024-temperatures',digest);
 if(d.version!==1||d.year!==2024||d.snapshotSha256!==digest||!Array.isArray(d.records)||d.records.length>rows.length)throw Error('Temperature snapshot mismatch');
 const keys=['obsCold','obsHot','obsTemperatureRange'],next=new Map();
 for(const r of d.records){if(!Number.isInteger(r.id)||!rows[r.id]||next.has(r.id)||!/^\d{11}$/.test(r.noaa)||String(rows[r.id][3]).trim()!==r.noaa.slice(0,6)||!Number.isInteger(r.temperatureHours)||r.temperatureHours<6500||r.temperatureHours>8784||!Array.isArray(r.temperatures)||r.temperatures.length!==3||r.temperatures.some(v=>!Number.isFinite(v))||r.temperatures[0]<-80||r.temperatures[1]>65||r.temperatures[1]<r.temperatures[0]||Math.abs(r.temperatures[1]-r.temperatures[0]-r.temperatures[2])>.001)throw Error('Invalid temperature record');next.set(r.id,Object.fromEntries(keys.map((k,i)=>[k,r.temperatures[i]])));}
 for(const k of keys){const r=d.ranges?.[k];if(!r||r.count!==next.size||!Number.isFinite(r.min)||!Number.isFinite(r.max)||!Array.isArray(r.colorBreaks)||r.colorBreaks.length!==4)throw Error('Invalid temperature range');}
 observedTemperatures=next;Object.assign(globalRanges,d.ranges);
}
async function loadThermal(digest){
 const res=await fetch('atlas-data/thermal-zones.json?v=1',{credentials:'same-origin',signal:AbortSignal.timeout(20000)});if(!res.ok)throw Error('Thermal zone catalogue unavailable');const d=await res.json();if(d.version!==1||d.snapshotSha256!==digest||!Array.isArray(d.records)||d.count!==d.records.length||d.count>rows.length)throw Error('Thermal zone snapshot mismatch');
 const next=new Map(),counts=Array(9).fill(0);for(const a of d.records){if(!Array.isArray(a)||a.length!==2||!Number.isInteger(a[0])||!rows[a[0]]||next.has(a[0])||!Number.isInteger(a[1])||a[1]<0||a[1]>8)throw Error('Invalid thermal zone');next.set(a[0],a[1]);counts[a[1]]++;}
 if(JSON.stringify(counts)!==JSON.stringify(d.counts))throw Error('Thermal zone counts mismatch');thermalZones=next;globalRanges.thermalZone={min:0,max:8,count:next.size};
}
async function loadObserved(digest){
 const d=await readNoaa('noaa-2024',digest);
 if(d.version!==1||d.year!==2024||d.snapshotSha256!==digest||!Array.isArray(d.records)||d.records.length>rows.length)throw Error('Observation identity mismatch');
 const keys=['obsWetBulb','obsRH','obsHumidityRatio','obsDewPoint','obsEnthalpy','obsMoistDensity'];const limits=[[-80,65],[0,100],[0,100],[-80,65],[-100,300],[.2,2]];
 const next=new Map();
 for(const r of d.records){if(!Number.isInteger(r.id)||!rows[r.id]||next.has(r.id)||!/^\d{11}$/.test(r.noaa)||String(rows[r.id][3]).trim()!==r.noaa.slice(0,6)||!Number.isInteger(r.validHours)||r.validHours<5000||r.validHours>8784||!/^2024-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(r.observation)||!Array.isArray(r.values)||r.values.length!==keys.length||r.values.some((v,i)=>!Number.isFinite(v)||v<limits[i][0]||v>limits[i][1]))throw Error('Invalid observed station');next.set(r.id,{...Object.fromEntries(keys.map((k,i)=>[k,r.values[i]])),noaaObservation:r.observation,noaaStation:r.noaa});}
 for(const k of keys){const r=d.ranges?.[k];if(!r||r.count!==next.size||!Number.isFinite(r.min)||!Number.isFinite(r.max)||!Array.isArray(r.colorBreaks)||r.colorBreaks.length!==4)throw Error('Invalid observed range');}
 observed=next;Object.assign(globalRanges,d.ranges);
}
const temperatureKeys=['obsCold','obsHot','obsTemperatureRange'];
const moistureKeys=['obsWetBulb','obsRH','obsHumidityRatio','obsDewPoint','obsEnthalpy','obsMoistDensity'];
const temperatureLimits=[[-80,65],[-80,65],[0,145]];
const moistureLimits=[[-80,65],[0,100],[0,100],[-80,65],[-100,300],[.2,2]];
const validTuple=(values,limits)=>values===null||Array.isArray(values)&&values.length===limits.length
 &&values.every((value,i)=>Number.isFinite(value)&&value>=limits[i][0]&&value<=limits[i][1]);
async function loadPower(digest){
 const res=await fetch('atlas-data/nasa-power-2024.json?v=1',{credentials:'same-origin',signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('NASA POWER catalogue unavailable');
 const manifest=await res.json();
 if(manifest.version!==1||manifest.year!==2024||manifest.snapshotSha256!==digest||
    manifest.count!==rows.length||!Array.isArray(manifest.files)||!manifest.files.length||manifest.files.length>42)
  throw Error('NASA POWER snapshot mismatch');
 const next=new Map(),seen=new Set(),names=new Set();
 await Promise.all(manifest.files.map(async file=>{
  if(!/^part-\d{2}\.json$/.test(file.name)||names.has(file.name)||!/^[a-f0-9]{64}$/.test(file.sha256))throw Error('Invalid NASA POWER shard');
  names.add(file.name);
  const shard=await fetch('atlas-data/nasa-power/'+file.name+'?sha='+file.sha256,{credentials:'same-origin',signal:AbortSignal.timeout(30000)});
  if(!shard.ok)throw Error('NASA POWER shard unavailable');
  const bytes=await shard.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(hash!==file.sha256)throw Error('NASA POWER shard checksum mismatch');
  const records=JSON.parse(new TextDecoder().decode(bytes));
  if(!Array.isArray(records)||records.length!==file.count)throw Error('NASA POWER shard count mismatch');
  for(const record of records){
   if(!Array.isArray(record)||record.length!==3)throw Error('Invalid NASA POWER record');
   const [id,t,h]=record;
   if(!Number.isInteger(id)||!rows[id]||seen.has(id)||!validTuple(t,temperatureLimits)||!validTuple(h,moistureLimits)
      ||t&&Math.abs(t[1]-t[0]-t[2])>.011)throw Error('Invalid NASA POWER record values');
   seen.add(id);
   const values={};
   if(t&&!observedTemperatures.has(id)){
    for(let i=0;i<t.length;i++)values[temperatureKeys[i]]=t[i];
    values.temperatureSource='NASA POWER/MERRA-2 2024 gridded estimate';
   }
   if(h&&!observed.has(id)){
    for(let i=0;i<h.length;i++)values[moistureKeys[i]]=h[i];
    values.moistureSource='NASA POWER/MERRA-2 2024 gridded estimate';
   }
   next.set(id,values);
  }
 }));
 if(seen.size!==manifest.count)throw Error('Incomplete NASA POWER catalogue');
 for(const key of [...temperatureKeys,...moistureKeys]){
  const measured=temperatureKeys.includes(key)?observedTemperatures:observed;
  const values=[...next.values(),...measured.values()].map(record=>record[key]).filter(Number.isFinite).sort((a,b)=>a-b);
  if(values.length)globalRanges[key]={min:values[0],max:values.at(-1),count:values.length,
    colorBreaks:[.2,.4,.6,.8].map(p=>values[Math.floor(p*(values.length-1))])};
 }
 power=next;
}
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='snapshot'||m.type==='enrich'){
   if(m.type==='enrich'&&(!rows.length||enriched))return;
   if(m.type==='enrich')enriched=true;
   const records=m.type==='enrich'?await metadata():new Map();
   let s={version:1,stations:rows};if(m.type==='snapshot'){const r=await fetch('atlas-data/stations.json?v=20261203contrast',{credentials:'same-origin',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Station catalogue unavailable');if(typeof r.arrayBuffer==='function'){snapshotBytes=await r.arrayBuffer();s=JSON.parse(new TextDecoder().decode(snapshotBytes));}else s=await r.json();}else enriched=true;
   if(s.version!==1||!Array.isArray(s.stations)||s.stations.length>150000)throw Error('Invalid display data');
   const counts=Array(8).fill(0),features=[],coverage={};rows=s.stations;properties=[];
   for(let id=0;id<rows.length;id++){
    const a=rows[id];if(!Array.isArray(a)||!Number.isFinite(a[1])||!Number.isFinite(a[2])||Math.abs(a[1])>90||Math.abs(a[2])>180||!Array.isArray(a[5]))continue;
    const region=Number(String(a[5][0]||'').match(/^\/WMO_Region_([1-7])_/i)?.[1]||0);
    counts[region]++;
    // Never combine climate fields across different dataset periods. Prefer the latest known TMYx period.
    const end=p=>Number(String(p).match(/(?:19|20)\d{2}-((?:19|20)\d{2})\.zip$/)?.[1]||0);const paths=[...a[5]].sort((a,b)=>end(b)-end(a)||String(a).localeCompare(String(b))),match=paths.map(p=>records.get(p)).find(Boolean);
    const props={id,region,datasets:a[5].length,...(match||{}),...(power.get(id)||{}),...(observed.get(id)||{}),...(thermalZones.has(id)?{thermalZone:thermalZones.get(id)}:{}),...(observedTemperatures.get(id)||{})};properties[id]=props;
    for(const k of Object.keys(modes).filter(k=>k!=='coordinates'))if(valueOf(k,props)!==null)coverage[k]=(coverage[k]||0)+1;
    features.push({type:'Feature',geometry:{type:'Point',coordinates:[a[2],a[1]]},properties:props});
   }
   postMessage({type:'ready',count:features.length,counts,coverage,ranges:globalRanges,features:{type:'FeatureCollection',features}});
  }else if(m.type==='station'){
   const a=rows[Number(m.id)];if(a)postMessage({type:'station',seq:m.seq,station:{name:String(a[0]),station:String(a[3]||''),country:String(a[4]||''),variants:Array(a[5].length).fill(null),rowId:Number(m.id),climate:properties[Number(m.id)]||{}}});
  }
 }catch(e){postMessage({type:'error',message:e.message||'Display data unavailable'});}
};
