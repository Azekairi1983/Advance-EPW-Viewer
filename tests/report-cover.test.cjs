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
 assert.match(d.querySelector('.kq-cover-hero-note').textContent,/Washington, D.C. · National landmark/);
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
 const grid=d.querySelector('.kq-export-grid');assert.ok(grid);const panels=grid.querySelectorAll('.kq-export-panel');assert.equal(panels.length,2);assert.ok(panels[0].querySelector('#downloadSelectedCSV'));assert.ok(panels[1].querySelector('#downloadPDFReport'));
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
 assert.match(cover.querySelector('.kq-cover-hero-note').textContent,/National landmark/);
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
test('map pair is shared within the same study; unavailable tiles use honest coordinate schematics',async()=>{
 const maps=require('../classic/report-map-presentation.js');
 const s={dashboard:{station:{lat:49.3,lon:-123.1}}};
 const a=maps.getMaps(s,5),b=maps.getMaps(s,5);assert.equal(a,b);
 const pair=await a;assert.ok(pair.globe.fallback&&pair.local.fallback);
 assert.match(decodeURIComponent(pair.globe.url),/49.3000°, -123.1000°/);
 assert.match(decodeURIComponent(pair.local.url),/geographic basemap not captured/);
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

test('quality-rejected Pixabay advances to Openverse and then Wikimedia',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const calls=[],photo={title:'Qualified Commons photo',data:'data:image/jpeg;base64,AA==',scope:'national'};
 // Inject provider outcomes at the actual selector boundary without live network or credentials.
 const patched=source
 .replace("()=>pixabayPhoto(code,snapshot)","()=>mock('Pixabay')")
 .replace("()=>unsplashPhoto(code,snapshot)","()=>mock('Unsplash')")
 .replace("()=>openversePhoto(code)","()=>mock('Openverse')")
 .replace("()=>pixabayPhoto(code,snapshot,locality)","()=>mock('Pixabay city')")
 .replace("()=>unsplashPhoto(code,snapshot,locality)","()=>mock('Unsplash city')")
 .replace("()=>openversePhoto(code,locality)","()=>mock('Openverse city')")
 .replace("()=>cityCommonsPhoto(code,locality)","()=>mock('Wikimedia city')")
 .replace("const local=await localPhoto(station)","const local=await mock('Wikimedia nearby')")
 .replace("()=>nationalPhoto(code)","()=>mock('Wikimedia national')");
 const mod={exports:{}};new Function('module','mock',patched)(mod,async name=>{calls.push(name);return name==='Wikimedia national'?photo:null;});
 const snapshot={};assert.equal(await mod.exports.selectPhoto(null,'ca','Vancouver, CAN',()=>true,snapshot),photo);
 assert.deepEqual(calls,['Wikimedia nearby','Pixabay city','Unsplash city','Openverse city','Wikimedia city','Pixabay','Unsplash','Openverse','Wikimedia national']);
 assert.match(mod.exports.photoDiagnostic(snapshot),/Pixabay no qualifying photograph.*Openverse no qualifying photograph.*Wikimedia national qualified/);
 assert.ok(mod.exports.PHOTO_SEARCH_BUDGET_MS>=56500);
});
test('canceled photo searches are immediately retryable instead of cached as failures',async()=>{
 const snapshot={},photo={title:'HD'};let active=true;
 assert.equal(await pendingPhoto(snapshot,async()=>{active=false;return null;},()=>active),null);
 assert.equal(photoState(snapshot),'idle');
 assert.equal(await pendingPhoto(snapshot,async()=>photo),photo);
});
test('a timed-out print does not permanently cache a missing photograph',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const patched=source.replace("flagForStudy(snapshot,code),900","Promise.resolve(null),900")
 .replace("()=>selectPhoto(snapshot.dashboard?.station,code,location,active,snapshot)","()=>mock()");
 let finish;const photo={title:'Qualified later',data:'data:image/jpeg;base64,AA==',scope:'national',artist:'Test',license:'Public domain',source:'https://commons.wikimedia.org/wiki/File:Test.jpg'};
 const mod={exports:{}};new Function('module','mock',patched)(mod,()=>new Promise(resolve=>{finish=resolve;}));
 const snap={location:'Vancouver, CAN',reportSource:'CAN_station.epw'};
 const frame=()=>({isConnected:true,contentDocument:new JSDOM('<html><head></head><body><header><h1>Engineering Report</h1></header></body></html>').window.document});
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
 assert.equal(await mod.exports.selectPhoto(null,'ye','Sanaa Intl AP, SH, YEM',()=>true,{}),photo);
 assert.deepEqual(calls,['stepnout','Matt May']);
});

