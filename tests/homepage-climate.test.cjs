const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const C=require('../homepage-climate.js');
const archive='/WMO_Region_4_North_and_Central_America/test.zip';
test('all modes have fixed, independent scales; elevation preserves 100x height and signed value',()=>{
 assert.equal(Object.keys(C.modes).length,18);
 assert.equal(C.beamLength('elevation',1000,300),1000*100/6371000*300);
 assert.equal(C.beamLength('elevation',-10,300),0);
 assert.equal(C.beamLength('heating',-50,300),36);
 assert.equal(C.beamLength('heating',25,300),0);
 assert.equal(C.valueOf('hdd',{}),null);
 assert.equal(C.valueOf('hdd',{hdd:0}),0);
 assert.equal(C.valueOf('cz',{cz:'4C'}),4);
});
test('invalid bases, undocumented design conditions, and unverified zone systems cannot enter display',()=>{
 const r=C.validRecord({source:'https://example.org/catalogue',archive,elevation:0,hdd:1500,cdd:500,cz:'4C',heating:-10,cooling:32});
 assert.equal(r.elevation,0);for(const k of ['hdd','cdd','cz','heating','cooling'])assert.equal(r[k],undefined);
 assert.equal(C.validRecord({archive,source:'invalid'}),null);
 const v=C.validRecord({source:'https://example.org/catalogue',archive,elevation:-5,hdd:1500,cdd:500,hddBaseC:18,cddBaseC:10,cz:'4C',zoneSystem:'ASHRAE HOF',zoneEdition:'2021',heating:-10,cooling:32,designBasis:'published-99-1'});
 assert.equal(v.cz,'4C');assert.equal(v.hdd,1500);assert.equal(v.cooling,32);
});
test('worker exact archive join and genuine coverage with missing values',async()=>{
 const messages=[];const sandbox={fetch:async u=>({ok:true,json:async()=>u.includes('climate-metadata')?{version:1,records:[{source:'https://example.org/catalogue',archive,elevation:100,hdd:1200,hddBaseC:18,cddBaseC:10}]}:{version:1,stations:[['A',1,2,'123456','USA',[archive]],['B',4,5,'123457','USA',['/WMO_Region_4_North_and_Central_America/other.zip']]]}}),AbortSignal,postMessage:m=>messages.push(m)};
 sandbox.self=sandbox;sandbox.globalThis=sandbox;
 const context=vm.createContext(sandbox);sandbox.importScripts=()=>vm.runInContext(read('homepage-climate.js'),context);
 vm.runInContext(read('globe-display-worker.js'),context);
 await sandbox.onmessage({data:{type:'snapshot'}});
 assert.equal(messages[0].coverage.elevation,undefined);
 await sandbox.onmessage({data:{type:'enrich'}});
 const result=messages[1];assert.equal(result.type,'ready');assert.equal(result.count,2);assert.equal(result.coverage.elevation,1);assert.equal(result.coverage.hdd,1);assert.equal(result.coverage.cooling,undefined);
 assert.equal(result.features.features[1].properties.elevation,undefined);
});
test('homepage exposes all modes and does not animate in calm mode',()=>{
 const h=read('index.html'),s=read('homepage-climate.js');
 for(const k of Object.keys(C.modes))assert.ok(h.includes('value="'+k+'"'));
 assert.match(s,/KQHomeMotion\?\.mode==='dynamic'/);
 assert.match(s,/No verified values in the current catalogue/);
 assert.match(s,/mode==='coordinates'/);
});

test('psychrometric fields without matched design provenance are withheld',()=>{
 const base={source:'https://example.org/catalogue',archive,cooling:30,designBasis:'published-99-1',designRH:41,designWetBulb:20,designPressure:101.325,coincidentDryBulb:30};
 assert.equal(C.validRecord(base).designRH,undefined);
 const valid={...base,ddySource:'https://example.org/test.ddy',psychrometricBasis:'DDY annual cooling 1% DB / coincident MWB / DDY pressure'};
 assert.equal(C.validRecord(valid).designRH,41);
 assert.equal(C.validRecord({...valid,coincidentDryBulb:35}).designRH,undefined);
});

test('production factual payload loads lazily and matches exact station snapshot',async()=>{
 const {webcrypto}=require('node:crypto');const messages=[],requests=[];
 const sandbox={crypto:webcrypto,TextDecoder,AbortSignal,postMessage:m=>messages.push(m),fetch:async u=>{requests.push(u);const bytes=fs.readFileSync(path.join(__dirname,'..',u.split('?')[0]));return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),json:async()=>JSON.parse(bytes)};}};
 sandbox.self=sandbox;sandbox.globalThis=sandbox;const context=vm.createContext(sandbox);sandbox.importScripts=()=>vm.runInContext(read('homepage-climate.js'),context);
 vm.runInContext(read('globe-display-worker.js'),context);
 await sandbox.onmessage({data:{type:'snapshot'}});assert.deepEqual(requests.map(u=>u.split('?')[0]),['atlas-data/stations.json']);assert.equal(messages[0].coverage.elevation,undefined);
 await sandbox.onmessage({data:{type:'enrich'}});const result=messages[1],manifest=JSON.parse(read('atlas-data/climate-metadata.json'));
 assert.equal(result.type,'ready');assert.equal(result.count,manifest.snapshotCount);
 for(const k of Object.keys(manifest.coverage))assert.ok(result.coverage[k]>=manifest.coverage[k]*.995,k+' coverage '+result.coverage[k]);
 assert.equal(result.coverage.heating,undefined);assert.equal(result.coverage.designRH,undefined);
 const n=requests.length;await sandbox.onmessage({data:{type:'enrich'}});assert.equal(requests.length,n);
});

test('both compact selectors are below globe and renderer receives source feature array',()=>{const h=read('index.html');assert.ok(h.indexOf('id="hero-globe"')<h.indexOf('class="hero-globe-controls"'));assert.match(read('homepage-globe.js'),/setFeatures\(m\.features\.features\)/);assert.match(read('homepage-climate.js'),/for\(const f of stationFeatures\)/);});
