const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const readNoaa=name=>{const d=JSON.parse(read('atlas-data/'+name+'.json'));return d.version===1?d:{...d,records:d.files.flatMap(f=>JSON.parse(read('atlas-data/noaa-full/'+f.name)))};};
const C=require('../homepage-climate.js');
const archive='/WMO_Region_4_North_and_Central_America/test.zip';
test('all modes use independent global ranges and viewport-relative heights',()=>{
 assert.equal(Object.keys(C.modes).length,28);
 const ranges={elevation:{min:-350,max:5635},heating:{min:-50,max:25}};
 assert.equal(C.beamLength('elevation',-350,300,ranges),9);
 assert.ok(Math.abs(C.beamLength('elevation',5635,300,ranges)-120)<1e-9);
 assert.equal(C.beamLength('heating',-50,300,ranges),9);
 assert.ok(Math.abs(C.beamLength('heating',25,300,ranges)-120)<1e-9);
 for(const size of [280,320,390,430,680,900])assert.ok(.32*size*1.40+1.5<size/2);
 assert.equal(C.beamLength('elevation',null,300,ranges),0);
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
 const menu=h.match(/<select id="hero-climate-mode"[\s\S]*?<\/select>/)[0];const options=[...menu.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(options,C.activeModes);assert.equal(options.length,18);assert.doesNotMatch(menu,/\bdisabled\b/);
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
 for(const [k,r] of Object.entries(manifest.ranges)){const v=result.features.features.map(f=>f.properties[k]).filter(Number.isFinite);assert.equal(r.min,Math.min(...v));assert.equal(r.max,Math.max(...v));assert.equal(r.count,v.length);assert.equal(result.ranges[k].max,r.max);}
 assert.equal(result.coverage.heating,undefined);assert.equal(result.coverage.designRH,undefined);
 const n=requests.length;await sandbox.onmessage({data:{type:'enrich'}});assert.equal(requests.length,n);
});

test('both compact selectors are below globe and renderer receives source feature array',()=>{const h=read('index.html');assert.ok(h.indexOf('id="hero-globe"')<h.indexOf('class="hero-globe-controls"'));assert.match(read('homepage-globe.js'),/setFeatures\(m\.features\.features\)/);assert.match(read('homepage-climate.js'),/for\(const f of stationFeatures\)/);});

test('shared persistent theme covers homepage and Atlas and preserves station layers',()=>{const theme=read('site-theme.js');assert.match(theme,/prefers-color-scheme: dark/);assert.match(theme,/localStorage\.setItem\('kq-theme'/);assert.match(theme,/\^\(hero-\|kq-\)/);for(const file of ['index.html','classic/ace.html'])assert.match(read(file),/data-kq-theme-select/);assert.match(read('classic/atlas-ui.js'),/KQTheme\?\.applyMap\(map\)/);const globe=read('homepage-globe.js');assert.match(globe,/getMode\?\.\(\)==='auto'&&!flat/);assert.match(globe,/applyMap\(map,night\)/);assert.match(globe,/applyMap\(mirror,true\)/);assert.match(globe,/maskImage=/);});

test('distinct color bands use actual distribution thresholds while height stays linear',()=>{const manifest=JSON.parse(read('atlas-data/climate-metadata.json'));for(const [k,r] of Object.entries(manifest.ranges)){assert.equal(r.colorBreaks.length,4);const samples=[r.min,...r.colorBreaks.map((b,i)=>(b+(r.colorBreaks[i+1]??r.max))/2)];assert.equal(new Set(samples.map(v=>C.rgbaColor(k,v,manifest.ranges))).size,5);assert.ok(Math.abs(C.beamLength(k,r.min,100,manifest.ranges)-3)<1e-9);assert.ok(Math.abs(C.beamLength(k,r.max,100,manifest.ranges)-40)<1e-9);assert.ok(Math.abs(C.beamLength(k,(r.min+r.max)/2,100,manifest.ranges)-21.5)<1e-9);}});

test('NASA POWER fills globe gaps while retaining NOAA observations and source labels',async()=>{
 const {webcrypto}=require('node:crypto');const messages=[];
 const sandbox={crypto:webcrypto,TextDecoder,AbortSignal,postMessage:m=>messages.push(m),fetch:async u=>{const bytes=fs.readFileSync(path.join(__dirname,'..',u.split('?')[0]));return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),json:async()=>JSON.parse(bytes)};}};
 sandbox.self=sandbox;sandbox.globalThis=sandbox;const context=vm.createContext(sandbox);sandbox.importScripts=()=>vm.runInContext(read('homepage-climate.js'),context);vm.runInContext(read('globe-display-worker.js'),context);
 await sandbox.onmessage({data:{type:'snapshot'}});await sandbox.onmessage({data:{type:'enrich'}});
 const result=messages.findLast(m=>m.type==='ready');
 assert.equal(messages.filter(m=>m.type==='metadata-error').length,0);
 const props=result.features.features.map(f=>f.properties);
 const catalogue=JSON.parse(read('atlas-data/nasa-power-2024.json'));
 const nasa=catalogue.files.flatMap(f=>JSON.parse(read('atlas-data/nasa-power/'+f.name)));
 assert.equal(nasa.length,result.count);
 for(const [name,field,offset,source] of [
  ['noaa-2024-temperatures','temperatures',1,'temperatureSource'],
  ['noaa-2024','values',2,'moistureSource']
 ]){
  const measured=readNoaa(name);
  const measuredIds=new Set(measured.records.map(record=>record.id));
  for(const [index,key] of Object.keys(measured.ranges).entries()){
   for(const r of measured.records)assert.equal(props[r.id][key],r[field][index]);
   for(const r of nasa){
    if(!r[offset]||measuredIds.has(r[0]))continue;
    assert.equal(props[r[0]][key],r[offset][index]);
    assert.match(props[r[0]][source],/NASA POWER.*gridded estimate/);
   }
   const available=props.map(p=>p[key]).filter(Number.isFinite);
   assert.equal(result.coverage[key],available.length);
   assert.equal(result.ranges[key].min,Math.min(...available));
   assert.equal(result.ranges[key].max,Math.max(...available));
  }
 }
 assert.equal(result.coverage.designRH,undefined);
 assert.equal(result.coverage.thermalZone,JSON.parse(read('atlas-data/thermal-zones.json')).count);
 for(const key of C.activeModes.filter(k=>k!=='coordinates')){
  assert.ok(C.meetsCoverage(key,result.coverage,result.count),key+' below 75% coverage');
  assert.ok(Number.isFinite(result.ranges[key].min)&&Number.isFinite(result.ranges[key].max),key+' missing scale');
 }
 assert.match(read('index.html'),/<option value="obsRH" hidden>/);
});

