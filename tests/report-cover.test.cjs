const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {countryCode,allowedLicense,makeCover,reviewedLandmark,wikiImageUrl,landmarks,verifiedDirect,firstQualified,reuseStudyPhoto,pendingPhoto,boundedResult,photoState}=require('../classic/report-cover-presentation.js');
test('country identification is conservative, including flags for global ISO locations',()=>{
 for(const [l,s,c] of [['Jeddah, MK, SAU','SAU_MK.epw','sa'],['Vancouver, BC, CAN','CAN_BC.epw','ca'],['Tokyo, JPN','JPN_Tokyo.epw','jp'],['San Diego, CA, USA','USA_CA.epw','us'],['London, United Kingdom','GBR_London.epw','gb'],['Unknown','ZAF_station.epw','za'],['Unknown','weather.epw',null],['Tokyo, JPN','USA_CA.epw',null]])assert.equal(countryCode(l,s),c);
});
test('photo licences are allowlisted, not guessed',()=>{
 for(const s of ['CC BY 4.0','CC BY-SA 3.0','Public domain','CC0 1.0'])assert.ok(allowedLicense(s));
 for(const s of ['CC BY-NC 4.0','CC BY-ND 4.0','All rights reserved','',null])assert.ok(!allowedLicense(s));
});
test('all report tiers add a cover and real section links, without duplicating sections',()=>{
 for(const type of ['Executive Brief','Engineering Report','Full Report']){
 const d=new JSDOM('<!doctype html><html><head></head><body><main><header><h1>'+type+'</h1><div class="location">Jeddah, MK, SAU</div><p class="meta">8,760 hourly records · Imperial</p><p class="meta">Source archive: Climate.OneBuilding</p></header><section><h2>Design priorities</h2><p>Verified evidence</p><section><h2>Nested topic</h2></section></section><section><h2>Mechanical design</h2></section></main></body></html>').window.document;
 const snapshot={location:'Jeddah, MK, SAU',reportSource:'SAU_MK_test.epw'};
 makeCover(d,snapshot,null,null);makeCover(d,snapshot,null,null);
 assert.equal(d.querySelectorAll('.kq-report-cover').length,1);
 assert.equal(d.querySelectorAll('.kq-report-contents').length,1);
 assert.equal(d.querySelectorAll('.kq-report-contents li').length,2);
 for(const a of d.querySelectorAll('.kq-report-contents li a'))assert.ok(d.querySelector(a.getAttribute('href')));
 assert.match(d.querySelector('.kq-cover-meta').textContent,/SAU_MK_test.epw/);
 assert.match(d.querySelector('.kq-cover-study-details').textContent,/Climate.OneBuilding/);
 assert.equal(d.querySelector('.kq-cover-credit'),null);
 assert.doesNotMatch(d.querySelector('.kq-report-cover').textContent,/illustrative artwork|photograph was not included/i);
 assert.match(d.querySelector('section').textContent,/Verified evidence/);
 assert.equal(d.querySelectorAll('.kq-cover-flag').length,0);
 }
});
test('credited photograph is inserted as safe text with one matching flag',()=>{
 const d=new JSDOM('<html><head></head><body><header><h1>Engineering Report</h1><p class="meta">SAU_station.epw</p></header><section><h2>Evidence</h2></section></body></html>').window.document;
 const png='data:image/png;base64,AA==';
 makeCover(d,{location:'Jeddah, SAU',reportSource:'SAU_station.epw'},png,{data:png,title:'<img onerror=alert(1)> Building',artist:'Author',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',source:'https://commons.wikimedia.org/wiki/File:Example.jpg'});
 assert.equal(d.querySelectorAll('.kq-cover-flag').length,1);
 assert.equal(d.querySelector('.kq-cover-flag').alt,'Flag of Saudi Arabia');
 assert.equal(d.querySelectorAll('[onerror]').length,0);
 assert.match(d.querySelector('.kq-report-contents .kq-cover-credit').textContent,/CC BY 4.0/);
 assert.equal(d.querySelector('.kq-report-cover .kq-cover-credit'),null);
});

test('reviewed city and national fallback records match the country and location',()=>{
 assert.equal(reviewedLandmark('id','Surabaya.Perak, JW, IDN').title,'Heroes Monument, Surabaya, Indonesia');
 assert.equal(reviewedLandmark('id','Bandung, IDN').scope,'national');
 assert.equal(reviewedLandmark('es','Madrid.WS, MD, ESP').scope,'city');
 assert.equal(reviewedLandmark('us','Sandberg-Lancaster, CA, USA').scope,'national');
 assert.equal(reviewedLandmark(null,'Surabaya'),null);
 assert.ok(Object.keys(landmarks).length>=150);
 for(const host of ['thumb.wikimedia.org','upload.wikimedia.org'])assert.ok(wikiImageUrl('https://'+host+'/wikipedia/commons/test.jpg'));
 assert.equal(wikiImageUrl('https://thumb.wikimedia.org.invalid/test.jpg'),null);
});
test('national landmark photo is labeled without implying it is the station',()=>{
 const d=new JSDOM('<html><head></head><body><header><h1>Full Report</h1><p class="meta">USA_station.epw</p></header><section><h2>Evidence</h2></section></body></html>').window.document;
 const photo={...reviewedLandmark('us','Sandberg, CA, USA'),data:'data:image/jpeg;base64,AA==',artist:'Architect of the Capitol',license:'Public domain',source:'https://commons.wikimedia.org/wiki/File:United_States_Capitol_-_west_front.jpg'};
 makeCover(d,{location:'Sandberg, CA, USA',reportSource:'USA_station.epw'},null,photo);
 assert.match(d.querySelector('.kq-cover-hero-note').textContent,/United States · National building reference/);
 assert.match(d.querySelector('.kq-cover-location').textContent,/Sandberg/);
 assert.equal(d.querySelector('.kq-report-cover .kq-cover-credit'),null);
 assert.match(d.querySelector('.kq-report-contents .kq-cover-credit').textContent,/Architect of the Capitol/);
});

test('country photo candidates do not contain hard-coded or unverified author and license records',()=>{
 const p=reviewedLandmark('es','Madrid.WS, MD, ESP');assert.equal(p.file,'Royal Palace of Madrid, facade principal 01.JPG');assert.equal(p.artist,undefined);assert.equal(p.license,undefined);
});

test('Pexels source records are matched to the right country and have source credits',()=>{
 assert.equal(verifiedDirect('id','Surabaya.Perak, JW, IDN').artist,'arif wijaya');
 assert.equal(verifiedDirect('es','Madrid.WS, MD, ESP').artist,'Jorge Urosa');
 assert.equal(verifiedDirect('us','Sandberg, CA, USA').scope,'national');
 assert.equal(verifiedDirect('id','Bandung, IDN').scope,'national');
 assert.equal(verifiedDirect(null,'Madrid'),null);
 for(const [code,location] of [['id','Surabaya'],['es','Madrid'],['us','Sandberg']]){
  const p=verifiedDirect(code,location);
  assert.match(p.url,/^https:\/\/images\.pexels\.com\//);
  assert.equal(p.provider,'Pexels');assert.equal(p.license,'Pexels License');
 }
});
test('no photo means a clean cover with no placeholder hero',()=>{
 const d=new JSDOM('<html><head></head><body><header><h1>Engineering Report</h1><p class="meta">CAN_station.epw</p></header><section><h2>Evidence</h2></section></body></html>').window.document;
 makeCover(d,{location:'Canada',reportSource:'CAN_station.epw'},null,null);
 assert.equal(d.querySelector('.kq-cover-hero'),null);
 assert.equal(d.querySelectorAll('.kq-report-cover').length,1);
});
test('download controls have distinct CSV and PDF groups',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/ace.html'),'utf8');const d=new JSDOM(html).window.document;
 assert.ok(d.querySelector('#weather-atlas #uploadSection #weather-drop'));assert.equal(d.querySelector('#timeseries').firstElementChild.id,'kq-csv-workspace');assert.ok(d.querySelector('#timeseries #kq-csv-workspace #downloadSelectedCSV'));assert.ok(d.querySelector('#timeseries #downloadEngineeringCSV'));assert.ok(d.querySelector('#uploadSection #kq-pdf-workspace #downloadPDFReport'));assert.ok(d.querySelector('#kq-pdf-workspace').hidden);assert.ok(d.querySelector('#weather-drop #fileInput'));assert.match(d.querySelector('#weather-drop').textContent,/Drop it like it's hot\. Which, given your climate file, it probably is\./);
 for(const id of ['parameterSelect','downloadSelectedCSV','downloadAllCSV','downloadBinCSV','downloadPDFReport','pdfReportType','pdfCoverPhoto'])assert.equal(d.querySelectorAll('#'+id).length,1);
});

test('image providers are strictly sequential; successful image stops all later requests',async()=>{
 const calls=[],photo={title:'Architecture',data:'image'};
 const result=await firstQualified([async()=>{calls.push('known');return null;},async()=>{calls.push('Pixabay');return photo;},async()=>{calls.push('Openverse');throw Error('must not call');},async()=>{calls.push('Commons');return null;}]);
 assert.equal(result,photo);assert.deepEqual(calls,['known','Pixabay']);
});
test('failed providers advance once, while cancelled export starts no new provider',async()=>{
 const calls=[];let active=true;
 const result=await firstQualified([async()=>{calls.push(1);throw Error('provider failed');},async()=>{calls.push(2);active=false;return null;},async()=>{calls.push(3);return {}; }],()=>active);
 assert.equal(result,null);assert.deepEqual(calls,[1,2]);
});
test('same study reuses qualifying photo without provider calls; different studies do not share it',async()=>{
 const study={},another={},photo={title:'HD'},other={title:'Other'};let calls=0;
 assert.equal(await reuseStudyPhoto(study,async()=>{calls++;return photo;}),photo);
 assert.equal(await reuseStudyPhoto(study,async()=>{calls++;throw Error('must not call');}),photo);
 assert.equal(await reuseStudyPhoto(another,async()=>{calls++;return other;}),other);
 assert.equal(calls,2);
});

test('printing can proceed even if an optional photo never returns',async()=>{
 const never=new Promise(()=>{});
 assert.equal(await boundedResult(never,15),null);
 assert.equal(await boundedResult(Promise.reject(Error('network')),15),null);
 assert.deepEqual(await boundedResult(Promise.resolve({photo:true}),100),{photo:true});
});
test('photo preparation and export share one inflight provider search',async()=>{
 let calls=0,finish;const snapshot={},photo={title:'HD'};
 const first=pendingPhoto(snapshot,()=>{calls++;return new Promise(resolve=>{finish=resolve;});});
 const second=pendingPhoto(snapshot,()=>{calls++;throw Error('duplicate search');});
 assert.equal(first,second);assert.equal(photoState(snapshot),'preparing');
 await Promise.resolve();assert.equal(calls,1);
 assert.equal(await boundedResult(first,10),null);assert.equal(photoState(snapshot),'preparing');
 finish(photo);assert.equal(await first,photo);assert.equal(await second,photo);
 assert.equal(photoState(snapshot),'ready');assert.equal(await pendingPhoto(snapshot,()=>{throw Error('should reuse');}),photo);
});
test('unavailable photo searches have a cooldown, preventing repeated export requests',async()=>{
 const snapshot={};let count=0;
 assert.equal(await pendingPhoto(snapshot,async()=>{count++;return null;}),null);
 assert.equal(photoState(snapshot),'unavailable');
 assert.equal(await pendingPhoto(snapshot,async()=>{count++;return {}; }),null);assert.equal(count,1);
});

test('PDF export exposes a progress bar beneath its single action, without a separate photo preparation button',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/ace.html'),'utf8');const d=new JSDOM(html).window.document;
 assert.equal(d.querySelector('#preparePDFPhoto'),null);
 const btn=d.querySelector('#downloadPDFReport');assert.equal(btn.nextElementSibling.id,'pdfExportProgress');
 const progress=btn.nextElementSibling.querySelector('progress');assert.equal(progress.max,100);assert.equal(progress.value,0);
 assert.equal(btn.nextElementSibling.hidden,true);
});

test('editorial cover uses selectable text, vector overlays, full-bleed page and the original photo bytes',()=>{
 const d=new JSDOM('<html><head></head><body><header><h1>Engineering Report</h1><p class="meta">8,760 hourly records · Imperial</p></header><section><h2>Evidence</h2></section></body></html>').window.document;
 const data='data:image/jpeg;base64,AA==';
 makeCover(d,{location:'Vancouver.Harbour.CS, BC, CAN',reportSource:'CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025.epw'},'data:image/png;base64,AA==',{data,title:'Actual Canada photograph',scope:'national',artist:'Photographer',license:'Pixabay Content License',source:'https://pixabay.com/photos/canada-1/'});
 const cover=d.querySelector('.kq-report-cover');assert.equal(cover.querySelectorAll('.kq-cover-hero img').length,1);assert.equal(cover.querySelector('.kq-cover-photo-main').getAttribute('src'),data);
 assert.ok(cover.querySelector('.kq-cover-meta .kq-cover-hero-note'));
 assert.equal(cover.querySelector('svg.kq-cover-art').getAttribute('viewBox'),'0 0 1000 1294');
 assert.ok(cover.querySelectorAll('svg.kq-cover-art path').length>=8);
 assert.equal(cover.querySelector('h1').textContent,'Climate & Engineering Intelligence');
 assert.match(cover.querySelector('.kq-cover-location').textContent,/Vancouver Harbour CS/);
 assert.match(cover.querySelector('.kq-cover-meta').textContent,/8,760 hourly records · Imperial/);
 assert.match(cover.querySelector('.kq-cover-hero-note').textContent,/Canada · National building reference/);
 assert.match(d.querySelector('style').textContent,/@page kqCover\{size:letter;margin:0\}/);
 assert.match(d.querySelector('style').textContent,/object-fit:cover/);
 assert.match(d.querySelector('.kq-contents-credit').textContent,/Photographer/);
 assert.equal(cover.querySelector('.kq-cover-credit'),null);
});

test('all three editions have one top-level full-page cover and location section',()=>{
 const maps=require('../classic/report-map-presentation.js');
 const full='<html><head></head><body><header><h1>Full Report</h1><p class="meta">8,760 hourly records · Imperial</p></header><section class="station-location"><h2>Weather station location</h2><p class="meta">Station ID: 712010 · Coordinates: 49.3, -123.1</p></section><section><h2>Evidence</h2></section></body></html>';
 const snapshot={full,location:'Vancouver, BC, CAN',reportSource:'CAN_station.epw',dashboard:{station:{lat:49.3,lon:-123.1}}};
 for(const html of [full,...['Executive Brief','Engineering Report'].map(kind=>'<html><head></head><body><main class="consulting-brief"><header><h1>'+kind+'</h1><p class="meta">8,760 hourly records · Imperial</p></header><section><h2>Evidence</h2></section></main></body></html>')]){
 const doc=new JSDOM(html).window.document;
 maps.normalizeLocation(doc,snapshot);makeCover(doc,snapshot,null,null);
 assert.equal(doc.body.firstElementChild.className,'kq-report-cover kq-cover-no-photo');
 assert.equal(doc.body.children[1].className,'kq-report-contents');
 assert.equal(doc.querySelectorAll('section.station-location').length,1);
 assert.equal(doc.querySelectorAll('.station-map').length,2);
 assert.match(doc.querySelector('.station-location .meta').textContent,/712010/);
 assert.ok([...doc.querySelectorAll('.kq-report-contents li a')].some(a=>a.textContent==='Weather station location'));
 assert.equal(doc.querySelector('.kq-report-cover').parentElement,doc.body);
 }
});
test('map pair is shared in flight; unavailable tiles use attributed geographic basemaps and can retry',async()=>{
 const maps=require('../classic/report-map-presentation.js');
 const s={dashboard:{station:{lat:49.3,lon:-123.1}}};
 const a=maps.getMaps(s,5),b=maps.getMaps(s,5);assert.equal(a,b);
 const pair=await a;assert.ok(pair.globe.fallback&&pair.local.fallback);
 assert.match(decodeURIComponent(pair.globe.url),/49.3000°, -123.1000°/);
 assert.match(decodeURIComponent(pair.local.url),/Natural Earth 1:110m/);
 assert.equal(pair.globe.source,'natural-earth');assert.equal(pair.local.source,'natural-earth');
 assert.match(decodeURIComponent(pair.globe.url),/fill="#e2e7d4"/);
 assert.notEqual(maps.getMaps(s,5),a,'a failed online capture must not be cached permanently');
 assert.deepEqual(await maps.getMaps({dashboard:{station:{lat:100,lon:0}}},5),{});
});

test('PDF export names are concise and distinguish editions while preserving source metadata',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const client=fs.readFileSync(path.join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const formatter=new Function(client.slice(client.indexOf('function prepareReportPrint('),client.indexOf('async function boundedReportMaps'))+';return prepareReportPrint')();
 const snapshot={location:'Vancouver.Harbour.CS, BC, CAN',reportSource:'CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025.epw'};
 for(const [kind,suffix] of [['Executive Brief','Executive'],['Engineering Report','Engineering'],['Full Report','Full']]){
 const doc=new JSDOM('<html><head></head><body><header><h1>'+kind+'</h1></header></body></html>').window.document;
 assert.equal(formatter(doc,snapshot),'KlimaKoIQ_Vancouver_Harbour_BC_CAN_'+suffix);
 assert.equal(doc.title,'KlimaKoIQ_Vancouver_Harbour_BC_CAN_'+suffix);
 }
 const doc=new JSDOM('<html><head></head><body><header><h1>Full Report</h1></header></body></html>').window.document;
 assert.equal(formatter(doc,{location:'São Paulo, BRA',reportSource:'BRA_station.epw'}),'KlimaKoIQ_São_Paulo_BRA_Full');
});

test('quality-rejected Pixabay and Unsplash advance to Wikimedia',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const calls=[],photo={title:'Qualified Commons photo',data:'data:image/jpeg;base64,AA==',scope:'city'};
 // Inject provider outcomes at the actual selector boundary without live network or credentials.
 const patched=source
 .replace("()=>pixabayPhoto(code,snapshot)","()=>mock('Pixabay')")
 .replace("()=>openversePhoto(code)","()=>mock('Openverse')")
 .replace("()=>pixabayPhoto(code,snapshot,locality)","()=>mock('Pixabay city')")
 .replace("()=>openversePhoto(code,locality)","()=>mock('Openverse city')")
 .replace("()=>cityCommonsPhoto(code,locality)","()=>mock('Wikimedia city')")
 .replace("const local=await localPhoto(station,code,locality)","const local=await mock('Wikimedia nearby')")
 .replace("()=>nationalPhoto(code)","()=>mock('Wikimedia national')");
 const mod={exports:{}};new Function('module','mock',patched)(mod,async name=>{calls.push(name);return name==='Wikimedia city'?photo:null;});
 const snapshot={};assert.equal(await mod.exports.discoverPhoto(null,'ca','Vancouver, CAN',()=>true,snapshot),photo);
 assert.deepEqual(calls,['Wikimedia nearby','Pixabay city','Wikimedia city']);
 assert.match(mod.exports.photoDiagnostic(snapshot),/Pixabay city no qualifying photograph.*Wikimedia city qualified/);
 assert.ok(mod.exports.PHOTO_SEARCH_BUDGET_MS===1500);
});
test('canceled photo searches are immediately retryable instead of cached as failures',async()=>{
 const snapshot={},photo={title:'HD'};let active=true;
 assert.equal(await pendingPhoto(snapshot,async()=>{active=false;return null;},()=>active),null);
 assert.equal(photoState(snapshot),'idle');
 assert.equal(await pendingPhoto(snapshot,async()=>photo),photo);
});
test('a timed-out print does not permanently cache a missing photograph',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const patched=source.replace("flagForStudy(snapshot,code),350","Promise.resolve(null),350")
 .replace("()=>selectPhoto(snapshot.dashboard?.station,code,location,active,snapshot)","()=>mock()");
 let finish;const photo={title:'Qualified later',data:'data:image/jpeg;base64,AA==',scope:'national',artist:'Test',license:'Public domain',source:'https://commons.wikimedia.org/wiki/File:Test.jpg'};
 const mod={exports:{}};new Function('module','mock',patched)(mod,()=>new Promise(resolve=>{finish=resolve;}));
 const snap={location:'Vancouver, CAN',reportSource:'CAN_station.epw'};
 const frame=()=>{const w=new JSDOM('<html><head></head><body><header><h1>Engineering Report</h1></header></body></html>').window;Object.defineProperties(w.HTMLImageElement.prototype,{complete:{get:()=>true},naturalWidth:{get:()=>1600},naturalHeight:{get:()=>900},decode:{value:async()=>{}}});return {isConnected:true,contentDocument:w.document};};
 const first=await mod.exports.prepare(frame(),snap,{photo:true,waitMs:5});
 assert.equal(first.photo,false);assert.equal(first.state,'preparing');
 finish(photo);await Promise.resolve();await Promise.resolve();await Promise.resolve();
 const second=await mod.exports.prepare(frame(),snap,{photo:true,waitMs:100});
 assert.equal(second.photo,true);assert.equal(second.state,'ready');
});

