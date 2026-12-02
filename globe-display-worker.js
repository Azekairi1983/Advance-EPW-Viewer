/* Presentation only: display public station metadata on the landing globe. No weather analysis, retrieval, search or engineering calculations. */
'use strict';
let rows=[];
self.onmessage=async({data:m})=>{
 try{
  if(m.type==='snapshot'){
   const r=await fetch('atlas-data/stations.json',{credentials:'same-origin',signal:AbortSignal.timeout(30000)});
   if(!r.ok)throw Error('Station catalogue unavailable');
   const s=await r.json();
   if(s.version!==1||!Array.isArray(s.stations)||s.stations.length>150000)throw Error('Invalid display data');
   const counts=Array(8).fill(0),features=[];
   rows=s.stations;
   for(let id=0;id<rows.length;id++){
    const a=rows[id];
    if(!Array.isArray(a)||!Number.isFinite(a[1])||!Number.isFinite(a[2])||Math.abs(a[1])>90||Math.abs(a[2])>180||!Array.isArray(a[5]))continue;
    const region=Number(String(a[5][0]||'').match(/^\/WMO_Region_([1-7])_/i)?.[1]||0);
    counts[region]++;
    features.push({type:'Feature',geometry:{type:'Point',coordinates:[a[2],a[1]]},properties:{id,region}});
   }
   postMessage({type:'ready',count:features.length,counts,features:{type:'FeatureCollection',features}});
  }else if(m.type==='station'){
   const a=rows[Number(m.id)];
   if(a)postMessage({type:'station',seq:m.seq,station:{name:String(a[0]),station:String(a[3]||''),country:String(a[4]||''),variants:Array(a[5].length).fill(null),rowId:Number(m.id)}});
  }
 }catch(e){postMessage({type:'error',message:e.message||'Display data unavailable'});}
};
