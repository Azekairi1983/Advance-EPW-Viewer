'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('./atlas-core'),read=require('./epw-upload');
const path='/WMO_Region_4_NA_CA_Caribbean/USA/CA/USA_CA_Test.722900_TMYx.2011-2025.zip';
function row(i){return {name:'Test Station '+i,station:String(100000+i),country:'USA',lat:(i%170)-85,lon:(i%350)-175,period:'2011-2025',file:'USA_Test.'+i+'.zip',path:path.replace('722900',String(100000+i))};}
test('provider KML parser accepts qualified station archives only',()=>{
 const html='<a href="Region4_NA_CA_Caribbean_TMYx_EPW_Processing_locations.kml">KML</a><a href="https://evil.test/sources/Region2_TMYx_EPW_Processing_locations.kml">bad</a>';
 assert.deepEqual(C.catalogNames(html),['Region4_NA_CA_Caribbean_TMYx_EPW_Processing_locations.kml']);
 const kml='<Placemark><name>Example &amp; Test</name><description><![CDATA[<a href="https://climate.onebuilding.org'+path+'">ZIP</a><a href="https://evil.test'+path+'">Other</a>]]></description><Point><coordinates>-117,32,0</coordinates></Point></Placemark>';
 const records=C.parseKML(kml);assert.equal(records.length,1);assert.equal(records[0].station,'722900');assert.equal(records[0].period,'2011-2025');assert.equal(records[0].name,'Example & Test');
 assert.equal(C.archivePath('https://climate.onebuilding.org'+path+'?bad=1'),null);
 assert.equal(C.archivePath('https://climate.onebuilding.org'+path.replace('/USA/','/%2F/')),null);
});
test('deduplicate station variants and preserve station identity; nearest across date line',()=>{
 const a={...row(1),lat:10,lon:179.8},b={...row(2),lat:10,lon:170};
 const stations=C.merge([a,a,{...a,period:'2009-2023',path:a.path.replace('2011-2025','2009-2023')},b]);
 assert.equal(stations.length,2);assert.equal(stations[0].variants.length,2);assert.equal(C.nearest(stations,10,-179.9)[0].id,stations[0].id);
 assert.equal(C.features(stations).features.length,2);assert.equal(C.search(stations,'100001')[0].id,stations[0].id);
});
test('large station catalogue uses bounded results and does not retain duplicate archives',()=>{
 const s=C.merge(Array.from({length:30000},(_,i)=>row(i)));assert.equal(s.length,30000);
 for(let i=0;i<100;i++){assert.ok(C.search(s,'Test Station',40).length<=40);assert.ok(C.nearest(s,32,-117,8).length<=8);}
 assert.equal(s.length,30000);
});
test('ZIP inventory preserves exact EPW member filename and companion metadata',async()=>{
 const items=[['actual.epw','LOCATION,Test,CA,USA,TMYx,722900,32,-117,-8,0\n'],['actual.stat','station metadata'],['actual.ddy','design'],['actual.rain','rain'],['actual.wea','solar']];
 const blocks=[],directory=[];let offset=0;
 for(const [name,content] of items){const n=Buffer.from(name),d=Buffer.from(content),local=Buffer.alloc(30),central=Buffer.alloc(46);local.writeUInt32LE(0x04034b50);local.writeUInt32LE(d.length,18);local.writeUInt32LE(d.length,22);local.writeUInt16LE(n.length,26);central.writeUInt32LE(0x02014b50);central.writeUInt32LE(d.length,20);central.writeUInt32LE(d.length,24);central.writeUInt16LE(n.length,28);central.writeUInt32LE(offset,42);blocks.push(local,n,d);directory.push(central,n);offset+=local.length+n.length+d.length;}
 const dir=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(items.length,8);end.writeUInt16LE(items.length,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
 const f=new File([...blocks,dir,end],'provider.zip');const r=await read.archive(f);assert.equal(r.filename,'actual.epw');assert.equal(r.companions.length,4);assert.equal(r.content,await read(f));assert.ok(!('content' in r.companions[0]));
});
test('relay rejects arbitrary host and disabled service',async()=>{
 const {upstream,default:relay}=await import('./weather-relay/worker.mjs');
 assert.equal(upstream('/archive',new URLSearchParams({path})),'https://climate.onebuilding.org'+path);
 for(const p of ['https://evil.test/a.zip','/WMO_Region_4_NA_CA_Caribbean/%2e%2e/a.zip','/WMO_Region_4_NA_CA_Caribbean/%2f/a.zip'])assert.throws(()=>upstream('/archive',new URLSearchParams({path:p})));
 const url='https://relay.example/archive?path='+encodeURIComponent(path);
 assert.equal((await relay.fetch(new Request(url,{headers:{Origin:'https://evil.test'}}),{})).status,403);
 assert.equal((await relay.fetch(new Request(url,{headers:{Origin:'https://www.klimakoiq.com'}}),{})).status,503);
});
test('atlas scripts compile and existing workspace remains integrated',()=>{
 for(const f of ['atlas-core.js','atlas-worker.js','atlas-ui.js','atlas-config.js','dashboard.js','epw-upload.js','scientific-report.js'])new vm.Script(fs.readFileSync(f,'utf8'),{filename:f});
 const html=require('./scripts/workspace-test-source.cjs').workspaceHtml();for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){if(!/\bsrc=|type="module"/i.test(m[1]))new vm.Script(m[2]);}
 assert.match(html,/class="tab active" data-tab="weather-atlas"/);
 assert.match(html,/window\.kqAcceptAtlasWeather/);assert.match(html,/window\.kqReleaseSession/);
 assert.match(html,/function downloadSelectedCSV/);assert.match(html,/KlimaScientificReport\.open/);
 for(const id of ['atlas-local-catalog','atlas-query','atlas-map','atlas-selection','atlas-cancel','atlas-address'])assert.ok(html.includes('id="'+id+'"'));
});