test('reviewed Yemen images use original licensed files with city versus national labeling',async()=>{
 const api=require('../classic/report-cover-presentation.js');
 const candidates=api.verifiedCommonsCandidates('ye','Sanaa Intl AP, SH, YEM');
 assert.equal(candidates.length,2);
 for(const p of candidates){assert.equal(p.scope,'city');assert.equal(p.provider,'Wikimedia Commons');assert.ok(api.allowedLicense(p.license));assert.match(p.url,/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//);assert.ok(p.artist);}
 assert.ok(api.verifiedCommonsCandidates('ye','Aden, YEM').every(p=>p.scope==='national'));
 assert.equal(api.verifiedCommonsCandidates('ca','Vancouver').length,0);
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const calls=[],photo={data:'data:image/jpeg;base64,AA==',title:'Qualified second original'};
 const patched=source.replace("()=>directPhoto(p)","()=>mock(p)");
 const mod={exports:{}};new Function('module','mock',patched)(mod,async p=>{calls.push(p.artist);return calls.length===2?photo:null;});
 assert.equal(await mod.exports.discoverPhoto(null,'ye','Sanaa Intl AP, SH, YEM',()=>true,{}),photo);
 assert.deepEqual(calls,['stepnout','Matt May']);
});

test('US city cover never falls back to the Capitol outside Washington DC',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const calls=[];
 const patched=source
 .replace("const local=await localPhoto(station,code,locality)","const local=await mock('nearby')")
 .replace("()=>pixabayPhoto(code,snapshot,locality)","()=>mock('Pixabay city')")
 .replace("()=>openversePhoto(code,locality)","()=>mock('city index')")
 .replace("()=>cityCommonsPhoto(code,locality)","()=>mock('city commons')")
 .replace("()=>pixabayPhoto(code,snapshot,regional)","()=>mock('Pixabay region')")
 .replace("()=>openversePhoto(code,regional)","()=>mock('regional index')")
 .replace("()=>cityCommonsPhoto(code,regional)","()=>mock('regional commons')")
 .replace("()=>unsplashPhoto(code,snapshot,regional)","()=>mock('Unsplash region')")
 .replace("()=>unsplashPhoto(code,snapshot,locality)","()=>mock('Unsplash city')")
 .replace("()=>directPhoto(candidate)","()=>mock('national Pexels')")
 .replace("()=>pixabayPhoto(code,snapshot)","()=>mock('national Pixabay')")
 .replace("()=>nationalPhoto(code)","()=>mock('national Commons')");
 const mod={exports:{}};new Function('module','mock',patched)(mod,async n=>{calls.push(n);return null;});
 assert.equal(await mod.exports.discoverPhoto({lat:32.7,lon:-117.1},'us','San Diego.Intl AP, CA, USA'),null);
 assert.deepEqual(calls,['nearby','Pixabay city','Unsplash city','city commons','city index','Pixabay region','Unsplash region','regional commons','regional index']);
 assert.equal(mod.exports.photoLocality('us','San Diego.Intl AP, CA, USA').city,'San Diego');
 assert.equal(mod.exports.photoLocality('us','Washington, DC, USA').dc,true);
 assert.equal(mod.exports.photoLocality('us','Washington, WA, USA').dc,false);
});

test('report globe and local radius use the same qualified private-engine result',async()=>{
 const api=require('../classic/report-map-presentation.js');
 const q={lat:32.7,lon:-117.1},benchmarking={anchor:q,reference:{name:'Selected'},status:'screened',radiusMiles:25,radiusKm:25*1.609344,peers:[{lat:32.8,lon:-117.1,distanceKm:11.12,station:'P'}],representative:{station:'P'}};
 const study={dashboard:{station:q},benchmarking};assert.equal(api.reportBenchmark(study,q),benchmarking);
 const ring=api.radiusGeometry(q,benchmarking).geometry.coordinates;assert.equal(ring.length,121);
 const rad=Math.PI/180;const north=ring[0];assert.ok(Math.abs((north[1]-q.lat)*rad*6371-benchmarking.radiusKm)<.00001);
 const maps=await api.getMaps(study,5);assert.equal(maps.globe.radiusMiles,25);assert.equal(maps.local.radiusMiles,25);assert.match(decodeURIComponent(maps.local.url),/25 mi search/);
 assert.equal(api.reportBenchmark({...study,benchmarking:{...benchmarking,anchor:{lat:0,lon:0}}},q),null);
 const d=new JSDOM('<html><head></head><body><header><h1>Report</h1></header></body></html>').window.document;api.normalizeLocation(d,study);assert.match(d.querySelector('.station-location').textContent,/25 mi .*1 retained peers/);
});

test('report map accepts expanded 1000-mile radius and stays centered on selected weather station',async()=>{
 const api=require('../classic/report-map-presentation.js');const q={lat:32.7,lon:-117.1};
 const benchmarking={anchor:q,reference:{name:'Selected'},status:'screened',radiusMiles:1000,radiusKm:1000*1.609344,peers:[{lat:40,lon:-117.1,distanceKm:812,station:'P',refNo:1}]};
 const study={dashboard:{station:q},benchmarking};assert.equal(api.reportBenchmark(study,q),benchmarking);
 const maps=await api.getMaps(study,5);assert.equal(maps.globe.radiusMiles,1000);assert.equal(maps.local.radiusMiles,1000);assert.match(decodeURIComponent(maps.local.url),/1000 mi search/);
});


test('cover accepts standard and portrait native-resolution images but rejects tiny thumbnails',()=>{
 const {usablePhotoSize}=require('../classic/report-cover-presentation.js');
 for(const [w,h] of [[1280,720],[720,1280],[1200,1200],[1920,1080]])assert.equal(usablePhotoSize(w,h),true);
 for(const [w,h] of [[640,480],[1199,720],[1920,719],[undefined,1080]])assert.equal(usablePhotoSize(w,h),false);
});

test('Pixabay 429 suppresses subsequent city and national requests during cooldown',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const mod={exports:{}};let requests=0;
 const patched=source.replace('photoLocality,localityMatch,usablePhotoSize,unsplashPhoto,loadPrintPhoto,buildingPhotoEvidence,photoPlaceEvidence,flagForStudy};','photoLocality,localityMatch,usablePhotoSize,unsplashPhoto,loadPrintPhoto,buildingPhotoEvidence,photoPlaceEvidence,pixabayPhoto};');
 new Function('module','window','fetch',patched)(mod,{firebaseAuth:{currentUser:{getIdToken:async()=> 'token'}}},async()=>{requests++;return new Response(JSON.stringify({reason:'rate_limit'}),{status:429,headers:{'Retry-After':'60'}});});
 const snap={};await mod.exports.pixabayPhoto('ca',snap,{city:'Vancouver',region:'British Columbia'});await mod.exports.pixabayPhoto('ca',snap);
 assert.equal(requests,1);assert.match(mod.exports.photoDiagnostic(snap),/rate_limit.*cooldown/);
});


