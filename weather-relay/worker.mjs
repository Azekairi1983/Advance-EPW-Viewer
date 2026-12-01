/* Optional stateless relay for published Climate.OneBuilding resources.
 * No database, file retention, credentials, arbitrary origins or arbitrary upstream URLs. */
const HOST='https://climate.onebuilding.org';
const MAX=32*1024*1024;
const PROVIDER_TIMEOUT_MS=28000;
function logFailure(reason,status){console.warn(JSON.stringify({component:'weather-relay',reason,status}));}
const ORIGINS=new Set(['https://www.klimakoiq.com','https://klimakoiq.com']);
export function upstream(route,params){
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
// Verify signed Firebase ID tokens with Google's rotating public keys. No service-account key.
const JWKS='https://www.googleapis.com/service_accounts/v1/jwk/securetoken%40system.gserviceaccount.com';
const CERTS='https://www.googleapis.com/robot/v1/metadata/x509/securetoken%40system.gserviceaccount.com';
let keys=[],expires=0,lastKeyFetch=0;
function b64(s){if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid token');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),x=>x.charCodeAt(0));}
function jsonPart(s){return JSON.parse(new TextDecoder().decode(b64(s)));}
// Extract the SubjectPublicKeyInfo from a Google HTTPS-published DER certificate.
// The endpoint is trusted; only its public RSA key is used to verify Firebase tokens.
export function certificateSpki(pem){
 if(typeof pem!=='string'||pem.length>20000||!/^-----BEGIN CERTIFICATE-----[\s\S]+-----END CERTIFICATE-----\s*$/.test(pem))throw Error('Invalid certificate');
 const b=Uint8Array.from(atob(pem.replace(/-----BEGIN CERTIFICATE-----|-----END CERTIFICATE-----|\s/g,'')),c=>c.charCodeAt(0));
 function item(p,limit){const start=p;if(p+2>limit)throw Error('Invalid DER');const tag=b[p++];let len=b[p++];if(len&128){const count=len&127;if(!count||count>3||p+count>limit)throw Error('Invalid DER length');len=0;for(let i=0;i<count;i++)len=len*256+b[p++];}if(p+len>limit)throw Error('Invalid DER bounds');return {tag,start,body:p,end:p+len};}
 const cert=item(0,b.length);if(cert.tag!==48||cert.end!==b.length)throw Error('Invalid certificate sequence');
 const tbs=item(cert.body,cert.end);if(tbs.tag!==48)throw Error('Invalid certificate body');
 let p=tbs.body,field=item(p,tbs.end);if(field.tag===160)p=field.end;
 for(const tag of [2,48,48,48,48]){field=item(p,tbs.end);if(field.tag!==tag)throw Error('Invalid certificate field');p=field.end;}
 const spki=item(p,tbs.end);if(spki.tag!==48)throw Error('Invalid certificate key');return b.slice(spki.start,spki.end);
}
async function fetchKeys(url,format){
 const response=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(6000),headers:{Accept:'application/json'}});
 if(!response.ok||(response.url&&new URL(response.url).origin!=='https://www.googleapis.com'))throw Error('Identity key response invalid');
 const j=await response.json();
 const entries=format==='jwk'?(Array.isArray(j.keys)?j.keys.filter(k=>k&&k.kty==='RSA'&&typeof k.kid==='string'&&typeof k.n==='string'&&typeof k.e==='string'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig')).map(k=>({kid:k.kid,kty:'RSA',n:k.n,e:k.e})):[]):Object.entries(j).flatMap(([kid,pem])=>{try{return [{kid,kty:'RSA',spki:certificateSpki(pem)}];}catch{return [];}});
 if(!entries.length)throw Error('Identity key response empty');
 const age=Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/i)?.[1]||300);
 return {entries,age:Math.max(0,Math.min(3600,age))};
}
async function signingKeys(kid,force=false){
 const now=Date.now();if(!force&&now<expires&&keys.some(k=>k.kid===kid))return keys;
 if(now<expires&&now-lastKeyFetch<30000)return keys;
 // Only immutable public-key data is cached across Worker requests, never pending I/O.
 const results=await Promise.allSettled([fetchKeys(JWKS,'jwk'),fetchKeys(CERTS,'cert')]);
 const available=results.filter(r=>r.status==='fulfilled').map(r=>r.value);
 if(!available.length)throw Error('Identity keys unavailable');
 const fresh=available.flatMap(r=>r.entries);keys=fresh;lastKeyFetch=Date.now();expires=lastKeyFetch+Math.min(...available.map(r=>r.age))*1000;return fresh;
}
function pilotEmails(value){const entries=typeof value==='string'?value.split(',').map(x=>x.trim().toLowerCase()):[];return entries.length>0&&entries.every(x=>/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(x))?entries:[];}
function pilotUids(value){const entries=typeof value==='string'?value.split(',').map(x=>x.trim()):[];return entries.length&&entries.every(x=>/^[A-Za-z0-9_-]{1,128}$/.test(x))?entries:[];}
export async function verifyIdentity(header,project='klimakoiq',pilotEmail=null,pilotUid=null,registered=false){
 const token=String(header||'').match(/^Bearer ([A-Za-z0-9_.-]{1,8192})$/)?.[1];if(!token)throw Error('Sign in required');
 const parts=token.split('.');if(parts.length!==3)throw Error('Invalid token');
 const h=jsonPart(parts[0]),p=jsonPart(parts[1]),now=Math.floor(Date.now()/1000);
 if(h.alg!=='RS256'||typeof h.kid!=='string'||!h.kid||p.aud!==project||p.iss!=='https://securetoken.google.com/'+project||typeof p.sub!=='string'||!p.sub||p.sub.length>128||!Number.isInteger(p.exp)||p.exp<=now||!Number.isInteger(p.iat)||p.iat>now||!Number.isInteger(p.auth_time)||p.auth_time>now)throw Error('Invalid identity');
 const match=k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig');
 let candidates;try{candidates=(await signingKeys(h.kid)).filter(match);}catch{throw Error('Identity keys unavailable');}if(!candidates.length)throw Error('Unknown signing key');
 let imported=false,verified=false;for(const candidate of candidates){let key;try{key=await crypto.subtle.importKey(candidate.spki?'spki':'jwk',candidate.spki||{kty:'RSA',n:candidate.n,e:candidate.e},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);}catch{continue;}imported=true;if(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]))){verified=true;break;}}
 if(!imported)throw Error('Identity keys unavailable');if(!verified)throw Error('Invalid signature');
 if(registered&&(!p.firebase||typeof p.firebase.sign_in_provider!=='string'||!p.firebase.sign_in_provider||p.firebase.sign_in_provider==='anonymous'))throw Error('Registered account required');
 if((pilotEmail!==null||pilotUid!==null)&&!pilotUids(pilotUid).includes(p.sub)&&!(p.email_verified===true&&typeof p.email==='string'&&pilotEmails(pilotEmail).includes(p.email.toLowerCase())))throw Error('Private pilot access required');
 return p.sub;
}
// Follow only canonical provider redirects for the exact same published resource.
export async function fetchWeather(target,headers){
 let url=new URL(target);
 const signal=AbortSignal.timeout(PROVIDER_TIMEOUT_MS);
 for(let hop=0;hop<3;hop++){
  const res=await fetch(url.href,{redirect:'manual',signal,headers});
  if(![301,302,303,307,308].includes(res.status))return res;
  const location=res.headers.get('location');await res.body?.cancel();
  if(!location)throw Error('provider-redirect-invalid');
  const next=new URL(location,url);
  if(next.protocol!=='https:'||!['climate.onebuilding.org','www.climate.onebuilding.org'].includes(next.hostname)||next.port||next.username||next.password||next.search||next.hash||next.pathname!==url.pathname)throw Error('provider-redirect-invalid');
  url=next;
 }
 throw Error('provider-redirect-limit');
}
export default {async fetch(request,env){
 const origin=request.headers.get('Origin'),headers={'Vary':'Origin','Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Methods':'GET, OPTIONS','Access-Control-Allow-Headers':'Authorization, Range, If-Range','Access-Control-Expose-Headers':'Content-Range, ETag, Last-Modified, Retry-After, X-Weather-Error','Access-Control-Max-Age':'300','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
 const reply=(s,status,extra={})=>new Response(s,{status,headers:{...headers,'Content-Type':'text/plain;charset=utf-8',...extra}});
 const limited=(source,delay='60')=>reply('Weather request limit reached',429,{'Retry-After':delay,'X-Weather-Error':source});
 if(!ORIGINS.has(origin))return new Response('Origin not permitted',{status:403});
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='GET')return reply('GET only',405);
 // Explicit opt-in protects provider traffic until access conditions and rate limits are approved.
 const pilot=env?.WEATHER_RELAY_ENABLED==='pilot',registered=env?.WEATHER_RELAY_ENABLED==='registered';
 if(!registered&&!pilot)return reply('Weather relay is not enabled',503);
 if(pilot&&!pilotEmails(env.ATLAS_PILOT_EMAIL).length&&!pilotUids(env.ATLAS_PILOT_UID).length)return reply('Private pilot is not configured',503);
 try{
  if(!env?.ATLAS_IP_LIMIT?.limit||!env?.ATLAS_USER_LIMIT?.limit||!env?.ATLAS_ARCHIVE_LIMIT?.limit||!env?.ATLAS_PROVIDER_LIMIT?.limit)return reply('Weather service protection is not configured',503);
  if(!(await env.ATLAS_IP_LIMIT.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})).success)return limited('relay-ip-limit');
  let uid;try{uid=await verifyIdentity(request.headers.get('Authorization'),env.FIREBASE_PROJECT_ID||'klimakoiq',pilot?(env.ATLAS_PILOT_EMAIL||''):null,pilot?(env.ATLAS_PILOT_UID||''):null,registered);}catch(e){const reason=e?.message;const diagnostic=new URL(request.url).pathname==='/status';if(reason==='Identity keys unavailable')return reply(diagnostic?'identity-keys-unavailable':'Identity verification temporarily unavailable',503);if(reason==='Registered account required')return reply(diagnostic?'registered-account-required':'Registered sign-in required',401);if(reason==='Private pilot access required')return reply(diagnostic?'pilot-account-mismatch':'Valid sign-in required',401);if(reason==='Invalid identity')return reply(diagnostic?'token-claims-invalid':'Valid sign-in required',401);if(reason==='Unknown signing key')return reply(diagnostic?'token-key-unknown':'Valid sign-in required',401);if(reason==='Invalid signature')return reply(diagnostic?'token-signature-invalid':'Valid sign-in required',401);return reply(diagnostic?'token-invalid':'Valid sign-in required',401);}
  if(!(await env.ATLAS_USER_LIMIT.limit({key:uid})).success)return limited('relay-user-limit');
  const u=new URL(request.url);
  // A signed-in status check never contacts the weather provider.
  if(u.pathname==='/status')return new Response(null,{status:204,headers});
  // Both access modes are restricted to selected TMYx archives; no catalogue crawling.
  if((pilot||registered)&&(u.pathname!=='/archive'||!/_TMYx(?:\.\d{4}-\d{4})?\.zip$/i.test(u.searchParams.get('path')||'')))return reply('Selected TMYx archives only',403);
  let target;try{target=upstream(u.pathname,u.searchParams);}catch{logFailure('invalid-archive-path',400);return reply('Invalid archive path',400,{'X-Weather-Error':'invalid-archive-path'});}if(!target)return reply('Unknown resource',404);
  if(u.pathname==='/archive'&&!(await env.ATLAS_ARCHIVE_LIMIT.limit({key:uid})).success)return limited('relay-archive-limit');
  if(!(await env.ATLAS_PROVIDER_LIMIT.limit({key:'provider'})).success)return limited('relay-provider-limit');
  const range=request.headers.get('Range'),validator=request.headers.get('If-Range'),upHeaders={'Accept':'*/*','Accept-Encoding':'identity'};
  if(range){if(u.pathname!=='/archive'||!/^bytes=(?:-65557|\d{1,8}-\d{1,8})$/.test(range))return reply('Unsupported byte range',400);const m=range.match(/^bytes=(\d+)-(\d+)$/);if(m&&(Number(m[2])<Number(m[1])||Number(m[2])>=32*1024*1024))return reply('Invalid byte range',400);upHeaders.Range=range;if(validator){if(validator.length>200||/[\r\n]/.test(validator))return reply('Invalid archive validator',400);upHeaders['If-Range']=validator;}}
  let res;try{res=await fetchWeather(target,upHeaders);}catch(e){const reason=['provider-redirect-invalid','provider-redirect-limit'].includes(e?.message)?e.message:e?.name==='TimeoutError'?'provider-timeout':'provider-connection-failed';const status=reason==='provider-timeout'?504:502;logFailure(reason,status);return reply(reason==='provider-timeout'?'Weather provider timed out':'Weather provider connection failed',status,{'X-Weather-Error':reason});}
  if(!res.ok){const after=res.headers.get('retry-after');await res.body?.cancel();if(res.status===429)return limited('upstream-rate-limit',after&&after.length<128?after:'60');const status=[400,403,404,410,413,416].includes(res.status)?res.status:502;return reply('Provider HTTP '+res.status,status,{'X-Weather-Error':'upstream-http-'+res.status});}
  const len=Number(res.headers.get('content-length'));if(len>MAX){await res.body?.cancel();logFailure('archive-too-large',413);return reply('Source exceeds 32 MiB size limit',413,{'X-Weather-Error':'archive-too-large'});}
  if(!res.body)return reply('Empty provider response',502,{'X-Weather-Error':'provider-empty-response'});
  let bytes=0;const bounded=res.body.pipeThrough(new TransformStream({transform(chunk,controller){bytes+=chunk.byteLength;if(bytes>MAX){logFailure('archive-stream-too-large',413);controller.error(Error('Source exceeds size limit'));}else controller.enqueue(chunk);}}));
  const partial={};for(const name of ['Content-Range','ETag','Last-Modified']){const value=res.headers.get(name);if(value)partial[name]=value;}
  return new Response(bounded,{status:res.status===206?206:200,headers:{...headers,...partial,'Content-Type':'application/zip'}});
 }catch(e){logFailure('relay-request-failed',502);return reply('Weather relay request failed',502,{'X-Weather-Error':'relay-request-failed'});}
}};