test('regional colors are based on source archive paths and city search handles punctuation',()=>{
 const a={...row(1),name:'San.Diego, California',path:path.replace('722900','100001')},b={...row(2),name:'São Paulo',path:'/WMO_Region_3_South_America/BRA/BRA_Sao.Paulo.100002_TMYx.zip'};
 const stations=C.merge([a,b]);assert.equal(stations[0].region,4);assert.equal(stations[1].region,3);
 assert.equal(C.search(stations,'San Diego, California')[0].region,4);assert.equal(C.search(stations,'Sao Paulo')[0].region,3);
 assert.equal(C.features(stations).features[1].properties.region,3);
 assert.equal(C.regionCounts(stations)[4],1);
 assert.deepEqual(C.fromSnapshot({version:1,stations:C.toSnapshot(stations)}).map(s=>s.region),[4,3]);
});
test('official metadata is independently available from archive relay configuration',()=>{
 const ui=fs.readFileSync('atlas-ui.js','utf8'),worker=fs.readFileSync('atlas-worker.js','utf8'),html=fs.readFileSync('ace.html','utf8');
 assert.match(ui,/postMessage\(\{type:'snapshot'\}\)/);assert.match(worker,/atlas-data\/stations\.json/);assert.match(ui,/clusterProperties:clusterProps/);assert.match(html,/id="atlas-region-legend"/);
 if(fs.existsSync('atlas-data/stations.json')){const snapshot=JSON.parse(fs.readFileSync('atlas-data/stations.json','utf8')),stations=C.fromSnapshot(snapshot);assert.equal(snapshot.catalogues.length,10);assert.ok(stations.length>=15000);assert.ok(C.regionCounts(stations).slice(1).every(n=>n>0));}
});