test('Pixabay leads, Unsplash follows, then licensed fallback searches',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const expected=['nearby','Pixabay city','Unsplash city','Wikimedia city','Openverse city'];
 const patched=source
 .replace("const local=await localPhoto(station,code,locality)","const local=await mock('nearby')")
 .replace("()=>pixabayPhoto(code,snapshot,locality)","()=>mock('Pixabay city')")
 .replace("()=>openversePhoto(code,locality)","()=>mock('Openverse city')")
 .replace("()=>cityCommonsPhoto(code,locality)","()=>mock('Wikimedia city')")
 .replace("()=>pixabayPhoto(code,snapshot)","()=>mock('Pixabay')")
 .replace("()=>openversePhoto(code)","()=>mock('Openverse')")
 .replace("()=>nationalPhoto(code)","()=>mock('Wikimedia national')")
 .replace("()=>unsplashPhoto(code,snapshot,locality)","()=>mock('Unsplash city')")
 .replace("()=>unsplashPhoto(code,snapshot)","()=>mock('Unsplash')");
 for(const winner of ['Pixabay city','Unsplash city','Openverse city']){
  const calls=[],photo={title:winner},mod={exports:{}};
  new Function('module','mock',patched)(mod,async name=>{calls.push(name);return name===winner?photo:null;});
  const snap={};assert.equal(await mod.exports.discoverPhoto(null,'ca','Vancouver, CAN',()=>true,snap),photo);
  assert.deepEqual(calls,expected.slice(0,expected.indexOf(winner)+1));
  assert.ok(mod.exports.photoDiagnostic(snap).includes(winner+' qualified'));
 }
});

