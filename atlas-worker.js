/* Dedicated catalogue and archive worker. One active archive; no persistent file cache. */
importScripts('atlas-core.js?v=4','epw-upload.js?v=2.9.8','remote-weather-zip.js?v=3');
let stations=[],byId=new Map(),catalogAbort=null,archiveAbort=null,archiveSeq=0;
async function request(relay,route,params,signal,max,token){
 const url=new URL(route,relay);for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 const res=await fetch(url,{signal:AbortSignal.any?AbortSignal.any([signal,AbortSignal.timeout(35000)]):signal,cache:'no-store',credentials:'omit',headers:{Authorization:'Bearer '+token}});if(!res.ok)throw Error('Weather service HTTP '+res.status);
 if(Number(res.headers.get('content-length'))>max)throw Error('Weather service response exceeds limit');
 if(!res.body)throw Error('No response body');
 const reader=res.body.getReader(),chunks=[];let count=0;try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>max)throw Error('Weather response exceeds size limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return new Blob(chunks);
}
self.onmessage=async({data:m})=>{
 try{
 if(m.type==='snapshot'){
  const res=await fetch('atlas-data/stations.json',{cache:'default',credentials:'same-origin',signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('Station index unavailable (HTTP '+res.status+')');if(Number(res.headers.get('content-length'))>24*1024*1024)throw Error('Station index exceeds limit');const raw=await res.text();if(raw.length>24*1024*1024)throw Error('Station index exceeds limit');const snapshot=JSON.parse(raw);stations=KQAtlasCore.fromSnapshot(snapshot);byId=new Map(stations.map(s=>[s.id,s]));postMessage({type:'ready',count:stations.length,failed:0,total:snapshot.catalogues.length,features:KQAtlasCore.features(stations),counts:KQAtlasCore.regionCounts(stations),generatedAt:snapshot.generatedAt,snapshot:true});
 }else if(m.type==='localCatalog'){
  let rows=[];for(const file of m.files){if(file.size>24*1024*1024)throw Error('Catalogue exceeds 24 MiB per file');const batch=KQAtlasCore.parseKML(await file.text());if(rows.length+batch.length>150000)throw Error('Catalogue limit reached');for(const row of batch)rows.push(row);}
  stations=KQAtlasCore.merge(rows);rows=[];byId=new Map(stations.map(s=>[s.id,s]));if(!stations.length)throw Error('No compatible station links in supplied catalogues');
  postMessage({type:'ready',count:stations.length,failed:0,total:m.files.length,features:KQAtlasCore.features(stations),counts:KQAtlasCore.regionCounts(stations),local:true});
 }else if(m.type==='init'){
  catalogAbort?.abort();catalogAbort=new AbortController();const ctl=catalogAbort;
  const page=await request(m.relay,'/catalogs',{},ctl.signal,2*1024*1024,m.token);
  const names=KQAtlasCore.catalogNames(await page.text()).filter(n=>/^Region[1-7]_.*TMYx/i.test(n));if(!names.length)throw Error('No compatible catalogue links found');
  let rows=[],failed=0,preview=false;
  for(let i=0;i<names.length;i++){
   try{const kml=await request(m.relay,'/kml',{file:names[i]},ctl.signal,24*1024*1024,m.token);const batch=KQAtlasCore.parseKML(await kml.text());if(!batch.length)throw Error('Empty catalogue');if(rows.length+batch.length>150000)throw Error('Catalogue limit reached');for(const row of batch)rows.push(row);}
   catch(e){if(ctl.signal.aborted)return;failed++;}
   postMessage({type:'progress',done:i+1,total:names.length,failed});
   if(!preview&&rows.length&&i+1<names.length){stations=KQAtlasCore.merge(rows);byId=new Map(stations.map(s=>[s.id,s]));preview=true;postMessage({type:'ready',partial:true,count:stations.length,failed,total:names.length,features:KQAtlasCore.features(stations),counts:KQAtlasCore.regionCounts(stations)});}
  }
  stations=KQAtlasCore.merge(rows);rows=[];byId=new Map(stations.map(s=>[s.id,s]));
  if(!stations.length)throw Error('No usable stations returned');
  postMessage({type:'ready',count:stations.length,failed,total:names.length,features:KQAtlasCore.features(stations),counts:KQAtlasCore.regionCounts(stations)});
 }else if(m.type==='search')postMessage({type:'results',seq:m.seq,items:KQAtlasCore.search(stations,m.query)});
 else if(m.type==='nearest')postMessage({type:'results',seq:m.seq,items:KQAtlasCore.nearest(stations,m.lat,m.lon)});
 else if(m.type==='station'){const s=byId.get(m.id);if(s)postMessage({type:'station',station:s,seq:m.seq});}
 else if(m.type==='cancel'){++archiveSeq;archiveAbort?.abort();}
 else if(m.type==='archive'||m.type==='localArchive'){
  archiveAbort?.abort();const n=++archiveSeq;archiveAbort=new AbortController();
  const station=byId.get(m.id),variant=station?.variants.find(v=>v.path===m.path);if(!variant)throw Error('Select an available station dataset first');
  const local=m.type==='localArchive';let result;
  if(local){const file=m.file;if(!file||file.size>32*1024*1024||!/\.(epw|zip)$/i.test(file.name))throw Error('Select a local ZIP or EPW (maximum 32 MiB).');result=/\.zip$/i.test(file.name)?await readEpwArchive(file):{content:await readEpwFile(file),filename:file.name,companions:[]};}
  else {
   const signal=archiveAbort.signal;const get=async(range,tag)=>{const url=new URL('/archive',m.relay);url.searchParams.set('path',variant.path);const headers={Authorization:'Bearer '+m.token};if(range)headers.Range=range;if(tag)headers['If-Range']=tag;return fetch(url,{signal:AbortSignal.any?AbortSignal.any([signal,AbortSignal.timeout(35000)]):signal,cache:'no-store',credentials:'omit',headers});};
   result=await KQRemoteZip.read(get,{signal,validate:r=>KQAtlasCore.validateSelectedArchive(station,variant,r.filename,r.content),onProgress:message=>{if(n===archiveSeq)postMessage({type:'archiveProgress',request:m.request,message});}});
  }
  const {content,filename,companions,mode,transferred,archiveBytes}=result;
  if(n!==archiveSeq)return;
  KQAtlasCore.validateSelectedArchive(station,variant,filename,content);
  postMessage({type:'weather',content,filename,companions,source:variant.path,local,mode,transferred,archiveBytes,request:m.request});
 }
 }catch(e){if(e.name==='AbortError')return;postMessage({type:'error',operation:m.type,request:m.request,message:e.message||String(e),status:e.status,retryAfter:e.retryAfter});}
};