test('selected weather intake rejects wrong period or station and accepts actual selected EPW',()=>{
 const station={station:'647560',lat:13.85,lon:20.85},variant={file:'TCD_OD_Abeche.AP.647560_TMYx.2007-2021.zip'};
 const content='LOCATION,Abeche,OD,TCD,TMYx,647560,13.85,20.85,1,545\n';
 assert.equal(C.validateSelectedArchive(station,variant,variant.file.replace('.zip','.epw'),content),true);
 assert.throws(()=>C.validateSelectedArchive(station,variant,variant.file.replace('2007-2021','2011-2025').replace('.zip','.epw'),content),/dataset/);
 assert.throws(()=>C.validateSelectedArchive(station,variant,variant.file.replace('.zip','.epw'),content.replace('647560','647570')),/station/);
 assert.throws(()=>C.validateSelectedArchive(station,variant,variant.file.replace('.zip','.epw'),content.replace('13.85','')),/station/);
 const ui=fs.readFileSync('atlas-ui.js','utf8'),worker=fs.readFileSync('atlas-worker.js','utf8');
 assert.match(ui,/type:'localArchive'/);assert.equal((ui.match(/void loadSelected\(\)/g)||[]).length,1,'Only explicit Analyze click may start remote retrieval');assert.match(ui,/\$\('atlas-load'\)\.onclick=\(\)=>\{if\(relay\)void loadSelected\(\)/);assert.match(ui,/KQAtlasCore.orderVariants/);assert.match(worker,/KQAtlasCore.validateSelectedArchive/);
});

test('one-click station intake defaults to latest dated reference period',()=>{const v=[{file:'full.zip',period:'Provider dataset'},{file:'old.zip',period:'2007-2021'},{file:'new.zip',period:'2011-2025'}];assert.equal(C.orderVariants(v)[0].file,'new.zip');assert.equal(v[0].file,'full.zip');});

const Z=require('./remote-weather-zip'),{deflateRawSync}=require('node:zlib');
function remoteFixture(){
 const parts=[],central=[];let offset=0;
 const content='LOCATION,Test,CA,USA,TMYx,722900,32,-117,-8,0\n'+('weather\n'.repeat(2000));
 for(const [name,data,method] of [['actual.epw',Buffer.from(content),8],['actual.wea',Buffer.alloc(250000,42),0],['actual.ddy',Buffer.from('design'),0]]){
  const n=Buffer.from(name),packed=method===8?deflateRawSync(data):data,crc=Z.crc32(data),l=Buffer.alloc(30),c=Buffer.alloc(46);
  l.writeUInt32LE(0x04034b50);l.writeUInt16LE(method,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(packed.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50);c.writeUInt16LE(method,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(packed.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  parts.push(l,n,packed);central.push(c,n);offset+=l.length+n.length+packed.length;
 }
 const dir=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50);end.writeUInt16LE(3,8);end.writeUInt16LE(3,10);end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
 return {content,zip:Buffer.concat([...parts,dir,end])};
}
test('range-first ZIP extraction transfers less than whole archive and preserves checksum and metadata',async()=>{
 const {zip,content}=remoteFixture(),requests=[];
 const get=async(range,tag)=>{requests.push({range,tag});const [start,end]=range.startsWith('bytes=-')?[Math.max(0,zip.length-Number(range.slice(7))),zip.length-1]:range.slice(6).split('-').map(Number);return new Response(zip.subarray(start,end+1),{status:206,headers:{'Content-Range':'bytes '+start+'-'+end+'/'+zip.length,ETag:'"fixture"'}});};
 const result=await Z.read(get);assert.equal(result.mode,'partial-range');assert.equal(result.content,content);assert.equal(result.filename,'actual.epw');assert.equal(result.companions.length,2);assert.ok(result.transferred<zip.length);assert.ok(requests.slice(1).every(r=>r.tag==='"fixture"'));
});
test('ignored and unsupported ranges fall back automatically without duplicate full download',async()=>{
 const {zip,content}=remoteFixture();let requests=0;
 let r=await Z.read(async()=>{requests++;return new Response(zip,{status:200});});assert.equal(r.mode,'full-memory');assert.equal(r.content,content);assert.equal(requests,1);
 requests=0;r=await Z.read(async(range)=>{requests++;return range?new Response('',{status:416}):new Response(zip,{status:200});});assert.equal(r.mode,'full-memory');assert.equal(r.content,content);assert.equal(requests,2);
});
test('range reader rejects checksum corruption and respects cancellation',async()=>{
 const {zip}=remoteFixture(),bad=Buffer.from(zip);const offset=bad.indexOf(Buffer.from([0x50,0x4b,0x01,0x02]));bad.writeUInt32LE(0,offset+16);
 await assert.rejects(()=>Z.read(async()=>new Response(bad,{status:200})),/checksum/);
 const ctl=new AbortController();ctl.abort();await assert.rejects(()=>Z.read(async()=>{throw Error('must not fetch')},{signal:ctl.signal}),{name:'AbortError'});
});

test('transient range failures retry once, then automatically retrieve the full archive',async()=>{
 const {zip,content}=remoteFixture(),calls=[];
 const result=await Z.read(async(range)=>{calls.push(range);if(range)throw new TypeError('connection interrupted');return new Response(zip);},{retryDelay:0});
 assert.equal(result.content,content);assert.equal(result.mode,'full-memory');assert.equal(calls.length,3);assert.equal(calls[2],null);
});
test('malformed partial response falls back to a verified full ZIP; denied and rate-limited requests stop',async()=>{
 const {zip,content}=remoteFixture();let calls=0;
 const result=await Z.read(async(range)=>{calls++;return range?new Response(zip.subarray(0,100),{status:206,headers:{'Content-Range':'bytes 0-99/'+zip.length}}):new Response(zip);});
 assert.equal(result.content,content);assert.equal(result.mode,'full-memory');assert.equal(calls,2);
 for(const status of [401,403,404,429]){calls=0;await assert.rejects(()=>Z.read(async()=>{calls++;return new Response('',{status});}),new RegExp(String(status)));assert.equal(calls,1);}
});
test('full-memory retrieval retries a transient upstream failure without reopening partial mode',async()=>{
 const {zip,content}=remoteFixture(),calls=[];
 const result=await Z.read(async(range)=>{calls.push(range);if(range)return new Response('',{status:416});if(calls.length===2)return new Response('',{status:502});return new Response(zip);},{retryDelay:0});
 assert.equal(result.content,content);assert.deepEqual(calls,['bytes=-65557',null,null]);
});

test('private relay gate verifies signed owner identity before provider traffic',async()=>{
 const {default:relay}=await import('./weather-relay/worker.mjs');
 const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',pair.publicKey);jwk.kid='pilot-test';
 const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const token=async(email,verified=true,sub='test-owner',provider='password')=>{const now=Math.floor(Date.now()/1000),a=enc({alg:'RS256',kid:jwk.kid})+'.'+enc({aud:'klimakoiq',iss:'https://securetoken.google.com/klimakoiq',sub,email,email_verified:verified,firebase:{sign_in_provider:provider},iat:now-1,auth_time:now-1,exp:now+600});return a+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(a))).toString('base64url');};
 const oldFetch=global.fetch;let providerCalls=0;
 global.fetch=async url=>{if(String(url).startsWith('https://www.googleapis.com/'))return Response.json({keys:[jwk]},{headers:{'Cache-Control':'max-age=300'}});providerCalls++;return new Response('fixture',{status:206,headers:{'Content-Range':'bytes 0-6/7',ETag:'"fixture"'}});};
 const gate={limit:async()=>({success:true})},env={WEATHER_RELAY_ENABLED:'pilot',ATLAS_PILOT_EMAIL:'owner@example.test, SECOND@example.test ',FIREBASE_PROJECT_ID:'klimakoiq',ATLAS_IP_LIMIT:gate,ATLAS_USER_LIMIT:gate,ATLAS_ARCHIVE_LIMIT:gate,ATLAS_PROVIDER_LIMIT:gate};
 const req=(route,t)=>new Request('https://relay.example'+route,{headers:{Origin:'https://www.klimakoiq.com',...(t?{Authorization:'Bearer '+t}:{})}});
 try{
  assert.equal((await relay.fetch(req('/status'),env)).status,401);
  const denied=await relay.fetch(req('/status',await token('other@example.test')),env);assert.equal(denied.status,401);assert.equal(await denied.text(),'pilot-account-mismatch');
  const invalid=await relay.fetch(req('/status','a.b.c'),env);assert.equal(invalid.status,401);assert.equal(await invalid.text(),'token-invalid');
  assert.equal((await relay.fetch(req('/status',await token('owner@example.test',false)),env)).status,401);
  assert.equal((await relay.fetch(req('/status',await token('second@example.test')),env)).status,204);
  assert.equal((await relay.fetch(req('/status',await token('second@example.test',false)),env)).status,401);
  assert.equal((await relay.fetch(req('/status',await token('owner@example.test.evil.test')),env)).status,401);
  const uidEnv={...env,ATLAS_PILOT_EMAIL:'',ATLAS_PILOT_UID:'owner-uid'};
  assert.equal((await relay.fetch(req('/status',await token('owner@example.test',false,'owner-uid')),uidEnv)).status,204);
  assert.equal((await relay.fetch(req('/status',await token('owner@example.test',false,'other-uid')),uidEnv)).status,401);
  assert.equal((await relay.fetch(req('/status',await token('owner@example.test',false,'owner-uid-extra')),uidEnv)).status,401);
  assert.equal((await relay.fetch(req('/status',await token('owner@example.test',false,'owner-uid')),{...uidEnv,ATLAS_PILOT_UID:'owner-uid,invalid uid'})).status,503);
  const t=await token('owner@example.test');
  assert.equal((await relay.fetch(req('/status',t),env)).status,204);
  assert.equal((await relay.fetch(req('/catalogs',t),env)).status,403);
  assert.equal(providerCalls,0);
  const r=await relay.fetch(req('/archive?path='+encodeURIComponent(path),t),env);
  assert.equal(r.status,206);assert.equal(await r.text(),'fixture');assert.equal(providerCalls,1);
  const registered={...env,WEATHER_RELAY_ENABLED:'registered',ATLAS_PILOT_EMAIL:'',ATLAS_PILOT_UID:''},other=await token('new@example.test',false,'new-user');
  assert.equal((await relay.fetch(req('/status',other),registered)).status,204);
  assert.equal((await relay.fetch(req('/status'),registered)).status,401);
  assert.equal((await relay.fetch(req('/status',await token('anon@example.test',false,'anon','anonymous')),registered)).status,401);
  assert.equal((await relay.fetch(req('/status',other),{...registered,WEATHER_RELAY_ENABLED:'true'})).status,503);
  assert.equal((await relay.fetch(req('/catalogs',other),registered)).status,403);
  assert.equal((await relay.fetch(req('/archive?path='+encodeURIComponent(path.replace('_TMYx','_IWEC')),other),registered)).status,403);
  assert.equal(providerCalls,1);
  const newArchive=await relay.fetch(req('/archive?path='+encodeURIComponent(path),other),registered);assert.equal(newArchive.status,206);await newArchive.text();assert.equal(providerCalls,2);
  for(const gateName of ['ATLAS_IP_LIMIT','ATLAS_USER_LIMIT','ATLAS_ARCHIVE_LIMIT','ATLAS_PROVIDER_LIMIT']){
   const limitedEnv={...registered,[gateName]:{limit:async()=>({success:false})}};
   assert.equal((await relay.fetch(req('/archive?path='+encodeURIComponent(path),other),limitedEnv)).status,429);
   assert.equal((await relay.fetch(req('/archive?path='+encodeURIComponent(path),other),{...registered,[gateName]:undefined})).status,503);
  }
  assert.equal(providerCalls,2);
  assert.equal((await relay.fetch(req('/status',t),{...env,ATLAS_PILOT_EMAIL:''})).status,503);
  assert.equal((await relay.fetch(req('/status',t),{...env,ATLAS_PILOT_EMAIL:'owner@example.test,invalid'})).status,503);
 }finally{global.fetch=oldFetch;}
});

test('Google X.509 fallback verifies real RSA certificates and fails closed when unavailable',async()=>{
 const fs=require('node:fs'),os=require('node:os'),p=require('node:path'),{execFileSync}=require('node:child_process'),{sign,X509Certificate}=require('node:crypto');
 const dir=fs.mkdtempSync(p.join(os.tmpdir(),'kq-cert-')),oldFetch=global.fetch;
 try{
  const key=p.join(dir,'key.pem'),cert=p.join(dir,'cert.pem');
  execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-keyout',key,'-out',cert,'-days','1','-nodes','-subj','/CN=Atlas regression'],{stdio:'ignore'});
  const pem=fs.readFileSync(cert,'utf8'),privateKey=fs.readFileSync(key),kid='cert-test',now=Math.floor(Date.now()/1000);
  const {verifyIdentity,certificateSpki}=await import('./weather-relay/worker.mjs?certificate-fallback');
  assert.deepEqual(Buffer.from(certificateSpki(pem)),new X509Certificate(pem).publicKey.export({type:'spki',format:'der'}));
  assert.throws(()=>certificateSpki('not a certificate'));
  const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const message=enc({alg:'RS256',kid})+'.'+enc({aud:'klimakoiq',iss:'https://securetoken.google.com/klimakoiq',sub:'owner-uid',email_verified:false,iat:now-1,auth_time:now-1,exp:now+600});
  const token=message+'.'+sign('RSA-SHA256',Buffer.from(message),privateKey).toString('base64url');
  let certCalls=0;
  global.fetch=async url=>{if(String(url).includes('/jwk/'))return new Response('unavailable',{status:503});if(String(url).includes('/x509/')){certCalls++;return Response.json({[kid]:pem},{headers:{'Cache-Control':'max-age=300'}});}throw Error('Unexpected upstream');};
  assert.equal(await verifyIdentity('Bearer '+token,'klimakoiq','','owner-uid'),'owner-uid');
  await assert.rejects(()=>verifyIdentity('Bearer '+token,'klimakoiq','','other-uid'),/Private pilot access required/);
  await assert.rejects(()=>verifyIdentity('Bearer '+message+'.'+Buffer.alloc(256).toString('base64url'),'klimakoiq','','owner-uid'),/Invalid signature/);
  assert.equal(certCalls,1);
  const unavailable=await import('./weather-relay/worker.mjs?certificate-unavailable');
  global.fetch=async()=>new Response('unavailable',{status:503});
  await assert.rejects(()=>unavailable.verifyIdentity('Bearer '+token,'klimakoiq','','owner-uid'),/Identity keys unavailable/);
 }finally{global.fetch=oldFetch;fs.rmSync(dir,{recursive:true,force:true});}
});

test('rate limit stops requests and preserves retry delay and source',async()=>{
 let calls=0;await assert.rejects(()=>Z.read(async()=>{calls++;return new Response('',{status:429,headers:{'Retry-After':'120','X-Weather-Error':'upstream-rate-limit'}});}),e=>e.status===429&&e.retryAfter===120&&e.message.includes('upstream-rate-limit'));assert.equal(calls,1);
});
test('provider fetch follows only exact-resource canonical redirects',async()=>{
 const {fetchWeather}=await import('./weather-relay/worker.mjs');const original=global.fetch;let calls=0;const target='https://climate.onebuilding.org'+path;try{global.fetch=async()=>++calls===1?new Response(null,{status:301,headers:{Location:'https://www.climate.onebuilding.org'+path}}):new Response('fixture');assert.equal(await(await fetchWeather(target,{})).text(),'fixture');assert.equal(calls,2);global.fetch=async()=>new Response(null,{status:302,headers:{Location:'https://evil.test'+path}});await assert.rejects(()=>fetchWeather(target,{}),/provider-redirect-invalid/);}finally{global.fetch=original;}
});

test('public home globe uses existing station catalogue and pauses on interaction, three genuine product charts and six distinct methodology illustrations',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('homepage-globe.js','utf8');
 new vm.Script(js);assert.match(html,/id="hero-globe"/);assert.match(html,/homepage-globe\.js\?v=3/);assert.match(js,/setProjection\(\{type:'globe'\}\)/);assert.match(js,/worker\.postMessage\(\{type:'snapshot'\}\)/);assert.doesNotMatch(js,/type:'archive'|Authorization|firebase/);assert.match(js,/delay=6000/);assert.match(js,/!manualPause&&!interacting&&now-lastInput>=delay/);assert.match(js,/prefers-reduced-motion/);assert.match(js,/visibilitychange/);assert.match(js,/webglcontextlost/);
 const images=[...html.matchAll(/<img src="(newsletters\/2\.8\.6\/[^"]+)"[^>]*loading="lazy"/g)];assert.equal(images.length,3);for(const m of images)assert.ok(fs.existsSync(m[1]),m[1]);const methods=[...html.matchAll(/<figure class="method-illustration method-photo" data-scene="([^"]+)"><img src="(https:\/\/[^"]+)"[^>]*loading="lazy"[^>]*referrerpolicy="no-referrer"/g)];assert.equal(methods.length,6);assert.equal(new Set(methods.map(m=>m[1])).size,6);assert.equal(new Set(methods.map(m=>m[2])).size,6);for(const m of methods)assert.ok(['upload.wikimedia.org','images.unsplash.com'].includes(new URL(m[2].replace(/&amp;/g,'&')).hostname));assert.ok(fs.existsSync('methodology-image-credits.html'));assert.doesNotMatch(html,/Conceptual illustration · not measured results/);assert.match(html,/Colors represent catalogue regions, not measured temperature or live weather/);
});