test('Unsplash uses authenticated provider route and direct attributed image URL preserving ixid',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');const mod={exports:{}};let requested;
 class MockImage{async decode(){} get naturalWidth(){return 1920;}get naturalHeight(){return 1280;}}
 new Function('module','window','fetch','Image',source)(mod,{firebaseAuth:{currentUser:{getIdToken:async()=> 'fixture-token'}}},async(url,init)=>{requested=new URL(url);assert.equal(init.headers.Authorization,'Bearer fixture-token');return new Response(JSON.stringify({provider:'Unsplash',scope:'city',title:'Vancouver tower',url:'https://images.unsplash.com/photo-fixture?w=1080&ixid=abc',source:'https://unsplash.com/photos/test',artistUrl:'https://unsplash.com/@test',artist:'Test',license:'Unsplash License',licenseUrl:'https://unsplash.com/license'}));},MockImage);
 const photo=await mod.exports.unsplashPhoto('ca',{}, {city:'Vancouver',region:'British Columbia'});assert.equal(requested.searchParams.get('provider'),'unsplash');assert.equal(requested.searchParams.get('city'),'Vancouver');assert.equal(new URL(photo.data).searchParams.get('ixid'),'abc');assert.equal(new URL(photo.data).searchParams.get('w'),'1920');assert.equal(photo.artistUrl,'https://unsplash.com/@test');
});