test('US city cover never falls back to the Capitol outside Washington DC',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const calls=[];
 const patched=source
 .replace("const local=await localPhoto(station)","const local=await mock('nearby')")
 .replace("()=>pixabayPhoto(code,snapshot,locality)","()=>mock('Pixabay city')")
 .replace("()=>unsplashPhoto(code,snapshot,locality)","()=>mock('Unsplash city')")
 .replace("()=>openversePhoto(code,locality)","()=>mock('city index')")
 .replace("()=>cityCommonsPhoto(code,locality)","()=>mock('city commons')")
 .replace("()=>directPhoto(candidate)","()=>mock('national Pexels')")
 .replace("()=>pixabayPhoto(code,snapshot)","()=>mock('national Pixabay')")
 .replace("()=>nationalPhoto(code)","()=>mock('national Commons')");
 const mod={exports:{}};new Function('module','mock',patched)(mod,async n=>{calls.push(n);return null;});
 assert.equal(await mod.exports.selectPhoto({lat:32.7,lon:-117.1},'us','San Diego.Intl AP, CA, USA'),null);
 assert.deepEqual(calls,['nearby','Pixabay city','Unsplash city','city index','city commons']);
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


test('cover accepts useful standard and portrait photographs without admitting tiny or extreme crops',()=>{
 const {usablePhotoSize}=require('../classic/report-cover-presentation.js');
 for(const [w,h] of [[1280,720],[1200,800],[1000,1400],[1920,1080]])assert.ok(usablePhotoSize(w,h),w+'x'+h);
 for(const [w,h] of [[640,480],[1920,400],[1000,2000],[NaN,1000]])assert.equal(usablePhotoSize(w,h),false);
});
test('Pixabay 429 starts a cooldown before another provider request',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const patched=source.replace('localityMatch,usablePhotoSize};','localityMatch,usablePhotoSize,pixabayPhoto};');
 const mod={exports:{}};let calls=0;
 const root={firebaseAuth:{currentUser:{getIdToken:async()=> 'test'}}};
 new Function('module','window','fetch',patched)(mod,root,async()=>{calls++;return new Response(JSON.stringify({reason:'rate_limit'}),{status:429});});
 const snapshot={};
 assert.equal(await mod.exports.pixabayPhoto('ca',snapshot,{city:'Vancouver',region:'British Columbia'}),null);
 assert.equal(await mod.exports.pixabayPhoto('ca',snapshot),null);
 assert.equal(calls,1);
 assert.match(mod.exports.photoDiagnostic(snapshot),/rate_limit.*cooldown/);
});

test('Unsplash follows failed Pixabay and stops subsequent providers on success',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
 const calls=[],photo={provider:'Unsplash',url:'https://images.unsplash.com/photo-test?ixid=fixture',title:'Vancouver building'};
 const patched=source.replace("const local=await localPhoto(station)","const local=await mock('nearby')").replace("()=>pixabayPhoto(code,snapshot,locality)","()=>mock('Pixabay')").replace("()=>unsplashPhoto(code,snapshot,locality)","()=>mock('Unsplash')");
 const mod={exports:{}};new Function('module','mock',patched)(mod,async name=>{calls.push(name);return name==='Unsplash'?photo:null;});
 assert.equal(await mod.exports.selectPhoto(null,'ca','Vancouver, CAN',()=>true,{}),photo);
 assert.deepEqual(calls,['nearby','Pixabay','Unsplash']);
 const d=new JSDOM('<html><head></head><body><header><h1>Full Report</h1></header></body></html>').window.document;
 makeCover(d,{location:'Vancouver, CAN'},null,{...photo,source:'https://unsplash.com/photos/test',artist:'Test Author',artistUrl:'https://unsplash.com/@test',license:'Unsplash License',licenseUrl:'https://unsplash.com/license'});
 assert.equal(d.querySelector('.kq-cover-photo-main').getAttribute('src'),photo.url);
 assert.match(d.querySelector('.kq-cover-credit').textContent,/Test Author on Unsplash/);
});


