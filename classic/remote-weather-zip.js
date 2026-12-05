/* Range-first ZIP reader; no filesystem, archive cache or user download.
 * Only EPW data are decompressed. Other engineering file names/sizes are inventoried. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KQRemoteZip=api;})(globalThis,function(){
'use strict';
const MAX=32*1024*1024,TAIL=65557,DIRMAX=2*1024*1024;
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const decode=b=>new TextDecoder().decode(b);
const fail=m=>{throw Error(m);};
async function bytes(res,max){
 if(!res.body)fail('Empty weather response');const reader=res.body.getReader(),chunks=[];let n=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max)fail('Weather response exceeds limit');chunks.push(value);}}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 const b=new Uint8Array(n);let p=0;for(const c of chunks){b.set(c,p);p+=c.length;}return b;
}
function directoryEnd(tail,total){
 const v=view(tail);let p=-1;
 for(let i=tail.length-22;i>=0;i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===tail.length){p=i;break;}
 if(p<0)fail('Invalid ZIP directory');
 const count=v.getUint16(p+10,true),size=v.getUint32(p+12,true),offset=v.getUint32(p+16,true);
 if(v.getUint16(p+4,true)||v.getUint16(p+6,true)||v.getUint16(p+8,true)!==count||count===65535||count>1024||size>DIRMAX||offset+size>total-tail.length+p)fail('Unsupported ZIP directory');
 return {count,size,offset};
}
function entries(b,d){
 const v=view(b),out=[];let p=0;
 for(let i=0;i<d.count;i++){
  if(p+46>b.length||v.getUint32(p,true)!==0x02014b50)fail('Invalid ZIP directory entry');
  const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),packed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),n=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),offset=v.getUint32(p+42,true);
  if(p+46+n+extra+comment>b.length)fail('Truncated ZIP directory entry');
  const name=decode(b.subarray(p+46,p+46+n));if(/\.(epw|ddy|stat|rain|wea)$/i.test(name)&&!name.startsWith('__MACOSX/'))out.push({flags,method,crc,packed,size,offset,name});
  p+=46+n+extra+comment;
 }
 const epws=out.filter(e=>/\.epw$/i.test(e.name));if(epws.length!==1)fail('Expected exactly one EPW in selected archive');
 const e=epws[0];if(e.flags&1||![0,8].includes(e.method)||e.size>MAX||!e.packed||e.packed>MAX||e.offset+30+e.packed>d.offset)fail('Unsupported EPW member');
 return {e,companions:out.filter(x=>x!==e).map(x=>({name:x.name.split(/[\\/]/).pop(),bytes:x.size}))};
}
const crcTable=Uint32Array.from({length:256},(_,i)=>{for(let k=0;k<8;k++)i=(i>>>1)^((i&1)?0xedb88320:0);return i;});function crc32(b){let crc=0xffffffff;for(const x of b)crc=(crc>>>8)^crcTable[(crc^x)&255];return (crc^0xffffffff)>>>0;}
async function inflate(e,packed,companions){
 if(packed.length!==e.packed)fail('ZIP member length mismatch');
 const raw=e.method===0?packed:await bytes(new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw'))),e.size);
 if(raw.length!==e.size||crc32(raw)!==e.crc)fail('ZIP member checksum mismatch');
 const content=decode(raw).replace(/^\uFEFF/,'').trimStart();if(!/^LOCATION\s*,/i.test(content))fail('Invalid EPW header');
 return {content,filename:e.name.split(/[\\/]/).pop(),companions};
}
function localStart(b,e){
 const v=view(b);if(b.length<30||v.getUint32(0,true)!==0x04034b50||v.getUint16(8,true)!==e.method||v.getUint16(6,true)&1)fail('Invalid local ZIP member header');
 return e.offset+30+v.getUint16(26,true)+v.getUint16(28,true);
}
async function full(b){
 const d=directoryEnd(b.subarray(Math.max(0,b.length-TAIL)),b.length),{e,companions}=entries(b.subarray(d.offset,d.offset+d.size),d),start=localStart(b.subarray(e.offset,e.offset+30),e);
 if(start+e.packed>d.offset)fail('Truncated EPW member');return inflate(e,b.subarray(start,start+e.packed),companions);
}
// get(range,validator) returns a standard Fetch Response. One strong ETag or Last-Modified
// binds all range responses to the same archive. A 200 is reused, never downloaded twice.
async function read(get,{signal,onProgress=()=>{},retryDelay=750,validate=()=>{}}={}){
 let transferred=0,total=0,validator=null,tail=null,tailOffset=0,fullStarted=false;
 const terminal=e=>[400,401,403,404,405,410,413,429].includes(e.status)||e.name==='AbortError';
 const retryable=e=>e instanceof TypeError||e.name==='TimeoutError'||[408,500,502,503,504].includes(e.status);
 const pause=async()=>{check();await new Promise((resolve,reject)=>{const stop=()=>{clearTimeout(timer);signal?.removeEventListener('abort',stop);reject(new DOMException('Cancelled','AbortError'));};const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},retryDelay);signal?.addEventListener('abort',stop,{once:true});});check();};
 const check=()=>{if(signal?.aborted)throw new DOMException('Cancelled','AbortError');};
 async function once(range,tag){
  check();const res=await get(range,tag);check();
  if(res.status===416&&range){await res.body?.cancel().catch(()=>{});return {unsupported:true};}if(res.status!==200&&res.status!==206){await res.body?.cancel().catch(()=>{});const code=res.headers.get('X-Weather-Error')||'';const detail=/^(?:relay-[a-z-]+|upstream-http-\d{3}|upstream-rate-limit|provider-[a-z-]+)$/.test(code)?' ('+code+')':'';const e=Error('Weather HTTP '+res.status+detail);e.status=res.status;const after=res.headers.get('Retry-After');e.retryAfter=after&&/^\d+$/.test(after)?Number(after):after?Math.ceil((Date.parse(after)-Date.now())/1000):60;throw e;}
  const b=await bytes(res,MAX);transferred+=b.length;check();
  if(res.status===200)return {full:b};
  const m=res.headers.get('content-range')?.match(/^bytes (\d+)-(\d+)\/(\d+)$/i);
  if(!m)return {unsupported:true};
  const [start,end,length]=m.slice(1).map(Number);
  if(!Number.isSafeInteger(length)||length>MAX||start<0||end<start||end>=length||end-start+1!==b.length||total&&total!==length)fail('Invalid provider range');
  total=length;
  const expected=range.startsWith('bytes=-')?[Math.max(0,length-Number(range.slice(7))),length-1]:range.slice(6).split('-').map(Number);
  if(start!==expected[0]||end!==expected[1])fail('Unexpected provider byte range');
  const etag=res.headers.get('etag'),modified=res.headers.get('last-modified'),current=etag&&!etag.startsWith('W/')?etag:modified;
  if(validator&&current!==validator)fail('Provider archive changed during retrieval');validator=current;
  return {b,start,end};
 }
 async function request(range,tag){try{return await once(range,tag);}catch(e){check();if(!retryable(e))throw e;/* A failed partial connection must not delay a complete ZIP fallback by another range attempt. */if(range&&(e instanceof TypeError||e.name==='TimeoutError'||[408,504].includes(e.status)))throw e;onProgress('Temporary connection failure; retrying selected weather request…');await pause();return once(range,tag);}}
 async function finishFull(b){fullStarted=true;onProgress('Temporary archive received; extracting selected EPW in memory…');const result=await full(b);check();validate(result);return {...result,mode:'full-memory',transferred,archiveBytes:b.length};}
 async function fallback(){fullStarted=true;tail=null;onProgress('Partial access unavailable; retrieving temporary archive…');const res=await request(null,null);if(!res.full)fail('Expected complete ZIP');return finishFull(res.full);}
 try{
  onProgress('Reading remote ZIP directory…');
  const first=await request('bytes=-'+TAIL,null);if(first.unsupported)return await fallback();if(first.full)return await finishFull(first.full);
  tail=first.b;tailOffset=first.start;if(tailOffset===0)return await finishFull(tail);if(!validator)return await fallback();
  async function slice(start,length){
   if(!Number.isSafeInteger(start)||!Number.isSafeInteger(length)||start<0||length<1||start+length>total)fail('Invalid ZIP range');
   if(start>=tailOffset&&start+length<=total)return {b:tail.subarray(start-tailOffset,start-tailOffset+length)};
   return request('bytes='+start+'-'+(start+length-1),validator);
  }
  const d=directoryEnd(tail,total),dir=await slice(d.offset,d.size);if(dir.unsupported)return await fallback();if(dir.full)return await finishFull(dir.full);
  const {e,companions}=entries(dir.b,d);
  // Avoid extra provider traffic when a complete transfer would be smaller.
  if(transferred+30+e.packed>=total)return await fallback();
  onProgress('Retrieving compressed EPW member only…');
  // Coalesce the local header and compressed EPW in one bounded range.
  // Allow for variable local header fields without downloading the companion archives.
  const combinedLength=Math.min(d.offset-e.offset,30+e.packed+4096,total-transferred-1);
  const local=await slice(e.offset,combinedLength);if(local.unsupported)return await fallback();if(local.full)return await finishFull(local.full);
  const start=localStart(local.b,e);if(start+e.packed>d.offset)fail('Invalid ZIP member bounds');
  let member=local.b.subarray(start-e.offset,start-e.offset+e.packed);
  // Unusually long local name/extra fields: request only the missing bytes.
  if(member.length<e.packed){
   const rest=await slice(start+member.length,e.packed-member.length);if(rest.unsupported)return await fallback();if(rest.full)return await finishFull(rest.full);
   const joined=new Uint8Array(e.packed);joined.set(member);joined.set(rest.b,member.length);member=joined;
  }
  const result=await inflate(e,member,companions);check();validate(result);return {...result,mode:'partial-range',transferred,archiveBytes:total};
 }catch(e){check();if(terminal(e)||fullStarted)throw e;onProgress('Selective retrieval could not be verified; switching to complete temporary ZIP…');return fallback();}
}
return {read,full,crc32};
});