test('decorative home video does not replace interactive atlas and respects reduced motion',()=>{const fs=require('node:fs'),vm=require('node:vm'),html=fs.readFileSync('index.html','utf8'),js=fs.readFileSync('homepage-video.js','utf8');new vm.Script(js);assert.match(html,/<video id="hero-background-video"[^>]+muted loop playsinline preload="none"/);assert.match(html,/data-src="klimakoiq-background\.mp4\?v=216657b0772d"/);assert.match(html,/id="hero-globe"/);assert.match(js,/prefers-reduced-motion/);assert.match(js,/saveData/);assert.match(js,/video\.pause\(\)/);assert.match(js,/video\.addEventListener\('error'/);});

test('homepage globe has transparent frame, hidden explanatory copy and accessible controls',()=>{const fs=require('node:fs'),html=fs.readFileSync('index.html','utf8'),css=fs.readFileSync('professional.css','utf8'),js=fs.readFileSync('homepage-globe.js','utf8');assert.match(html,/class="hero-atlas-info globe-sr-only"/);assert.match(html,/class="hero-region-legend globe-sr-only"/);assert.match(html,/aria-label="Pause globe rotation"/);assert.doesNotMatch(html,/GLOBAL WEATHER ATLAS/);assert.match(css,/\.product-site \.product-hero \.hero-atlas\{[^}]*background:transparent;border:0/);assert.match(css,/height:clamp\(430px,46vw,680px\)/);assert.match(js,/canvasContextAttributes:\{alpha:true/);assert.match(js,/attributionControl:\{compact:true\}/);});

test('public evidence layout uses wider responsive sections',()=>{const css=require('node:fs').readFileSync('professional.css','utf8');assert.match(css,/\.product-site \.product-section\{width:100%;max-width:1800px/);assert.match(css,/\.method-illustration img\{display:block;width:100%/);});

test('hero globe fits 93 percent of short viewport dimension using perspective camera',()=>{const fs=require('node:fs'),vm=require('node:vm'),s=fs.readFileSync('homepage-globe.js','utf8'),a=s.slice(s.indexOf('function globeRadius('),s.indexOf('let homeZoom='));const f=vm.runInNewContext(a+';({globeRadius,fitZoom})',{homeLat:18});for(const [w,h] of [[620,680],[760,680],[320,330],[480,520]]){const z=f.fitZoom(w,h),diameter=2*f.globeRadius(z,18,h);assert.ok(Math.abs(diameter/Math.min(w,h)-.93)<.001);assert.ok(z<4.2);}assert.match(s,/ResizeObserver/);assert.match(s,/earth-depth-active/);const css=fs.readFileSync('professional.css','utf8');assert.match(css,/width:var\(--earth-diameter,0px\)/);assert.match(css,/pointer-events:none/);const video=fs.statSync('klimakoiq-background.mp4');assert.ok(video.size>0&&video.size<=24000000);});

test('relay removes unused catalogue targets and bounds canonical redirects by one deadline',async()=>{
 const {upstream,fetchWeather}=await import('./weather-relay/worker.mjs');
 assert.equal(upstream('/catalogs',new URLSearchParams()),null);
 assert.equal(upstream('/kml',new URLSearchParams()),null);
 const original=global.fetch, signals=[];
 const path='/WMO_Region_4_NA_CA_Caribbean/test_TMYx.zip';
 try{global.fetch=async(_,options)=>{signals.push(options.signal);return signals.length===1?new Response(null,{status:301,headers:{Location:'https://www.climate.onebuilding.org'+path}}):new Response('fixture');};
 assert.equal(await(await fetchWeather('https://climate.onebuilding.org'+path,{})).text(),'fixture');assert.equal(signals.length,2);assert.equal(signals[0],signals[1]);}finally{global.fetch=original;}
});
