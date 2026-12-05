/* Dedicated snapshot/local catalogue and archive worker. One active archive; no persistent file cache. */
importScripts('atlas-core.js?v=original-validation-20261201','epw-upload.js?v=2.9.8','remote-weather-zip.js?v=bounded-retrieval-20261205');
let stations=[],byId=new Map(),archiveAbort=null,archiveSeq=0;
self.onmessage=async({data:m})=>{
 let requestSeq=null,requestSignal=null;
 try{
 if(m.type==='snapshot'){
  const res=await fetch('../atlas-data/stations.json',{cache:'default',credentials:'same-origin',signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('Station index unavailable (HTTP '+res.status+')');if(Number(res.headers.get('content-length'))>24*1024*1024)throw Error('Station index exceeds limit');const raw=await res.text();if(raw.length>24*1024*1024)throw Error('Station index exceeds limit');const snapshot=JSON.parse(raw);stations=KQAtlasCore.fromSnapshot(snapshot);byId=new Map(stations.map(s=>[s.id,s]));postMessage({type:'ready',count:stations.length,failed:0,total:snapshot.catalogues.length,features:KQAtlasCore.features(stations),counts:KQAtlasCore.regionCounts(stations),generatedAt:snapshot.generatedAt,snapshot:true});
 }else if(m.type==='localCatalog'){
  let rows=[];for(const file of m.files){if(file.size>24*1024*1024)throw Error('Catalogue exceeds 24 MiB per file');const batch=KQAtlasCore.parseKML(await file.text());if(rows.length+batch.length>150000)throw Error('Catalogue limit reached');for(const row of batch)rows.push(row);}
  stations=KQAtlasCore.merge(rows);rows=[];byId=new Map(stations.map(s=>[s.id,s]));if(!stations.length)throw Error('No compatible station links in supplied catalogues');
  postMessage({type:'ready',count:stations.length,failed:0,total:m.files.length,features:KQAtlasCore.features(stations),counts:KQAtlasCore.regionCounts(stations),local:true});
 }else if(m.type==='search')postMessage({type:'results',seq:m.seq,items:KQAtlasCore.search(stations,m.query)});
 else if(m.type==='nearest')postMessage({type:'results',seq:m.seq,items:KQAtlasCore.nearest(stations,m.lat,m.lon)});
 else if(m.type==='station'){const s=byId.get(m.id);if(s)postMessage({type:'station',station:s,seq:m.seq});}
 else if(m.type==='cancel'){++archiveSeq;archiveAbort?.abort();}
 else if(m.type==='archive'||m.type==='localArchive'){
  archiveAbort?.abort();const n=++archiveSeq;archiveAbort=new AbortController();requestSeq=n;requestSignal=archiveAbort.signal;
  const station=byId.get(m.id),variant=station?.variants.find(v=>v.path===m.path);if(!variant)throw Error('Select an available station dataset first');
  const local=m.type==='localArchive';let result;
  if(local){const file=m.file;if(!file||file.size>32*1024*1024||!/\.(epw|zip)$/i.test(file.name))throw Error('Select a local ZIP or EPW (maximum 32 MiB).');result=/\.zip$/i.test(file.name)?await readEpwArchive(file):{content:await readEpwFile(file),filename:file.name,companions:[]};}
  else {
   const signal=archiveAbort.signal;const get=async(range,tag)=>{const url=new URL('/archive',m.relay);url.searchParams.set('path',variant.path);const headers={Authorization:'Bearer '+m.token};if(range)headers.Range=range;if(tag)headers['If-Range']=tag;
    // Bound headers AND body reads, including browsers without AbortSignal.any.
    const ctl=new AbortController(),cancel=()=>ctl.abort(signal.reason),timer=setTimeout(()=>ctl.abort(new DOMException('Weather request timed out','TimeoutError')),35000);
    if(signal.aborted)cancel();else signal.addEventListener('abort',cancel,{once:true});
    const cleanup=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);};
    try{const res=await fetch(url,{signal:ctl.signal,cache:'no-store',credentials:'omit',headers});const body=res.body;
     if(!body){cleanup();return res;}
     const reader=body.getReader();const stream=new ReadableStream({async pull(c){try{const {done,value}=await reader.read();if(done){cleanup();c.close();}else c.enqueue(value);}catch(e){cleanup();c.error(ctl.signal.reason?.name==='TimeoutError'?ctl.signal.reason:e);}},async cancel(reason){cleanup();await reader.cancel(reason).catch(()=>{});}});
     return new Response(stream,{status:res.status,statusText:res.statusText,headers:res.headers});
    }catch(e){cleanup();throw ctl.signal.reason?.name==='TimeoutError'?ctl.signal.reason:e;}
   };
   result=await KQRemoteZip.read(get,{signal,validate:r=>KQAtlasCore.validateSelectedArchive(station,variant,r.filename,r.content),onProgress:message=>{if(n===archiveSeq)postMessage({type:'archiveProgress',request:m.request,message});}});
  }
  const {content,filename,companions,mode,transferred,archiveBytes}=result;
  if(n!==archiveSeq)return;
  KQAtlasCore.validateSelectedArchive(station,variant,filename,content);
  postMessage({type:'weather',content,filename,companions,source:variant.path,local,mode,transferred,archiveBytes,request:m.request});
 }
 }catch(e){if(requestSeq!==null&&(requestSeq!==archiveSeq||requestSignal.aborted))return;postMessage({type:'error',operation:m.type,request:m.request,message:e.message||String(e),status:e.status,retryAfter:e.retryAfter});}
};
