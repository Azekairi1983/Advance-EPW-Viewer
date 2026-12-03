/* Presentation only: public station metadata. No EPW downloads or engineering analysis. */
'use strict';
importScripts('homepage-climate.js?v=2');
const {validRecord,valueOf,modes}=self.KQClimateMetadata;
let rows=[],properties=[],enriched=false;
async function metadata(){
 try{
  const res=await fetch('atlas-data/climate-metadata.json',{credentials:'same-origin',signal:AbortSignal.timeout(10000)});
  if(!res.ok)return new Map();const d=await res.json();
  if(d.version!==1||!Array.isArray(d.records)||d.records.length>150000)return new Map();
  const map=new Map();for(const row of d.records){const v=validRecord(row);if(!v)continue;if(map.has(v.archive)){map.set(v.archive,null);continue;}map.set(v.archive,v);}return map;
 }catch{return new Map();}
}
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='snapshot'||m.type==='enrich'){
   if(m.type==='enrich'&&(!rows.length||enriched))return;
   if(m.type==='enrich')enriched=true;
   const records=m.type==='enrich'?await metadata():new Map();
   let s={version:1,stations:rows};if(m.type==='snapshot'){const r=await fetch('atlas-data/stations.json',{credentials:'same-origin',signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error('Station catalogue unavailable');s=await r.json();}else enriched=true;
   if(s.version!==1||!Array.isArray(s.stations)||s.stations.length>150000)throw Error('Invalid display data');
   const counts=Array(8).fill(0),features=[],coverage={};rows=s.stations;properties=[];
   for(let id=0;id<rows.length;id++){
    const a=rows[id];if(!Array.isArray(a)||!Number.isFinite(a[1])||!Number.isFinite(a[2])||Math.abs(a[1])>90||Math.abs(a[2])>180||!Array.isArray(a[5]))continue;
    const region=Number(String(a[5][0]||'').match(/^\/WMO_Region_([1-7])_/i)?.[1]||0);
    counts[region]++;
    // Never combine climate fields across different dataset periods. Prefer the latest known TMYx period.
    const end=p=>Number(String(p).match(/(?:19|20)\d{2}-((?:19|20)\d{2})\.zip$/)?.[1]||0);const paths=[...a[5]].sort((a,b)=>end(b)-end(a)||String(a).localeCompare(String(b))),match=paths.map(p=>records.get(p)).find(Boolean);
    const props={id,region,datasets:a[5].length,...(match||{})};properties[id]=props;
    for(const k of Object.keys(modes).filter(k=>k!=='coordinates'))if(valueOf(k,props)!==null)coverage[k]=(coverage[k]||0)+1;
    features.push({type:'Feature',geometry:{type:'Point',coordinates:[a[2],a[1]]},properties:props});
   }
   postMessage({type:'ready',count:features.length,counts,coverage,features:{type:'FeatureCollection',features}});
  }else if(m.type==='station'){
   const a=rows[Number(m.id)];if(a)postMessage({type:'station',seq:m.seq,station:{name:String(a[0]),station:String(a[3]||''),country:String(a[4]||''),variants:Array(a[5].length).fill(null),rowId:Number(m.id),climate:properties[Number(m.id)]||{}}});
  }
 }catch(e){postMessage({type:'error',message:e.message||'Display data unavailable'});}
};