test('needles project base and radial altitude through the same transform, omit hidden stations',()=>{
 const calls=[],loc=[30,45];let hidden=false;
 const map={project(a){calls.push(['base',a]);return {x:50,y:60}},transform:{isLocationOccluded(){return hidden},locationToScreenPoint(ll,t){calls.push(['tip',ll,t.getElevationForLngLatZoom()]);return {x:80,y:90}}}};
 assert.deepEqual(C.needleProjection(map,loc,40,100,true),{x:50,y:60,x2:80,y2:90});assert.equal(calls[1][2],.4*6371008.8);
 hidden=true;assert.equal(C.needleProjection(map,loc,40,100,true),null);
 assert.deepEqual(C.needleProjection(map,loc,40,100,false),{x:50,y:60,x2:50,y2:20});
 assert.equal(C.needleProjection({project:map.project},loc,40,100,true),null);
});
test('thermal screening has nine discrete colors and ascending heights; actual station records match cached degree days',()=>{
 const d=JSON.parse(read('atlas-data/thermal-zones.json')),m=JSON.parse(read('atlas-data/climate-metadata.json')),ranges={thermalZone:{min:0,max:8}};
 assert.equal(d.snapshotSha256,m.snapshotSha256);assert.equal(d.count,d.records.length);
 assert.equal(new Set(Array.from({length:9},(_,i)=>C.rgbaColor('thermalZone',i,ranges))).size,9);
 assert.equal(C.beamLength('thermalZone',0,100,ranges),3);assert.equal(C.beamLength('thermalZone',8,100,ranges),40);
 const by=new Map(d.records);let count=0;for(const f of m.files){for(const a of JSON.parse(read('atlas-data/climate-factual/'+f.name))){const h=a[4],c=a[5];if(!Number.isFinite(h)||h<0||h>25000||!Number.isFinite(c)||c<0||c>25000)continue;const z=c>6000?0:c>5000?1:c>3500?2:h<=2000?3:h<=3000?4:h<=4000?5:h<=5000?6:h<=7000?7:8;const candidates=(c>3500?1:h<=4000?1:0)+(h>4000?1:0);if(candidates===1){assert.equal(by.get(a[0]),z);count++;}else assert.equal(by.has(a[0]),false);}}
 assert.equal(count,d.count);
});

test('geography-first rendering preserves station coverage and prioritizes map labels',()=>{const c=read('homepage-climate.js'),g=read('homepage-globe.js');assert.match(c,/for\(const f of stationFeatures\)/);assert.match(c,/\[\.48,\.27,\.12\]/);assert.match(c,/label_country\|label_continent/);assert.ok(c.indexOf('ctx.fillText(name')>c.indexOf('ctx.stroke(g.lines)'));assert.match(g,/boundary_2/);assert.match(g,/climateMode==='coordinates'\?\.95:\.22/);});

test('full NOAA manifest loader validates checksum and rejects damaged shards',async()=>{
 const {webcrypto,createHash}=require('node:crypto');const data=[{id:5,values:[1,2,3,4,5,6]}],bytes=Buffer.from(JSON.stringify(data)),digest='a'.repeat(64),hash=createHash('sha256').update(bytes).digest('hex');let damaged=false;
 const manifest={version:2,year:2024,snapshotSha256:digest,count:1,attempted:1,files:[{name:'noaa-2024-00.json',count:1,sha256:hash}]};
 const sandbox={crypto:webcrypto,TextDecoder,AbortSignal,postMessage:()=>{},fetch:async u=>u.includes('noaa-full/')?{ok:true,arrayBuffer:async()=>{const b=damaged?Buffer.from('[]'):bytes;return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}}:{ok:true,json:async()=>manifest}};
 sandbox.self=sandbox;const context=vm.createContext(sandbox);sandbox.importScripts=()=>vm.runInContext(read('homepage-climate.js'),context);vm.runInContext(read('globe-display-worker.js')+'\nrows=Array(10).fill([]);',context);
 const good=await vm.runInContext('readNoaa("noaa-2024","'+digest+'")',context);assert.equal(good.records.length,1);damaged=true;await assert.rejects(vm.runInContext('readNoaa("noaa-2024","'+digest+'")',context),/checksum mismatch/);
});

test('coverage threshold uses the entire catalogue, not matched NOAA stations',()=>{assert.equal(C.minimumCoverage,.75);assert.equal(C.meetsCoverage('obsRH',{obsRH:4517},20845),false);assert.equal(C.meetsCoverage('obsCold',{obsCold:7563},20845),false);assert.equal(C.meetsCoverage('elevation',{elevation:15633},20845),false);assert.equal(C.meetsCoverage('elevation',{elevation:15634},20845),true);assert.equal(C.meetsCoverage('coordinates',{},20845),true);});