test('selected but blocked image never produces a verified photograph or credit',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const patched=source.replace("flagForStudy(snapshot,code),350","Promise.resolve(null),350").replace("()=>selectPhoto(snapshot.dashboard?.station,code,location,active,snapshot)","()=>mock()");
 const mod={exports:{}};new Function('module','mock',patched)(mod,async()=>({provider:'Pixabay',data:'data:image/jpeg;base64,AA==',title:'Broken',artist:'Test',license:'Test',source:'https://pixabay.com/photos/test'}));
 const w=new JSDOM('<html><head></head><body><header><h1>Engineering Report</h1></header></body></html>').window;
 Object.defineProperty(w.HTMLImageElement.prototype,'decode',{value:async()=>{throw Error('blocked');}});
 const result=await mod.exports.prepare({isConnected:true,contentDocument:w.document},{location:'Vancouver, CAN',reportSource:'CAN_station.epw'},{photo:true,waitMs:50});
 assert.equal(result.photo,false);assert.equal(result.state,'render_failed');assert.equal(w.document.querySelector('.kq-cover-photo-main'),null);assert.ok(w.document.querySelector('.kq-cover-geographic-vector'));assert.equal(result.graphic,true);assert.equal(result.provenance,'procedural_geographic_svg');assert.doesNotMatch(w.document.body.textContent,/Photo: Broken/);
});


test('time-series selection uses private result-only chart and export views without another analysis',()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const code=source.slice(source.indexOf('function applyCachedSeries(){'),source.indexOf('async function draw(){'));
 const doc=new JSDOM('<div id="timeseries"><section class="kq-tab-intelligence kq-decision-rationale">Keep</section><section class="kq-tab-intelligence">Old</section></div><div id="histogram"><section class="kq-tab-intelligence">Old</section></div><button id="downloadSelectedCSV"></button><button id="downloadBinCSV"></button>').window.document;
 const data={labels:['Jan 1'],datasets:[{data:[44]}]},chart={library:'chartjs',config:{data:{datasets:data.datasets}}},payload={content:'Date,Hour ending,relativeHumidity (%)\\n1/1,1,44',filename:'relativeHumidity_SI.csv'};
 const dto={selection:{bins:20,distribution:'frequency',parameter:'dryBulbTemp',series:'hourly'},charts:{},exports:{all:{content:'unchanged'}},seriesViews:{version:1,labels:{hourly:['Jan 1'],monthly:['Jan']},parameters:{relativeHumidity:{modes:{hourly:{chart,panel:'Humidity interpretation'},monthly:{chart,panel:'Monthly humidity'}},histogram:{chart,panel:'Histogram interpretation'},exports:{selected:payload}}}}};
 const selection={...dto.selection,parameter:'relativeHumidity'},study={originalWorkspace:dto};let redraws=0,requests=0,download;
 const api=new Function('study','selection','$','safeHTML','draw','status','controller','analyze','downloadCSVFile',code+';return {changeSeriesView};')(study,selection,id=>doc.getElementById(id),(el,html)=>el.innerHTML=html,()=>redraws++,()=>{},null,()=>requests++,(content,filename)=>download={content,filename});
 api.changeSeriesView();assert.equal(requests,0);assert.equal(redraws,1);assert.deepEqual(dto.charts.weatherChart.config.data,data);assert.match(doc.querySelector('#timeseries').textContent,/KeepHumidity interpretation/);assert.equal(dto.exports.selected,payload);assert.equal(doc.getElementById('downloadBinCSV').disabled,true);doc.getElementById('downloadSelectedCSV').click();assert.deepEqual(download,payload);assert.equal(dto.exports.all.content,'unchanged');
 selection.series='monthly';api.changeSeriesView();assert.equal(requests,0);assert.deepEqual(dto.charts.weatherChart.config.data.labels,['Jan']);assert.match(doc.querySelector('#timeseries').textContent,/Monthly humidity/);
});

test('building images require actual country, city and region evidence',()=>{
 const {buildingPhotoEvidence,photoPlaceEvidence,photoLocality}=require('../classic/report-cover-presentation.js');
 assert.equal(buildingPhotoEvidence('Akmola Kazakhstan office building'),true);
 assert.equal(buildingPhotoEvidence('Akmola Kazakhstan scenic lake'),false);
 assert.equal(buildingPhotoEvidence('AI generated building rendering'),false);
 assert.equal(photoPlaceEvidence('us',{city:'San Diego',region:'California'},'USA San Diego California office building'),true);
 assert.equal(photoPlaceEvidence('us',{city:'San Diego',region:'California'},'USA San Diego Texas office building'),false);
 assert.equal(photoPlaceEvidence('us',{city:'San Diego',region:'California'},'Mexico San Diego California building'),false);
 assert.equal(photoPlaceEvidence('kz',{region:'Akmola Province'},'Kazakhstan Akmola office building'),true);
 assert.equal(photoLocality('ca','Vancouver, BC, CAN').region,'British Columbia');
 assert.equal(photoLocality('kz','Ereymentau, AKM, KAZ').region,'Akmola');
});