test('Manually selected Vancouver sample uses the live private engine; no static report payload can be exported',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const sampleCode=source.slice(source.indexOf('async function loadSample(){'),source.indexOf('window.kqBeginAtlasLoad'));
 assert.ok(!sampleCode.includes('original-sample'));
 const calls=[];
 const run=new Function('calls',`let epoch=0,unit='IP',selectedStation=null,selectedFile=null,publicWeather=false,settings={},controller=null;const sample='sample.epw',getAuth=()=>({uid:'test'}),invalidateStudy=()=>calls.push('invalidate'),status=()=>{},switchTab=()=>{},fetch=async url=>({ok:true,blob:async()=>new Blob(['EPW'])}),analyze=async()=>calls.push(selectedFile.name);class File{constructor(parts,name){this.name=name;}};`+sampleCode+';return loadSample') (calls);
 await run();assert.deepEqual(calls,['invalidate','sample.epw']);
});
test('analysis invalidation clears previous study and disables report and CSV exports',()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const code=source.slice(source.indexOf('function invalidateStudy(){'),source.indexOf('async function analyze(){'));
 const test=new Function(`let presetStudy=true,study={full:'old'},frame={remove(){}};const controls=Object.fromEntries(['downloadPDFReport','downloadSelectedCSV','downloadAllCSV','downloadBinCSV'].map(id=>[id,{disabled:false,onclick(){}}]));const $=id=>controls[id],stopPDFProgress=()=>{},setPDFProgress=()=>{};`+code+';invalidateStudy();return {study,frame,controls};')();
 assert.equal(test.study,null);assert.equal(test.frame,null);assert.ok(Object.values(test.controls).every(x=>x.disabled));
 assert.match(source,/async function analyze\(\)\{const user=getAuth\(\);if\(!selectedFile\|\|!user\)return;invalidateStudy\(\);/);
});


test('authentication restores only the preset Vancouver dashboard and never starts engine analysis',()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const handler=source.slice(source.indexOf('function handleAuthState(user)'),source.indexOf('const originalPanels=new Map()'));
 const calls=[];
 const auth=new Function('calls', 'let lastUid=null;const window={kqReleaseSession:()=>calls.push("reset")};const loadPreset=()=>calls.push("preset");const loadSample=()=>{throw Error("Unexpected live sample request");};const analyze=()=>{throw Error("Unexpected analysis");};'+handler+';return handleAuthState;')(calls);
 auth({uid:'A'});assert.deepEqual(calls,['reset','preset']);
 auth({uid:'A'});assert.deepEqual(calls,['reset','preset']);
 auth(null);auth({uid:'B'});assert.deepEqual(calls,['reset','preset','reset','reset','preset']);
 assert.match(source,/onAuthStateChanged\(handleAuthState\)/);
 assert.match(source,/window\.kqAtlasSample=loadSample/);
});
test('bundled Vancouver preset loads actual dashboard data without invoking the analysis endpoint in both unit systems',async()=>{
 const fs=require('node:fs'),path=require('node:path'),root=path.join(__dirname,'../classic');
 const source=fs.readFileSync(path.join(root,'original-workspace-client.js'),'utf8');
 const code=source.slice(source.indexOf('async function loadPreset(){'),source.indexOf('async function loadSample(){'));
 for(const unit of ['SI','IP']){
  const calls=[],sample='CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025.epw';
  const fetch=async url=>{calls.push(url);assert.ok(url==='../'+sample||url.startsWith('original-sample/'));return new Response(fs.readFileSync(path.resolve(root,url)));};
  const run=new Function('unit','sample','fetch','calls','crypto', 'let epoch=0,selectedStation=null,selectedFile=null,publicWeather=false,settings={},controller=null,selection={};const getAuth=()=>({uid:"test"}),invalidateStudy=()=>{},status=()=>{},switchTab=t=>calls.push(t),apply=(d,p)=>{assertFixture(d,p);};function assertFixture(d,p){if(!p||d.originalWorkspace?.version!==1||!Object.keys(d.originalWorkspace.panels).length||!Object.keys(d.originalWorkspace.charts).length)throw Error("Invalid preset dashboard");calls.push("applied preset");}const analyze=()=>{throw Error("Unexpected live analysis");};class File{constructor(parts,name){this.name=name;}};'+code+';return loadPreset;')(unit,sample,fetch,calls,require('node:crypto').webcrypto);
  await run();assert.ok(calls.includes('applied preset'),unit);assert.equal(calls.at(-1),'climate');
 }
});
test('preset PDF download refreshes the current engine instead of printing embedded outdated report',async()=>{
 const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../classic/original-workspace-client.js'),'utf8');
 const guard=source.slice(source.indexOf('if(presetStudy){const file=selectedFile,uid=getAuth()?.uid;await analyze();'),source.indexOf(' const snapshot=study,kind='));
 assert.ok(guard.includes('await analyze()'));
 const run=new Function('mode','calls','return async function(){let presetStudy=true,study={brief:"old"},selectedFile={},uid="A";const getAuth=()=>({uid}),analyze=async()=>{calls.push("analysis");if(mode==="fail"){study=null;return;}if(mode==="switch"){selectedFile={};}presetStudy=false;study={brief:"current"};};'+guard+';calls.push(study.brief);}');
 for(const mode of ['ok','fail','switch']){const calls=[];await run(mode,calls)();assert.deepEqual(calls,mode==='ok'?['analysis','current']:['analysis']);}
});
