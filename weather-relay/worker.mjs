/* Optional stateless relay for published Climate.OneBuilding resources.
 * No database, file retention, credentials, arbitrary origins or arbitrary upstream URLs. */
const HOST='https://climate.onebuilding.org';
const MAX=64*1024*1024;
const ORIGINS=new Set(['https://www.klimakoiq.com','https://klimakoiq.com']);
export function upstream(route,params){
 if(route==='/catalogs')return HOST+'/sources/default.html';
 if(route==='/kml'){
  const file=params.get('file')||'';
  if(!/^[A-Za-z0-9_.-]+_EPW_Processing_locations\.kml$/i.test(file)||file.includes('..'))throw Error('Unsupported catalogue');
  return HOST+'/sources/'+file;
 }
 if(route==='/archive'){
  const path=params.get('path')||'';
  if(!/^\/WMO_Region_[1-7]_[A-Za-z0-9_]+\/(?:[A-Za-z0-9_.%+() -]+\/)*[A-Za-z0-9_.%+() -]+\.zip$/i.test(path))throw Error('Unsupported archive');
  const decoded=decodeURIComponent(path);
  if(decoded.split('/').some(x=>x==='.'||x==='..')||/[\\?#\x00-\x1f]/.test(decoded)||decoded.split('/').length!==path.split('/').length||/%/.test(decoded))throw Error('Invalid archive path');
  const url=new URL(path,HOST);if(url.origin!==HOST||url.search||url.hash)return null;
  return url.href;
 }
 return null;
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),headers={'Vary':'Origin','Access-Control-Allow-Origin':origin||'null','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 const reply=(s,status)=>new Response(s,{status,headers:{...headers,'Content-Type':'text/plain;charset=utf-8'}});
 if(!ORIGINS.has(origin))return new Response('Origin not permitted',{status:403});
 if(request.method!=='GET')return reply('GET only',405);
 // Explicit opt-in protects provider traffic until access conditions and rate limits are approved.
 if(env?.WEATHER_RELAY_ENABLED!=='true')return reply('Weather relay is not enabled',503);
 try{
  const u=new URL(request.url),target=upstream(u.pathname,u.searchParams);if(!target)return reply('Unknown resource',404);
  const res=await fetch(target,{redirect:'error',signal:AbortSignal.timeout(25000),headers:{'Accept':'*/*'}});
  if(!res.ok)return reply('Provider HTTP '+res.status,502);
  const len=Number(res.headers.get('content-length'));if(len>MAX)return reply('Source exceeds size limit',413);
  if(!res.body)return reply('Empty provider response',502);
  let bytes=0;const bounded=res.body.pipeThrough(new TransformStream({transform(chunk,controller){bytes+=chunk.byteLength;if(bytes>MAX)controller.error(Error('Source exceeds size limit'));else controller.enqueue(chunk);}}));
  return new Response(bounded,{headers:{...headers,'Content-Type':u.pathname==='/archive'?'application/zip':u.pathname==='/kml'?'application/vnd.google-earth.kml+xml':'text/html;charset=utf-8'}});
 }catch(e){return reply('Weather provider request failed: '+String(e.message||e),502);}
}};