test('missing catalogue reference retains the verified-coordinate configured radius, without fabricated peers',async()=>{
 const api=require('../classic/report-map-presentation.js'),q={lat:42.58,lon:10.1},benchmarking={anchor:q,reference:null,status:'unavailable',radiusMiles:10,radiusKm:10*1.609344,peers:[]};
 const study={dashboard:{station:q},benchmarking};assert.equal(api.reportBenchmark(study,q),benchmarking);
 const maps=await api.getMaps(study,5);for(const k of ['globe','local'])assert.equal(maps[k].radiusMiles,10);
 assert.match(decodeURIComponent(maps.local.url),/10 mi search/);
 assert.equal(api.reportBenchmark({...study,benchmarking:{...benchmarking,peers:[{lat:42.6,lon:10.1}]}},q),null);
 const fs=require('node:fs'),path=require('node:path'),read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
 assert.match(read('classic/atlas-ui.js'),/api.radiusGeometry\(q,b\)/);assert.match(read('classic/atlas-ui.js'),/kq-benchmark-radius-line/);assert.match(read('classic/original-workspace-client.js'),/window.kqAtlasBenchmark=/);assert.match(read('classic/ace.html'),/id="atlas-benchmark-note"/);
});

test('country flags retry after transient failures and cache only successful results',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const calls=[],flag='data:image/png;base64,AA==';
 const patched=source.replace("imageData('https://flagcdn.com/w160/'+code+'.png',signal)","mock('w160',code)").replace("imageData('https://flagcdn.com/w320/'+code+'.png',signal)","mock('w320',code)");
 const mod={exports:{}};let available=false;
 new Function('module','mock',patched)(mod,async(size,code)=>{calls.push(size+':'+code);return available?flag:null;});
 const snapshot={};
 assert.equal(await mod.exports.flagForStudy(snapshot,'ca'),null);
 available=true;
 assert.equal(await mod.exports.flagForStudy(snapshot,'ca'),flag);
 assert.equal(await mod.exports.flagForStudy(snapshot,'ca'),flag);
 assert.deepEqual(calls,['w160:ca','w320:ca','w160:ca']);
 assert.equal(await mod.exports.flagForStudy(snapshot,'fr'),flag);
 assert.equal(calls.at(-1),'w160:fr');
});


test('distributed compact wire decoder preserves values, independent arrays and legacy responses',()=>{
 const fs=require('node:fs'),source=fs.readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const start=source.indexOf('function decodeDistributedWire(packet){'),end=source.indexOf('async function pollDistributedReport',start);
 assert.ok(start>=0&&end>start);
 const decode=new Function(source.slice(start,end)+';return decodeDistributedWire;')();
 const arr=Array.from({length:128},(_,i)=>i+0.123456789),str='温度 °C '.repeat(100);
 const report={full:str,brief:str,dashboard:{a:arr,b:[...arr]},originalWorkspace:{version:1}};
 const packet={format:'kq-report-refs-v1',expandedBytes:Buffer.byteLength(JSON.stringify(report)),dict:[str,arr],data:{full:{$kqRef:0},brief:{$kqRef:0},dashboard:{a:{$kqRef:1},b:{$kqRef:1}},originalWorkspace:{version:1}}};
 assert.deepEqual(decode(packet),report);
 const d=decode(packet);assert.notEqual(d.dashboard.a,d.dashboard.b);
 assert.equal(decode(report),report);
 assert.throws(()=>decode({...packet,expandedBytes:1}),/size/);
 assert.throws(()=>decode({...packet,data:{$kqRef:9999}}),/reference/);
 assert.match(source.slice(end),/searchParams\.set\('format','refs-v1'\)/);
});


test('offline Vietnam map preserves actual land, 1000-mile boundary and selected peers; date-line and polar views are finite',()=>{
 const api=require('../classic/report-map-presentation.js');
 const q={lat:16.044,lon:108.199},peer={lat:21.03,lon:105.85,station:'peer',distanceKm:605};
 const benchmarking={radiusMiles:1000,radiusKm:1609.344,peers:[peer],representative:peer};
 for(const site of [{...q,benchmarking},{lat:10,lon:179.9,benchmarking:{...benchmarking,peers:[{lat:10,lon:-179.9,station:'peer',distanceKm:22}]}},{lat:-77.85,lon:166.67,benchmarking:{...benchmarking,peers:[]}}]){
  for(const kind of ['globe','local']){
   const map=api.offlineLocator(site,kind),svg=decodeURIComponent(map.url);
   assert.equal(map.source,'natural-earth');assert.equal(map.radiusMiles,1000);
   assert.match(svg,/Natural Earth 1:110m/);assert.match(svg,/fill="#e2e7d4"/);assert.match(svg,/1000 mi search/);
   assert.match(svg,/stroke="#137b76"/);assert.match(svg,/fill="#c43b42"/);assert.doesNotMatch(svg,/NaN|Infinity/);
   if(site.benchmarking.peers.length)assert.match(svg,/fill="#16834f"|fill="#647b91"/);
  }
 }
});

test('cover building metadata refuses jewelry even with genuine place and architectural tokens',()=>{
 const {buildingPhotoEvidence}=require('../classic/report-cover-presentation.js');
 for(const label of ['San Diego California USA architecture jewelry','Oslo Norway building necklace','Tokyo Japan skyline earrings','London UK cityscape product photography'])assert.equal(buildingPhotoEvidence(label),false);
 assert.equal(buildingPhotoEvidence('Gold Coast Australia architecture skyline'),true);
 assert.equal(buildingPhotoEvidence('San Diego California USA architecture skyline'),true);
});


test('distributed loading state is not queued during engineering or reconnecting',()=>{
 const fs=require('node:fs'),source=fs.readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const start=source.indexOf('function progressView('),end=source.indexOf('function beginLoadingProgress(',start);
 assert.ok(start>=0&&end>start);
 const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',setAttribute(){},removeAttribute(){},style:{setProperty(){}},classList:{toggle(){}}});return nodes.get(id);};
 const state={percent:0,start:performance.now()};
 const progress=new Function('$','document','loadingProgress',source.slice(start,end)+';return progressView;')($,{querySelectorAll:()=>[]},state);
 progress(state,55,'science','Queued','','Queued',{phase:'queued'});
 assert.equal($('kq-load-percent').textContent,'Queued');
 progress(state,75,'science','Calculating','','Engineering',{phase:'engineering'});
 assert.equal($('kq-load-percent').textContent,'75%');
 assert.equal($('kq-load-progress-label').textContent,'Stage progress');
 progress(state,75,'science','Reconnecting','','Connection retry');
 assert.equal($('kq-load-percent').textContent,'75%');
});
test('browser expands lossless gzip packet exactly and rejects truncated or oversized expansion',async()=>{
 const fs=require('node:fs'),zlib=require('node:zlib'),source=fs.readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const start=source.indexOf('function decodeDistributedWire('),end=source.indexOf('async function verifyDistributedSelection(',start);
 assert.ok(start>=0&&end>start);
 const decode=new Function(source.slice(start,end)+';return decodeDeliveredReport;')();
 const expected={full:'<p>Temperature °C</p>'.repeat(2000),dashboard:{value:1.2345678901234567,values:[null,-4.7,0,22.1]}};
 const raw=Buffer.from(JSON.stringify(expected)),packet={format:'kq-report-gzip-v1',expandedBytes:raw.length,data:zlib.gzipSync(raw).toString('base64')};
 assert.deepEqual(await decode(packet),expected);
 assert.deepEqual(await decode(expected),expected);
 await assert.rejects(decode({...packet,expandedBytes:1}),/limit/);
 await assert.rejects(decode({...packet,expandedBytes:28*1024*1024+1}),/Invalid/);
 await assert.rejects(decode({...packet,data:'%%%%'}),/Invalid/);
});
test('selected Atlas EPW fingerprint is verified before report use',async()=>{
 const fs=require('node:fs'),source=fs.readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const start=source.indexOf('async function verifyDistributedSelection('),end=source.indexOf('async function pollDistributedReport(',start);
 assert.ok(start>=0&&end>start);
 const verify=new Function(source.slice(start,end)+';return verifyDistributedSelection;')();
 const epw='LOCATION,Fixture,SCT,GBR,TMY,030080,59.533,-1.633,0,10\n',file=new File([epw],'fixture.epw');
 const hash=require('node:crypto').createHash('sha256').update(epw).digest('hex');
 const report={reportSource:file.name,dashboard:{station:{lat:59.533,lon:-1.633},climateFutureSlice:{epw_sha256:hash}}};
 await verify(report,file,{station:'030080'});
 await assert.rejects(verify({...report,reportSource:'other.epw'},file,{station:'030080'}),/Results withheld/);
 await assert.rejects(verify({...report,dashboard:{...report.dashboard,climateFutureSlice:{epw_sha256:'wrong'}}},file,{station:'030080'}),/Results withheld/);
});


test('new EPW selection discards stale report content and disables exports before analysis',()=>{
 const fs=require('node:fs'),source=fs.readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const start=source.indexOf('function invalidatePreviousStudy('),end=source.indexOf('function choose(',start);
 assert.ok(start>=0&&end>start);
 const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,{disabled:false,textContent:'old',onclick:()=>{}});return nodes.get(id);};
 const charts=new Map([['chart',{destroy(){}}]]),originalPanels=new Map([['climate','empty']]);
 const run=new Function('$','charts','originalPanels','replaceWorkspacePanel','stopPDFProgress','setPDFProgress','let study={old:true},frame=null;const unitEditions=new Map();'+source.slice(start,end)+';invalidatePreviousStudy();return study;');
 assert.equal(run($,charts,originalPanels,(node,html)=>{node.textContent=html;},()=>{},()=>{}),null);
 assert.equal(charts.size,0);assert.equal($('climate').textContent,'empty');assert.equal($('downloadAllCSV').disabled,true);assert.equal($('downloadPDFReport').disabled,true);
 assert.match(source.slice(end,source.indexOf('async function loadSample(',end)),/invalidatePreviousStudy\(\)/);
});

test('SI/IP switches preserve operating inputs and reuse exact cached editions',async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const raw=fs.readFileSync(path.join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const code=raw.slice(raw.indexOf('const unitEditions=new Map'),raw.indexOf('function bindControls()'));
 // Evaluate in an isolated frontend scope with no network.
 const api=new Function('structuredClone','localStorage',`
 let unit='SI',controller=null,requests=0,applied=null,selectedFile={name:'project.epw'},sample='sample.epw',publicWeather=false;
 let settings={workspaceLimitUnit:'SI',workspaceLimits:{indoorHeatC:21,designDeltaC:3,envelopeU:.4,fanAirSpeedMS:1,evapMaxSupplyW:10,electricPrice:null,heatingCOP:3}};
 const selection={tab:'climate',parameter:'dryBulbTemp',series:'hourly',bins:20};
 const $=()=>({classList:{toggle(){}}}),status=()=>{},apply=data=>{applied=data;},analyze=async()=>{requests++;},loadSample=async()=>{requests++;};
 `+code+`
 return {convertWorkspaceLimits,requestSettings,rememberUnitEdition,unitEditionKey,changeUnits,get:()=>({unit,requests,applied,settings}),selection};`)(structuredClone,{setItem(){}});
 const original=api.get().settings.workspaceLimits;
 const ip=api.convertWorkspaceLimits(original,'SI','IP');
 assert.ok(Math.abs(ip.indoorHeatC-69.8)<1e-10);
 assert.equal(ip.designDeltaC,5.4);
 assert.equal(ip.evapMaxSupplyW,70);
 assert.equal(ip.electricPrice,null);
 const restored=api.convertWorkspaceLimits(ip,'IP','SI');
 for(const k of Object.keys(original))if(original[k]!==null)assert.ok(Math.abs(restored[k]-original[k])<1e-10);
 const key=api.unitEditionKey();
 api.rememberUnitEdition({originalWorkspace:{units:'SI'},full:'SI'},key,'SI');
 api.rememberUnitEdition({originalWorkspace:{units:'IP'},full:'IP'},key,'IP');
 await api.changeUnits('IP');
 assert.equal(api.get().requests,0);assert.equal(api.get().applied.full,'IP');
 assert.deepEqual(api.get().settings.workspaceLimits,original);
 assert.equal(api.requestSettings().workspaceLimits.evapMaxSupplyW,70);
 await api.changeUnits('SI');assert.equal(api.get().requests,0);assert.equal(api.get().applied.full,'SI');
 api.selection.bins=40;await api.changeUnits('IP');assert.equal(api.get().requests,1);
});
test('imported TAS and HK EPWs retain regional photo search without an unrelated national fallback',async()=>{
 const fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const api=require('../classic/report-cover-presentation.js');
 const fixtures=[
  {name:'Luncheon Hill Forestry, TAS, AUS',file:'AUS_TAS_Luncheon.Hill.Forestry.959560_TMYx.2011-2025.epw',country:'au',region:'Tasmania',evidence:'Hobart Tasmania Australia historic building',wrong:'Sydney New South Wales Australia building'},
  {name:'Nemuro, HK, JPN',file:'JPN_HK_Nemuro.474200_TMYx.2011-2025.epw',country:'jp',region:'Hokkaido',evidence:'Sapporo Hokkaido Japan historic building',wrong:'Tokyo Japan historic building'}
 ];
 const patched=src
 .replace('const local=await localPhoto(station,code,locality)',"const local=await mock('nearby',locality)")
 .replace("()=>pixabayPhoto(code,snapshot,locality)","()=>mock('Pixabay city',locality)")
 .replace("()=>unsplashPhoto(code,snapshot,locality)","()=>mock('Unsplash city',locality)")
 .replace("()=>cityCommonsPhoto(code,locality)","()=>mock('city Commons',locality)")
 .replace("()=>openversePhoto(code,locality)","()=>mock('city Openverse',locality)")
 .replace("()=>pixabayPhoto(code,snapshot,regional)","()=>mock('Pixabay region',regional)")
 .replace("()=>unsplashPhoto(code,snapshot,regional)","()=>mock('Unsplash region',regional)")
 .replace("()=>cityCommonsPhoto(code,regional)","()=>mock('regional Commons',regional)")
 .replace("()=>openversePhoto(code,regional)","()=>mock('regional Openverse',regional)")
 .replace("()=>nationalPhoto(code)","()=>mock('national',null)");
 for(const fixture of fixtures){
  assert.equal(api.countryCode(fixture.name,fixture.file),fixture.country);
  assert.equal(api.photoLocality(fixture.country,fixture.name).region,fixture.region);
  assert.equal(api.photoPlaceEvidence(fixture.country,{region:fixture.region},fixture.evidence),true);
  assert.equal(api.photoPlaceEvidence(fixture.country,{region:fixture.region},fixture.wrong),false);
  const calls=[],expected={data:'data:image/jpeg;base64,AA==',scope:'region',title:fixture.evidence};
  const mod={exports:{}};
  new Function('module','mock',patched)(mod,async(name,l)=>{
   calls.push({name,region:l?.region});
   if(name==='regional Commons'&&l.region===fixture.region)return expected;
   return null;
  });
  // A ZIP import has no trusted catalogue directory to expand from.
  const snapshot={location:fixture.name,reportSource:fixture.file,benchmarking:{reference:null}};
  assert.equal(await mod.exports.discoverPhoto(null,fixture.country,fixture.name,()=>true,snapshot),expected);
  assert.deepEqual(calls.map(x=>x.name),['nearby','Pixabay city','Unsplash city','city Commons','city Openverse','Pixabay region','Unsplash region','regional Commons']);
  assert.ok(calls.every(x=>x.region===fixture.region));
 }
 assert.equal(api.photoLocality('au','Perth, WA, AUS').region,'Western Australia');
 assert.equal(api.photoLocality('us','Seattle, WA, USA').region,'Washington');
 assert.equal(api.photoLocality('jp','Unknown, XX, JPN').region,'XX');
});

test('offline manifest is complete, attributed, licensed, hashed and HD; incompatible entries are dropped',()=>{
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const index=require('../classic/report-cover-index.js'),dir=path.join(__dirname,'../classic/report-cover-assets');
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'station_covers.json'),'utf8'));assert.deepEqual(index.manifest,manifest);
 function jpegSize(b){let i=2;assert.equal(b.readUInt16BE(0),0xffd8);while(i<b.length){while(b[i]===0xff)i++;const marker=b[i++],n=b.readUInt16BE(i);if([0xc0,0xc1,0xc2].includes(marker))return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];i+=n;}throw Error('Missing JPEG SOF');}
 for(const p of manifest.images){assert.ok(index.validEntry(p));const b=fs.readFileSync(path.join(dir,p.asset));assert.equal(crypto.createHash('sha256').update(b).digest('hex'),p.sha256);assert.deepEqual(jpegSize(b),[p.width,p.height]);for(const field of ['license','attribution_text','source_url','sha256'])assert.equal(index.validEntry({...p,[field]:''}),false);assert.equal(index.validEntry({...p,width:800,height:3000}),false);}
 assert.equal(index.buildIndex([{...manifest.images[0],license:''}]).entries.length,0);
 for(const bad of [{attribution_text:42},{sha256:null},{city:'   '},{title:[]},{station_ids:[474200]},{source_url:'https://commons.wikimedia.org/'}])assert.equal(index.validEntry({...manifest.images[0],...bad}),false);
});
test('spatial index verifies exact station and region, bounds generic neighbors, and handles international date line',()=>{
 const index=require('../classic/report-cover-index.js');
 const sm=index.lookup({lat:-41.149,lon:145.152},'au',{city:'Luncheon Hill Forestry',region:'Tasmania'},'AUS_TAS_Luncheon.Hill.Forestry.959560_TMYx.2011-2025.epw');
 assert.equal(sm[0].scope,'region');assert.ok(sm[0].distanceKm>34&&sm[0].distanceKm<35);
 const nm=index.lookup({lat:43.3306,lon:145.5856},'jp',{city:'Nemuro',region:'Hokkaido'},'JPN_HK_Nemuro.474200_TMYx.2011-2025.epw');
 assert.equal(nm[0].scope,'city');assert.ok(nm[0].distanceKm<1);
 assert.deepEqual(index.lookup({lat:-41.149,lon:145.152},'au',{city:'Luncheon Hill Forestry',region:'Tasmania'},'AUS_TAS_Unknown.123456.epw'),[]);
 assert.deepEqual(index.lookup({lat:-41.149,lon:145.152},'us',{city:'Smithton',region:'Tasmania'},'USA_959560.epw'),[]);
 assert.deepEqual(index.lookup({lat:35,lon:140},'jp',{city:'Nemuro',region:'Hokkaido'},'JPN_X.474200.epw'),[]);
 assert.ok(index.distance(index.point(0,179.99),index.point(0,-179.99))<3);
});
test('bounded export uses no commercial stock lookup and never waits over the shared deadline',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8'),mod={exports:{}},seen=[];
 const patched=source.replace("Wikimedia:async signal=>{for(const p of direct.slice(0,1)){const photo=await directPhoto(p,signal);if(photo)return photo;}return signal.aborted?null:nationalPhoto(code,signal);}","Wikimedia:signal=>mock('Wikimedia',signal)").replace("Wikidata:signal=>wikidataCountryPhoto(code,signal)","Wikidata:signal=>mock('Wikidata',signal)").replace("Openverse:signal=>openversePhoto(code,null,signal)","Openverse:signal=>mock('Openverse',signal)");
 new Function('module','window','mock',patched)(mod,{performance},(name,signal)=>new Promise(resolve=>{seen.push({name,signal});signal.addEventListener('abort',()=>resolve(null),{once:true});}));
 const start=performance.now(),snapshot={reportSource:'CAN_X.123456.epw'};
 assert.equal(await mod.exports.selectPhoto({lat:50,lon:-100},'ca','Unknown, MB, CAN',()=>true,snapshot),null);
 assert.ok(performance.now()-start<1500);assert.ok(seen.length<=3);assert.ok(seen.every(x=>x.signal.aborted));assert.ok(seen.every(x=>!['Pixabay','Unsplash'].includes(x.name)));
 const n=seen.length;await mod.exports.selectPhoto({lat:50,lon:-100},'ca','Unknown, MB, CAN',()=>true,{});assert.equal(seen.length,n);
});
test('geographic vector is deterministic, self-contained, country-specific and not marked as photo',()=>{
 const cover=require('../classic/report-cover-presentation.js');
 for(const [code,lat,lon] of [['au',-41.149,145.152],['jp',43.33,145.58],['aq',-78,12],['no',78,15],['ki',1,179.9],['us',32.7,-117.1]]){
  const snap={dashboard:{station:{lat,lon}}},a=cover.geographicFallback(snap,code),b=cover.geographicFallback(snap,code);assert.equal(a.data,b.data);
  const svg=decodeURIComponent(a.data.split(',')[1]);assert.match(svg,/viewBox="0 0 1600 1022"/);assert.doesNotMatch(svg,/<(?:image|script|foreignObject)\b|href=|https?:\/\/[^"]+(?:jpg|png|woff)/i);assert.equal(a.provenance,'procedural_geographic_svg');assert.equal(a.scope,'geographic');
  const d=new JSDOM('<html><head></head><body><header><h1>Full Report</h1></header></body></html>').window.document;
  cover.makeCover(d,{...snap,location:'Weather station',reportSource:'weather.epw'},null,a);
  assert.ok(d.querySelector('.kq-cover-geographic-vector'));assert.match(d.querySelector('.kq-cover-hero-note').textContent,/not a photograph/);assert.match(d.body.textContent,/Cover provenance: procedural_geographic_svg/);
 }
});

test('geographic world outline is built offline and current with Natural Earth source',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const generated=require('../tools/build-cover-geography.cjs');
 assert.ok(src.includes(generated.generatedLine()));
 assert.ok(generated.worldPath().length>10000);
 const cover=require('../classic/report-cover-presentation.js');
 const svg=decodeURIComponent(cover.geographicFallback({dashboard:{station:{lat:43.33,lon:145.58}}},'jp').data.split(',')[1]);
 assert.ok(svg.includes(generated.worldPath()));
 assert.match(svg,/Natural Earth 1:110m/);
 assert.doesNotMatch(svg,/<(?:image|script|foreignObject)\b|href=|@font-face/i);
});
