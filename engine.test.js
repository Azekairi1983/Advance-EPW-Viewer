const test=require('node:test');
const assert=require('node:assert/strict');
const {analyze,humidityRatio,quantile,windFrequency}=require('./engine');
function fixture({leap=false,missing=false,duplicate=false}={}) {
  const lines=['LOCATION,Test,CA,USA,TMY,123,32,-117,-8,100',...Array(7).fill('HEADER')];
  const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
  for(let m=1;m<=12;m++)for(let d=1;d<=days[m-1];d++)for(let h=1;h<=24;h++){
    const row=Array(35).fill(0);Object.assign(row,{0:2020,1:m,2:d,3:duplicate&&m===1&&d===1&&h===2?1:h,4:60,6:missing&&m===1&&d===1&&h===1?99.9:10,7:5,8:50,9:90000,13:100,14:80,15:20,20:180,21:3,33:h===1&&d===1?2:0,34:1});lines.push(row.join(','));
  }return lines.join('\n');
}
test('hourly solar totals, wet calendar days, degree days and leap years',()=>{
  const result=analyze(fixture());assert.equal(result.annual.solarKWhM2,876);assert.equal(result.monthly[0].solarKWhM2,74.4);assert.equal(result.annual.wetDays,12);assert.equal(result.annual.precipitationMM,24);assert.ok(Math.abs(result.annual.hddC-365*(18.3333333333-10))<1e-8);assert.equal(analyze(fixture({leap:true})).monthly[1].hours,696);
});
test('missing sentinel is excluded and full-year metrics withheld',()=>{const result=analyze(fixture({missing:true}));assert.equal(result.missing.dryBulbTemp,1);assert.equal(result.annual.meanTemperatureC,10);assert.equal(result.annual.hddC,null);});
test('duplicate timestamps rejected',()=>assert.throws(()=>analyze(fixture({duplicate:true})),/out-of-order/));
test('humidity ratio depends on station pressure',()=>{assert.ok(humidityRatio(25,50,85000)>humidityRatio(25,50,101325));assert.ok(Math.abs(humidityRatio(25,50,101325)-9.88)<0.1);});
test('backend returns same analysis as shared engine',async()=>{const server=require('./server');await new Promise(r=>server.listen(0,'127.0.0.1',r));try{const content=fixture();const response=await fetch(`http://127.0.0.1:${server.address().port}/api/analyze`,{method:'POST',body:content});assert.equal(response.status,200);assert.deepEqual(await response.json(),analyze(content));}finally{await new Promise(r=>server.close(r));}});
test('design percentiles, monthly temperature distributions and leap heatmap',()=>{assert.equal(quantile([0,10,20,30],.25),7.5);const r=analyze(fixture({leap:true}));assert.equal(r.charts.design['0.004'],10);assert.equal(r.charts.temperatureDistributions[1].samples,696);assert.equal(r.charts.heatmaps.dryBulbTemp.z.length,24);assert.equal(r.charts.heatmaps.dryBulbTemp.z[0].length,366);assert.ok(r.charts.labels.includes('02-29'));assert.equal(r.charts.diurnal[1][0],10);assert.equal(r.charts.monthlySolar[0][0],74.4);});
test('wind bins reconcile with calm hours and exclude missing direction for moving air',()=>{const r=windFrequency([{windSpeed:0,windDirection:null},{windSpeed:.5,windDirection:360},{windSpeed:2,windDirection:90},{windSpeed:12,windDirection:180},{windSpeed:2,windDirection:null}]);assert.equal(r.valid,4);assert.equal(r.missing,1);assert.equal(r.calmPercent,25);assert.equal(r.counts[0][0],1);assert.equal(r.counts[1][4],1);assert.equal(r.counts[5][8],1);assert.equal(r.percentages.flat().reduce((a,b)=>a+b,0)+r.calmPercent,100);});
test('mid-hour EPW observations retain calendar hour labels',()=>{const f=fixture().split('\n');const row=f[8].split(',');row[4]='30';f[8]=row.join(',');assert.equal(analyze(f.join('\n')).annual.hours,8760);});
test('missing temperatures are not converted to zero on the heatmap',()=>{const r=analyze(fixture({missing:true}));assert.equal(r.charts.design,null);assert.equal(r.charts.heatmaps.dryBulbTemp.z[0][0],null);});
test('worker returns the same analysis as the main engine',()=>{const vm=require('node:vm'),fs=require('node:fs');let response;const context=vm.createContext({self:{postMessage:r=>response=r}});context.importScripts=()=>vm.runInContext(fs.readFileSync(require.resolve('./engine'),'utf8'),context);vm.runInContext(fs.readFileSync(require.resolve('./analysis-worker'),'utf8'),context);const content=fixture();context.self.onmessage({data:content});assert.deepEqual(JSON.parse(JSON.stringify(response.result)),analyze(content));});
test('local backend serves versioned engine and worker scripts',async()=>{const server=require('./server');await new Promise(r=>server.listen(0,'127.0.0.1',r));try{for(const name of ['engine.js','dashboard.js','analysis-worker.js']){const response=await fetch(`http://127.0.0.1:${server.address().port}/${name}?v=2.1`);assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/javascript/);}}finally{await new Promise(r=>server.close(r));}});
test('EPW upload uses native File text and preserves valid UTF-8 content',async()=>{const read=require('./epw-upload');const source=fixture();const file=new File([source],'weather.epw');assert.equal(await read(file),source);assert.equal(analyze(await read(file)).annual.hours,8760);});
test('EPW upload falls back from text to arrayBuffer and explains total read failure',async()=>{const read=require('./epw-upload');const blob=new Blob(['LOCATION,test']);const rejected=()=>Promise.reject(Object.assign(Error('Not accessible'),{name:'NotReadableError'}));assert.equal(await read({name:'test.epw',size:blob.size,text:rejected,arrayBuffer:()=>blob.arrayBuffer()},null),'LOCATION,test');await assert.rejects(read({name:'cloud.epw',size:10,text:rejected,arrayBuffer:rejected},null),/download it to your device/);});
test('EPW upload supports legacy FileReader fallback',async()=>{const read=require('./epw-upload');class FakeReader{readAsText(){this.result='LOCATION,test';this.onload();}}assert.equal(await read({name:'test.epw',size:10},FakeReader),'LOCATION,test');});
test('climate intelligence handles exact thresholds and complete daily means',()=>{const r=analyze(fixture());assert.equal(r.intelligence.coverage.temperature,8760);assert.equal(r.intelligence.extremeDays.summer,0);assert.equal(r.intelligence.comfort.cold,8760);assert.equal(r.intelligence.heatSpells.length,0);assert.equal(r.intelligence.sky.length,12);assert.equal(r.intelligence.daylight.length,12);assert.equal(analyze(fixture({missing:true})).intelligence.extremeDays.summer,null);});
test('temperature shift and envelope conduction remain deterministic',()=>{const {sensitivity,envelopeScreening}=require('./engine');assert.deepEqual(sensitivity([10,20],2,18),{hdd:6,cdd:4});assert.equal(sensitivity([10,null],2),null);assert.deepEqual(envelopeScreening([10,30],.5,18,24),{heatingKWhM2:.004,coolingKWhM2:.003});assert.equal(envelopeScreening([10,30],.5,30,24),null);});
test('NOAA approximate solar geometry and isotropic tilted radiation',()=>{const {solarPosition,tiltedEnergy}=require('./engine');const p=solarPosition(80,12,0,0,0);assert.ok(p.altitude>85&&p.altitude<=90);const northern=solarPosition(172,12,40,-105,-7);assert.ok(northern.altitude>70&&northern.azimuth>165&&northern.azimuth<195);assert.ok(Math.abs(tiltedEnergy(600,1000,100,30,180,90,180)-976.025403784)<1e-6);assert.equal(tiltedEnergy(600,1000,100,-10,180,0,180),100);assert.equal(analyze(fixture()).solarGeometry.monthly.length,12);});
test('paired statistics handle missing values, exact relationships, and constant series',()=>{const {pairedStatistics}=require('./engine');const r=pairedStatistics([[1,3],[2,5],[3,7],[null,9]]);assert.equal(r.n,3);assert.equal(r.r,1);assert.equal(r.slope,2);assert.equal(r.intercept,1);assert.equal(r.rSquared,1);assert.equal(r.rmse,0);assert.equal(pairedStatistics([[1,3],[1,4]]).r,null);assert.equal(analyze(fixture()).statistics.distributions.dryBulbTemp.std,0);});
test('monthly degree-hours and coincident temperature cohorts retain paired coverage',()=>{const r=analyze(fixture());assert.equal(r.coincident.length,5);assert.equal(r.coincident[0].samples,8760);assert.equal(r.coincident[0].meanDewPoint.value,5);assert.equal(r.coincident[0].meanDewPoint.n,8760);assert.equal(r.intelligence.monthlyRisk[0].pairedSamples,744);assert.ok(Math.abs(r.intelligence.monthlyRisk[0].heatingDegreeHours-744*(18.3333333333-10))<1e-7);assert.equal(analyze(fixture({missing:true})).coincident,null);});
test('original workspace retains ten tabs, recommendations, climate statistics and CSV export',()=>{const fs=require('node:fs'),vm=require('node:vm'),engine=require('./engine'),html=fs.readFileSync(require('node:path').join(__dirname,'ace.html'),'utf8');assert.deepEqual([...html.matchAll(/class="tab(?: active)?" data-tab="([^"]+)"/g)].map(m=>m[1]),['weather-atlas','timeseries','histogram','psychro','climate','hdd-cdd','advanced','water','daylighting','heatmaps','windrose']);assert.match(html,/class="tab active" data-tab="weather-atlas"/);const elements=new Map();const element=()=>({style:{},classList:{add(){},remove(){}},appendChild(){},append(){},prepend(){},after(){},addEventListener(){},innerHTML:'',textContent:'',value:'',disabled:false,querySelector(){return element();},querySelectorAll(){return [];}});const document={documentElement:{classList:{add(){},remove(){}}},readyState:'loading',getElementById(id){if(!elements.has(id))elements.set(id,element());return elements.get(id);},addEventListener(){},querySelector(){return {dataset:{tab:'climate'}};},querySelectorAll(){return [];},createElement:element};const ctx=vm.createContext({document,console:{log(){},warn(){},error(){}},KlimaEngine:engine,setTimeout,clearTimeout,Blob});ctx.window=ctx;ctx.addEventListener=()=>{};for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))if(m[1].trim())vm.runInContext(m[1],ctx);ctx.source=fixture();ctx.summary=engine.analyze(ctx.source);vm.runInContext('parseEPWFile(source,"test.epw",summary); downloadCSVFile=(content,name)=>{window.exported={content,name}};downloadAllCSV();',ctx);assert.match(elements.get('design-recommendations').innerHTML,/Comprehensive Design Recommendations/);assert.ok(elements.get('statistical-analysis').innerHTML.length>1000);assert.equal(elements.get('downloadAllCSV').disabled,false);assert.equal(ctx.exported.content.trim().split('\n').length,8761);assert.match(ctx.exported.name,/all_parameters/);});


test('scientific report is built from validated EPW evidence for normal, leap and incomplete years',()=>{
 const report=require('./scientific-report');
 for(const options of [{},{leap:true},{missing:true}]){
   const result=analyze(fixture(options)),html=report.render(result,'<test.epw>');
   assert.match(html,/&lt;test\.epw&gt;/);
   assert.match(html,/Design priorities/);
   assert.match(html,/Coincident weather and control opportunities/);
   assert.match(html,/Economizer candidate exposure/);
   assert.doesNotMatch(html,/\bNaN\b|\bundefined\b/);
   assert.equal((html.match(/<section(?:\s[^>]*)?>/g)||[]).length,(html.match(/<\/section>/g)||[]).length);
   assert.equal(result.supplemental.enthalpy.n,options.missing?8759:result.annual.hours);
   if(options.missing){assert.equal(result.annual.hddC,null);assert.match(html,/Not available/);}
 }
});
test('optional missing EPW weather values are withheld independently',()=>{
 const lines=fixture().split('\n');
 for(let i=8;i<lines.length;i++){const row=lines[i].split(',');row[12]='9999';row[24]='9999';row[25]='77777';row[30]='999';row[32]='999';lines[i]=row.join(',');}
 const r=analyze(lines.join('\n'));
 for(const key of ['horizontalInfrared','visibility','ceilingHeight','snowDepth','albedo']){assert.equal(r.supplemental.fields[key].n,0);assert.equal(r.supplemental.fields[key].mean,null);}
 assert.equal(r.annual.temperatureSamples,8760);assert.equal(r.annual.solarKWhM2,876);
});
test('workspace retains PDF and CSV exports and waits for sign-out before relative navigation',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'ace.html'),'utf8');
 assert.doesNotMatch(html,/id="downloadReport"|getElementById\('downloadReport'\)/);
 assert.match(html,/id="downloadPDFReport"/);assert.match(html,/id="downloadAllCSV"/);
 assert.match(html,/KlimaScientificReport\.open\(window\.currentQualityResult/);
 assert.match(html,/await window\.firebaseAuth\.signOut\(\);[\s\S]*?new URL\('\.\/index\.html\?v=2\.9\.7#signin'/);
});

test('EPW reads are attempted even with zero browser size and distinguish invalid content',async()=>{const read=require('./epw-upload');const source=fixture();assert.equal(await read({name:'weather.epw',size:0,text:async()=>source},null),source);await assert.rejects(read({name:'empty.epw',size:0,text:async()=>''},null),/No usable EPW text/);await assert.rejects(read({name:'invalid.epw',size:10,text:async()=>'<html>'},null),/LOCATION header/);});

test('consolidated charts preserve the annual calendar, palette and wind denominator',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),source=fs.readFileSync(require('node:path').join(__dirname,'dashboard.js'),'utf8');
 const ctx={window:{},document:{},Plotly:{}};vm.createContext(ctx);
 vm.runInContext(source+'\nwindow.spec={kqHeatSpec,kqWindSpec};',ctx);
 for(const opts of [{},{leap:true},{missing:true}]){
  const r=analyze(fixture(opts)),h=ctx.window.spec.kqHeatSpec(r,'temperature',true,true),w=ctx.window.spec.kqWindSpec(r,'annual',true);
  assert.equal(h.trace.z.length,24);assert.equal(h.trace.z[0].length,r.annual.hours/24);assert.equal(h.trace.x.length,r.annual.hours/24);
  assert.equal(h.trace.colorscale[0][1],'#173b77');assert.equal(h.trace.colorscale.at(-1)[1],'#a82435');
  assert.equal(w.valid+w.missing,r.annual.hours);
  const total=w.traces.flatMap(t=>t.r).reduce((sum,v)=>sum+v,0)+(w.valid?100*w.calm/w.valid:0);
  if(w.valid)assert.ok(Math.abs(total-100)<1e-8);
 }
});
test('startup screen waits for authentication and DOM readiness',()=>{
 const fs=require('node:fs'),html=fs.readFileSync(require('node:path').join(__dirname,'ace.html'),'utf8');
 const source=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].find(m=>m[1].includes('function finishKqStartup'))[1];
 for(const method of ['showMainApp','showAuthOverlay']){
  let ready,hidden=false;const classes=new Set(['kq-booting']);
  const nodes={authOverlay:{classList:{add(){},remove(){}},style:{}},mainApp:{style:{}},userWelcome:{},'kq-startup':{get hidden(){return hidden},set hidden(v){hidden=v}}};
  const doc={readyState:'loading',getElementById:id=>nodes[id],documentElement:{classList:{remove:x=>classes.delete(x)}},addEventListener(){}};
  const win={addEventListener:(event,f)=>{if(event==='DOMContentLoaded')ready=f;}};
  const boot=new Function('document','window','setTimeout',source+'\nreturn {showMainApp,showAuthOverlay};')(doc,win,()=>{});
  boot[method]();assert.equal(hidden,false);ready();assert.equal(hidden,true);assert.equal(classes.has('kq-booting'),false);
 }
 assert.equal((html.match(/class="tab(?: active)?" data-tab="/g)||[]).length,11);assert.match(html,/class="tab active" data-tab="weather-atlas"/);
 assert.doesNotMatch(html,/id="downloadReport"/);
});

test('unit-aware shared study and Wainwright reference conversions',()=>{
 const E=require('./engine'),S=require('./climate-study'),P=require('./scientific-report');
 const r=analyze(fixture()),si=S.build(r,true),ip=S.build(r,false),metric=(b,id)=>b.rows.find(m=>m.id===id);
 assert.ok(Math.abs(S.cv(12.921,'delta',false)-23.2578)<1e-8);
 assert.ok(Math.abs(S.cv(5521,'degreeDay',false)-9937.8)<1e-8);
 assert.ok(Math.abs(S.cv(59,'degreeDay',false)-106.2)<1e-8);
 assert.equal(E.zones(5400,800,5521).ashrae,'7');
 assert.equal(E.zones(5400,800,5521).necb,'7A');
 assert.equal(E.zones(4770,800,4881).ashrae,'6');
 const rh=S.regression({slope:-.7477,intercept:70,rmse:16.607},'temperature','percent',false);
 assert.ok(Math.abs(rh.slope+.4153888889)<1e-8);assert.ok(Math.abs(rh.intercept-83.29244444)<1e-6);
 assert.ok(Math.abs(metric(ip,'hdd').value-metric(si,'hdd').value*1.8)<1e-8);
 const pdf=P.render(r,'synthetic.epw',false),csv=S.csv(ip);
 assert.ok(pdf.includes(metric(ip,'hdd').display));assert.ok(csv.includes(String(metric(ip,'hdd').value)));
 assert.ok(pdf.includes('Mean dry bulb by month'));assert.equal(si.monthlyHeat.length,24);assert.equal(si.monthlyHeat[0].length,12);
 assert.ok(S.heatSVG(si).startsWith('<svg'));assert.ok(!pdf.includes('NaN'));
 const incomplete=S.build(analyze(fixture({missing:true})),false);assert.equal(metric(incomplete,'hdd').display,'Not available');
 assert.equal(r.intelligence.comfort.mild+r.intelligence.comfort.hot+r.intelligence.comfort.cold+r.intelligence.comfort.other+r.intelligence.comfort.missing,r.annual.hours);
});

test('weather-normalized outdoor air, recovery and plant temperature opportunities',()=>{
 const E=require('./engine'),S=require('./climate-study'),P=require('./scientific-report');
 const r=analyze(fixture()),o=E.operationsStudy(r.exposure.samples),study=S.build(r,true);
 assert.equal(o.n,8760);
 assert.ok(o.annual.sensibleHeat>0);
 assert.equal(o.annual.sensibleCool,0);
 assert.ok(Math.abs(o.annual.recovery-o.annual.sensibleHeat*.7)<1e-6);
 assert.equal(E.operationsStudy(r.exposure.samples,{heatRecoveryEfficiency:0}).annual.recovery,0);
 assert.equal(o.towerFull.hours+o.towerPartial.hours+o.towerNone.hours,o.towerFull.n);
 assert.equal(r.solarOptions.length,6);
 assert.ok(Math.abs(r.solarOptions[0].total-r.annual.solarKWhM2)<1e-7);
 assert.equal(r.persistence.lags.length,7);
 const row=study.rows.find(x=>x.id==='oaHeat');
 assert.ok(P.render(r,'test.epw').includes(row.display));
 assert.ok(S.csv(study).includes('oaHeat'));
 assert.equal(E.operationsStudy(analyze(fixture({missing:true})).exposure.samples).annual,null);
 const cold=fixture().split('\n').map((line,i)=>{if(i<8)return line;const r=line.split(',');r[6]='-20';r[7]='-25';return r.join(',');}).join('\n');
 const c=analyze(cold),co=E.operationsStudy(c.exposure.samples);
 assert.equal(co.backupRun.max,8760);
 assert.equal(co.towerFull.n,0);
 assert.equal(c.persistence.freezeTransition.p,100);
 assert.equal(c.persistence.cold.complete,0);
});

test('predesign envelope, water and seven-discipline report agreement',()=>{
 const E=require('./engine'),S=require('./climate-study'),P=require('./scientific-report');
 const source=fixture().split('\n').map((line,i)=>{if(i<8)return line;const v=line.split(',');v[6]='-20';v[7]='-25';return v.join(',');}).join('\n');
 const r=analyze(source),b=S.build(r,true),ip=S.build(r,false),poor=S.build(r,true,{windowU:2.5}),metric=(s,id)=>s.rows.find(x=>x.id===id);
 assert.ok(Math.abs(metric(b,'wallHeat').value-.3*41*8760/1000)<1e-6);
 assert.equal(metric(b,'windowCond').value,0);
 assert.equal(metric(poor,'windowCond').value,8760);
 assert.equal(metric(b,'freezeIndex').value,7300);
 assert.ok(Math.abs(metric(b,'roofYield').value-19.2)<1e-8);
 assert.ok(Math.abs(metric(ip,'wallHeat').value-metric(b,'wallHeat').value*.316998)<1e-6);
 assert.equal(b.disciplines.length,7);assert.equal(b.façade.length,4);
 const pdf=P.render(r,'synthetic.epw'),csv=S.csv(b);
 for(const d of b.disciplines){assert.ok(pdf.includes(d.title));assert.ok(csv.includes(d.title));}
 assert.equal(metric(S.build(analyze(fixture({missing:true})),true),'wallHeat').value,null);
});

test('shared visual atlas, structural screening and normalized economics',()=>{
 const S=require('./climate-study'),P=require('./scientific-report');
 for(const opts of [{},{leap:true},{missing:true}]){
  const r=analyze(fixture(opts)),b=S.build(r,true),ip=S.build(r,false,{electricPrice:.3,heatingCOP:4}),metric=(study,id)=>study.rows.find(v=>v.id===id);
  assert.ok(b.visuals.length>=8&&b.visuals.length<=15);assert.equal(new Set(b.visuals.map(v=>v.id)).size,b.visuals.length);assert.ok(b.visuals.every(v=>v.series.some(s=>s.values.some(Number.isFinite))));assert.equal(b.disciplines.length,7);assert.equal(b.matrices.length,4);assert.equal(b.matrices[0].counts.flat().reduce((a,b)=>a+b,0),r.annual.temperatureSamples);
  assert.ok(b.visuals.every(v=>v.series.every(s=>s.values.length===v.labels.length)));
  assert.equal(S.seasonalWind(r).length,5);assert.ok(metric(b,'windPressureMax').value>=0);
  if(!opts.missing){assert.ok(Math.abs(metric(ip,'cost0').value-metric(b,'cost0').value*2*.09290304)<1e-6);assert.ok(Math.abs(metric(ip,'cost1').value-metric(ip,'cost0').value*2.5/4)<1e-6);}
  else assert.equal(metric(b,'cost0').value,null);
  const report=P.render(r,'test.epw'),csv=S.csv(b);
  assert.match(report,/Outdoor psychrometric distribution/);assert.match(report,/Normalized outdoor-air heating and cooling/);assert.match(report,/Structural and civil engineering/);
  assert.match(csv,/Chart","Series","Category","Value","Unit/);assert.doesNotMatch(report,/\bNaN\b|\bundefined\b/);
 }
});
test('single EPW ZIP reader accepts stored and deflated entries',async()=>{
 const read=require('./epw-upload'),{deflateRawSync}=require('node:zlib'),source=Buffer.from(fixture()),name=Buffer.from('weather.epw');
 for(const method of [0,8]){
  const data=method===0?source:deflateRawSync(source),local=Buffer.alloc(30),central=Buffer.alloc(46),end=Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(method,8);local.writeUInt32LE(data.length,18);local.writeUInt32LE(source.length,22);local.writeUInt16LE(name.length,26);
  central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(method,10);central.writeUInt32LE(data.length,20);central.writeUInt32LE(source.length,24);central.writeUInt16LE(name.length,28);
  end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(46+name.length,12);end.writeUInt32LE(30+name.length+data.length,16);
  const zip=new File([local,name,data,central,name,end],'weather.zip');
  assert.equal(await read(zip),source.toString());
 }
 await assert.rejects(read(new File(['not zip'],'bad.zip')),/Invalid ZIP/);
});

test('monthly hourly matrices retain valid counts and affine temperature conversion',()=>{
 const S=require('./climate-study'),r=analyze(fixture()),si=S.build(r,true),ip=S.build(r,false);
 for(const m of si.matrices){assert.equal(m.z.length,24);assert.equal(m.z[0].length,12);assert.equal(m.counts.flat().reduce((a,b)=>a+b,0),8760);assert.ok(!S.matrixSVG(m).includes('NaN'));}
 assert.ok(Math.abs(ip.matrices[0].z[0][0]-si.matrices[0].z[0][0]*1.8-32)<1e-8);
 assert.ok(S.csv(si).includes('Monthly hourly matrix'));
});

test('weather-conditioned design reasoning is shared by charts, report and export',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),b=S.build(r,true),ip=S.build(r,false);
 assert.ok(b.visuals.every(v=>typeof v.interpretation==='string'&&v.interpretation.length>60));
 assert.ok(b.disciplines.every(v=>typeof v.evidence==='string'&&v.evidence.length>0));
 assert.ok(b.matrices.every(v=>typeof v.interpretation==='string'));
 assert.match(b.interpretations.degree,/heating/i);
 assert.match(b.interpretations.cold,/No recorded hour crosses/);
 assert.match(ip.interpretations.temperature,/°F/);
 assert.match(P.render(r,'test.epw'),/Design interpretation/);
 assert.match(S.csv(b),/Analytical topic/);
});

test('calendar-safe degree-days, pressure-aware psychrometrics and scheduled condensate',()=>{
 const S=require('./climate-study'),r=analyze(fixture()),q=S.degreeStudy(r),si=S.psychroSpec(r,true),ip=S.psychroSpec(r,false);
 assert.ok(Math.abs(q.hdd-r.annual.hddC)<1e-7);assert.ok(Math.abs(q.cdd-r.annual.cddC)<1e-7);assert.equal(q.days,365);assert.equal(si.n,8760);assert.equal(si.curves.length,10);
 assert.ok(Math.abs(ip.y[0]-7*si.y[0])<1e-8);assert.ok(Math.abs(ip.x[0]-(1.8*si.x[0]+32))<1e-8);
 assert.equal(S.degreeStudy(analyze(fixture({leap:true}))).days,366);assert.equal(S.degreeStudy(analyze(fixture({missing:true}))).hdd,null);
 const zero=S.coilStudy(r,{airflowM3s:0}),off=S.coilStudy(r,{schedule:Array(24).fill(false)});assert.equal(zero.total,0);assert.equal(off.total,0);
 assert.equal(S.coilStudy(r).scheduled,8760);assert.ok(S.csv(S.build(r,true)).includes('Condensate model'));
});

test('adaptive global rules gate findings and share evidence with reports',()=>{
 const S=require('./climate-study'),P=require('./scientific-report');
 function weather(lat,temp,dew,rain,windBad=false,missing=false,elev=100){
  const lines=fixture().split('\n');lines[0]=['LOCATION','Synthetic','Test','XXX','TMY',123,lat,0,0,elev].join(',');
  for(let i=8;i<lines.length;i++){const x=lines[i].split(','),m=+x[1],h=+x[3],t=temp(m,h),dp=Math.min(t,dew(m,h));x[6]=missing&&i===8?99.9:t;x[7]=dp;x[8]=Math.min(100,100*Math.exp(17.625*dp/(243.04+dp)-17.625*t/(243.04+t)));x[9]=Math.round(101325*Math.exp(-elev/8434));x[21]=windBad&&[1,3,6,10,11,12].includes(m)?0:3;x[33]=rain(m,h);x[34]=1;lines[i]=x.join(',');}
  return analyze(lines.join('\n'));
 }
 const cases=[
 ['continental',53,m=>m>=5&&m<=9?23:-20,m=>m>=5&&m<=9?12:-24,()=>0,'heating','freeze'],
 ['polar',78,()=>-12,()=>-17,()=>0,'heating','freeze'],
 ['marine',49,()=>12,()=>11,()=>0,'heating','damp',true],
 ['tropical',2,()=>32,()=>25,()=>.2,'latent','latent'],
 ['monsoon',12,()=>30,()=>24,m=>m===1?0:.3,'latent','latent'],
 ['humid subtropical',30,m=>m>=4&&m<=10?32:16,()=>22,()=>.1,'latent','latent'],
 ['hot dry',24,()=>39,()=>8,()=>0,'cooling','dry-heat'],
 ['high altitude',-16,()=>10,()=>3,()=>0,'heating','altitude',false,false,2500],
 ['southern',-40,m=>[12,1,2].includes(m)?30:10,()=>7,()=>0,'heating','heating'],
 ['incomplete',35,()=>32,()=>22,()=>0,'unknown','quality',false,true]
 ];
 for(const [name,lat,t,dp,rain,dominant,rule,windBad=false,missing=false,elev=100] of cases){
  const r=weather(lat,t,dp,rain,windBad,missing,elev),b=S.build(r,true),html=P.render(r,name),csv=S.csv(b);
  assert.equal(b.climate.dominant,dominant,name);assert.ok(b.findings.some(f=>f.id===rule),name);
  if(dominant==='cooling')assert.equal(b.findings[0].id,'cooling',name);
  if(windBad){assert.equal(r.quality.windMonths.length,6);assert.equal(r.annual.meanWindMS,null);assert.ok(b.suppressed.some(x=>x.id==='wind'));}
  const eq=b.localAI.recommendations;
  const brief=P.renderBrief(r,name+'.epw',true,{},b),summary=brief.split('02 / DESIGN CONDITIONS')[0];assert.equal(b.disciplineBrief.length,9);assert.ok(b.disciplineBrief.every(g=>g.topics.every(q=>q.verify&&q.action&&q.meaning)));const hvac=b.disciplineBrief[0];if(['tropical','hot dry'].includes(name))assert.ok(!hvac.topics.some(x=>x.title==='Low-ambient capacity and protection'));if(name==='polar')assert.ok(hvac.topics.some(x=>x.title==='Low-ambient capacity and protection'));if(name==='incomplete')assert.match(hvac.topics[0].meaning,/withheld/);for(const title of ['Architecture &amp; passive design','Building envelope &amp; moisture','Plumbing, water &amp; drainage','Electrical &amp; utilities','Civil, structural &amp; site resilience','Controls, testing &amp; commissioning','Energy modelling &amp; efficiency'])assert.ok(summary.includes(title),name+' '+title);for(const item of eq)assert.ok(summary.includes(item.equipment.replace(/&/g,'&amp;')),name+' missing executive system '+item.id);if(name==='incomplete')assert.match(summary,/No qualified climate-ranked option/);if(name==='hot dry')assert.doesNotMatch(summary,/Cold-climate heating and low-ambient capacity|Heat-recovery frost control/);assert.doesNotMatch(brief,/Train n|Neural RMSE|Standardized predictor/);
  if(name==='hot dry'){assert.equal(eq[0].id,'cooling');assert.ok(eq.some(x=>x.id==='dry'));assert.ok(!eq.some(x=>['heating','freeze','frost','latent'].includes(x.id)));assert.ok(!eq.some(x=>/cold-climate|backup heating/i.test(x.equipment)));}
  if(['tropical','monsoon','humid subtropical'].includes(name)){assert.equal(eq[0].id,'latent');assert.ok(!eq.some(x=>x.id==='heating'||x.id==='freeze'||x.id==='frost'));}
  if(['continental','polar'].includes(name)){assert.equal(eq[0].id,'heating');assert.ok(eq.some(x=>x.id==='freeze'));}
  if(name==='marine')assert.ok(eq.some(x=>x.id==='marine'));
  if(name==='high altitude')assert.ok(eq.some(x=>x.id==='altitude'));
  if(name==='incomplete')assert.equal(eq.length,0);
  for(const x of eq.filter(x=>x.coolingExposureShare!==undefined))assert.ok(x.coolingExposureShare>=0&&x.coolingExposureShare<=1,name+' weighted exposure');
  if(name==='hot dry')assert.ok(eq.some(x=>x.id==='absorption'));
  if(name==='tropical')assert.ok(eq.some(x=>x.id==='desiccant'));
  if(name==='polar')assert.ok(eq.some(x=>x.id==='ground'));
  for(const x of eq){assert.ok(html.includes(x.equipment)&&csv.includes(x.equipment),name+' '+x.id);assert.ok(x.source&&csv.includes(x.source),name+' source '+x.id);} if(name==='hot dry'){assert.ok(eq.some(x=>x.id==='heat-rejection'));assert.ok(eq.some(x=>x.id==='cool-reset'));assert.ok(!eq.some(x=>x.id==='radiant'));} if(name==='tropical'){assert.ok(eq.some(x=>x.id==='radiant'));assert.ok(eq.some(x=>x.id==='cool-reset'));} if(name==='polar')assert.ok(eq.some(x=>x.id==='heat-reset'));
  if(name==='hot dry'){assert.equal(b.climate.koppen,null);assert.ok(b.suppressed.some(x=>x.id==='freeze'));assert.ok(b.suppressed.some(x=>x.id==='snow'));}
  if(lat<0)assert.equal(b.climate.seasons[0].name,'Summer');
  for(const f of b.findings){assert.ok(html.includes(f.title)&&csv.includes(f.title),name+' '+f.id);}
  assert.doesNotMatch(html,/\\bNaN\\b|>undefined</);
 }
});

test('design weather sources are independent, matched and explicitly confirmed',()=>{
 const D=require('./design-weather'),E=require('./engine'),S=require('./climate-study');
 const base=fixture().split('\n');const h=Array(16).fill(''),c=Array(32).fill(''),x=Array(27).fill('');h[1]=-5;h[2]=-3;c[2]=35;c[3]=22;
 base[1]=['DESIGN CONDITIONS',1,'ASHRAE Handbook 2025','Heating',...h,'Cooling',...c,'Extremes',...x].join(',');
 const r=analyze(base.join('\n')),embedded=S.build(r,true);
 assert.equal(embedded.design.active,true);assert.equal(embedded.design.year,2025);assert.equal(embedded.design.table.find(x=>x.id==='heat99.6').rawAshrae,-5);
 const supplied=D.importStation({licensed:true,year:2025,source:'Synthetic licensed-data test',period:'1991-2020',station:{name:'Test',id:'123',latitude:32,longitude:-117,elevation:100},values:{'heat99.6':-8}});
 const q=S.build(r,false,{designStation:supplied});
 assert.equal(q.design.active,true);assert.equal(q.design.table.find(x=>x.id==='cool0.4').rawAshrae,null);assert.equal(q.design.table.find(x=>x.id==='heat99.6').rawAshrae,-8);
 const weak=D.importStation({licensed:true,year:2025,source:'Synthetic',period:'1991-2020',station:{name:'Other',id:'999',latitude:40,longitude:-117,elevation:100},confirmed:true,values:{'heat99.6':-8}});
 assert.equal(weak.confirmed,false);assert.equal(S.build(r,true,{designStation:weak}).design.active,false);
 assert.equal(S.build(r,true,{designStation:{...weak,confirmed:true}}).design.active,true);
 assert.equal(D.parseHeader('',r.location).available,false);
});

test('raw wind audit distinguishes blanks, missing codes, zero months and invalid values',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 for(let i=8;i<lines.length;i++){const x=lines[i].split(',');if([1,3,6,10,11,12].includes(+x[1]))x[21]=0;if(i===8)x[21]='';if(i===9)x[21]=999;if(i===10)x[21]=-1;lines[i]=x.join(',');}
 const r=analyze(lines.join('\n')),b=S.build(r,true),q=r.quality.windAudit[0];
 assert.equal(q.blank,1);assert.equal(q.sentinel,1);assert.equal(q.invalid,1);assert.equal(q.zero,741);assert.equal(q.valid,741);
 assert.deepEqual(r.quality.windMonths.map(m=>m.month),[1,3,6,10,11,12]);
 assert.equal(r.annual.meanWindMS,null);assert.equal(r.charts.wind[0].valid,0);assert.equal(r.charts.wind[1].valid,0);assert.equal(r.charts.wind[2].valid,672);
 assert.equal(b.rows.find(x=>x.id==='windPressureMax').value,null);assert.ok(!b.findings.some(x=>x.id==='wind'));
 assert.ok(S.csv(b).includes('Raw wind month'));assert.ok(P.render(r).includes('Raw wind month'));
});
test('complete coverage does not generate false quality priority; both seasons retained in cost and recovery',()=>{
 const S=require('./climate-study'),E=require('./engine'),lines=fixture().split('\n');
 for(let i=8;i<lines.length;i++){const x=lines[i].split(',');if(+x[1]>=5&&+x[1]<=9){x[6]=35;x[7]=12;x[8]=25;}lines[i]=x.join(',');}
 const r=analyze(lines.join('\n')),limits={electricPrice:.2,heatingCOP:2,coolingCOP:4,currency:'CAD'},b=S.build(r,true,limits),env=E.envelopePredesign(r.predesign,limits),ops=E.operationsStudy(r.exposure.samples,limits);
 assert.ok(!b.findings.some(x=>x.id==='quality'));assert.ok(env.wall.heat>0&&env.wall.cool>0);
 assert.ok(Math.abs(b.rows.find(x=>x.id==='cost1').value-.2*(env.wall.heat/2+env.wall.cool/4))<1e-8);
 assert.ok(Math.abs(b.rows.find(x=>x.id==='oaRecovery').value-(ops.annual.sensibleHeat+ops.annual.sensibleCool)*ops.limits.heatRecoveryEfficiency*b.airflow.massFlow)<1e-8);
 assert.match(b.interpretations.cost,/CAD/);assert.match(b.interpretations.recovery,/sensible-only/);assert.match(b.interpretations.recovery,/latent transfer/);
});
test('snow anomaly quarantined across outputs; published tropical classification requires precipitation',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 for(let i=8;i<lines.length;i++){const x=lines[i].split(',');x[6]=32;x[7]=24;x[8]=65;x[30]=8;x[33]=0;lines[i]=x.join(',');}
 const r=analyze(lines.join('\n')),b=S.build(r,true),report=P.render(r);
 assert.equal(r.quality.snowSuspect,true);assert.equal(r.predesign.snowHours,null);assert.equal(b.climate.koppen,null);assert.ok(b.noSnow);assert.ok(!b.rows.some(x=>x.id==='snowmax'));assert.ok(!b.findings.some(x=>x.id==='snow'));assert.doesNotMatch(report,/Mean snow depth/);
 assert.equal(b.findings[0].id,'latent');
});

test('night cooling uses one shared daily denominator and separates moisture rejection',()=>{
 const E=require('./engine'),S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 for(let i=8;i<lines.length;i++){const x=lines[i].split(','),h=+x[3];x[6]=h<=6||h>=22?19:31;x[7]=h<=6||h>=22?18:19;x[8]=h<=6||h>=22?94:49;lines[i]=x.join(',');}
 const r=E.analyze(lines.join('\n')),b=S.build(r,true),q=b.system.nightScreen,metric=id=>b.rows.find(x=>x.id===id);
 assert.equal(q.dryDays,365);assert.equal(q.dryHours,3285);assert.equal(q.moistDays,0);assert.equal(q.moistHours,0);
 for(const [id,key] of [['night','dryHours'],['nightDays','dryDays'],['nightMoist','moistHours'],['nightMoistDays','moistDays']])assert.equal(metric(id).value,q[key]);
 assert.ok(b.suppressed.find(x=>x.id==='night').reason.includes('All temperature-qualified days fail the moisture gate'));
 const relaxed=S.build(r,true,{ventMaxDewC:20,economizerMaxEnthalpy:100});
 assert.equal(relaxed.system.nightScreen.moistDays,365);assert.equal(relaxed.system.nightScreen.moistHours,3285);
 assert.ok(relaxed.findings.find(x=>x.id==='night').evidence.includes('365 warm days / 3,285 h moisture-qualified'));
 for(const si of [true,false]){const study=S.build(r,si),html=P.render(r,'test',si),csv=S.csv(study);for(const id of ['night','nightDays','nightMoist','nightMoistDays']){const m=study.rows.find(x=>x.id===id);assert.ok(html.includes(m.label));assert.ok(csv.includes(m.label));}}
});
test('ASHRAE coincident EPW diagnostics are not flagged as equivalent cohorts',()=>{
 const D=require('./design-weather'),E=require('./engine'),S=require('./climate-study'),r=E.analyze(fixture()),b=S.build(r,true,{designStation:D.importStation({licensed:true,year:2025,source:'Synthetic reference',period:'1991-2020',station:{name:'Test',id:'123',latitude:32,longitude:-117,elevation:100},values:{'coolWB0.4':40,'cool0.4':40},zone:'3B',zoneEdition:'169-2021'})});
 const x=b.design.table.find(x=>x.id==='coolWB0.4');assert.equal(x.flag,false);assert.equal(x.difference,'Not comparable');assert.equal(x.n,8760);assert.ok(x.method.includes('±0.5°C'));assert.equal(b.design.zoneEdition,'169-2021');assert.equal(b.design.table.find(x=>x.id==='cool0.4').flag,true);
});
test('thermodynamic wet bulb reproduces saturated air and ASHRAE 40 C DB / 20 C WB state',()=>{
 const E=require('./engine'),wet=(t,rh,p=101325)=>E.wetBulb({dryBulbTemp:t,relativeHumidity:rh,atmosphericPressure:p});
 assert.ok(Math.abs(wet(30,100)-30)<1e-7);assert.ok(Math.abs(wet(-10,100)+10)<1e-7);
 // ASHRAE Fundamentals 2017 ch 1: W at 40 C DB/20 C WB, sea-level pressure.
 const ps20=2338.8037,ps40=7383.4600,ws=.621945*ps20/(101325-ps20),w=((2501-2.326*20)*ws-1.006*20)/(2501+1.86*40-4.186*20),rh=100*101325*w/(.621945+w)/ps40;
 assert.ok(Math.abs(wet(40,rh)-20)<.005);
 assert.equal(wet(30,101),null);assert.ok(wet(35,30,80000)<wet(35,30,101325));
});
test('readable profile labels, source names and rounded condensate presentation',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),b=S.build(analyze(fixture()),false),html=P.render(analyze(fixture()),'test',false);
 assert.doesNotMatch(html,/annualMeanC|snow suspect true|extremeHeat exposure/);
 assert.ok(b.profileRows.some(x=>x[1].includes('Annual mean dry bulb')));
 assert.ok(b.coilView.monthlyDisplay.every(x=>typeof x[1]==='string'));
 assert.ok(b.rows.find(x=>x.id==='oaHeat').unit==='kBtu'&&b.airflow.cfm===1000);
});

test('latent-led tropical screening separates sensible loads and raises hazard, fan, drainage and peak-wind actions',()=>{const S=require('./climate-study'),lines=fixture().split('\n');lines[0]='LOCATION,Test,NCR,PHL,TMY,123,14,121,8,20';for(let i=8;i<lines.length;i++){const x=lines[i].split(',');x[6]=30;x[7]=25;x[8]=75;x[33]=0;x[21]=i===100?30:3;lines[i]=x.join(',');}const r=analyze(lines.join('\n')),b=S.build(r,true),m=id=>b.rows.find(x=>x.id===id);assert.equal(b.climate.dominant,'latent');assert.equal(b.findings[0].id,'latent');assert.ok(!b.findings.find(x=>x.id==='cooling').evidence.includes('latent'));assert.ok(b.findings.some(x=>x.id==='hazards'));assert.ok(b.findings.some(x=>x.id==='fans'));assert.ok(b.plumbingOpportunity);assert.ok(!b.findings.some(x=>x.id==='condensate'));assert.ok(b.findings.some(x=>x.id==='wind-peak'));assert.equal(m('windPressureMax').value,null);assert.equal(b.noHeating,true);assert.equal(m('oaHeat'),undefined);assert.equal(b.currency,'PHP');assert.ok(Math.abs(m('oaLatentRecovery').value-b.climate.loads.l*.6*b.airflow.massFlow)<1e-6);assert.ok(Math.abs(m('oaTotalRecovery').value-m('oaRecovery').value-m('oaLatentRecovery').value)<1e-6);assert.ok(!b.interpretations.cost.includes('Heating COP'));});

test('report-only polish: valid annual rose, all-country hazards, plumbing, no-wrap values, and airflow scaling',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),b=S.build(r,false),twice=S.build(r,false,{loadAirflowCFM:2000}),html=P.render(r,'test',false),csv=S.csv(b);
 assert.ok(b.findings.some(f=>f.id==='hazards'&&f.action.includes('authority having jurisdiction')));
 assert.ok(!b.findings.some(f=>f.id==='condensate'));assert.ok(!b.suppressed.some(f=>f.id==='hazards'));
 assert.match(html,/<figure class="kq-figure"><figcaption><strong>Annual wind rose<\/strong>[^]*?<svg[^>]+aria-label="Annual"/);
 assert.match(html,/<td class="numeric-value">[\d,.]+ °F<\/td>/);assert.match(P.css,/td\.numeric-value\{white-space:nowrap/);
 if(!b.climate.koppen)assert.match(b.climate.kReason,/Precipitation data is needed to classify arid or monsoon types/);
 assert.ok(html.includes('1,000 CFM')&&csv.includes('1,000 CFM'));assert.ok(P.render(r,'test',false,{loadAirflowCFM:2000}).includes('2,000 CFM'));
 assert.deepEqual(b.climate.loads,twice.climate.loads);assert.deepEqual(b.findings.map(x=>[x.id,x.score]),twice.findings.map(x=>[x.id,x.score]));
 for(const id of ['oaHeat','oaLatent','oaRecovery','oaTotalRecovery','oaPeakHeat']){const x=b.rows.find(m=>m.id===id),y=twice.rows.find(m=>m.id===id);assert.ok(Math.abs(y.value-2*x.value)<1e-7);}
 assert.equal(b.coilView.metrics[4][1],twice.coilView.metrics[4][1]);assert.doesNotMatch(html,/kBtu at 1 lb\/s dry-air flow/);
 const v=fixture().split('\n');for(let i=8;i<v.length;i++){const x=v[i].split(',');if(+x[1]===1)x[21]=0;v[i]=x.join(',');}
 const bad=analyze(v.join('\n'));assert.ok(bad.quality.windMonths.length);assert.doesNotMatch(P.render(bad,'test',false),/<strong>Annual wind rose<\/strong>/);
 const warm=fixture().split('\n');for(let i=8;i<warm.length;i++){const x=warm[i].split(',');x[6]=25;x[7]=12;x[8]=44;warm[i]=x.join(',');}
 const wb=S.build(analyze(warm.join('\n')),false);assert.doesNotMatch(wb.interpretations.humidity,/Cool air can have high RH/);
});

test('evaporative outlet respects moisture conservation, direct water addition, and missing coverage',()=>{
 const E=require('./engine'),p={...E.DEFAULT_LIMITS},sample=(t,rh,pressure=101325)=>({t,p:pressure,w:E.humidityRatio(t,rh,pressure),wb:E.wetBulb({dryBulbTemp:t,relativeHumidity:rh,atmosphericPressure:pressure})});
 const dry=sample(35,15),wet=sample(26,75),d=E.evaporativeOutlet(dry,.7),i=E.evaporativeOutlet(dry,.65,true);
 assert.ok(d.t<dry.t&&d.w>dry.w&&d.dp<d.t);assert.equal(i.w,dry.w);assert.ok(i.t<dry.t);
 const direct=E.evaporativeScreen(Array(48).fill(dry),p),humid=E.evaporativeScreen(Array(48).fill(wet),p);
 assert.equal(direct.hours,48);assert.equal(humid.hours,0);assert.equal(humid.temperatureOnly,48);assert.equal(humid.humidityRejected,48);assert.match(humid.status,/Not suitable: adds moisture/);
 const indirect=E.evaporativeScreen(Array(48).fill(wet),p,true);assert.equal(indirect.hours,0);assert.equal(indirect.precool,48);assert.equal(indirect.precoolMoist,0);
 assert.equal(E.evaporativeScreen([dry,{...dry,w:null}],p).hours,null);
 const ec=E.economizerScreen([{t:0,h:20},{t:30,h:65},{t:15,h:50},{t:15,h:30},{t:null,h:30}],p);assert.equal(ec.hours,1);assert.equal(ec.below+ec.above+ec.enthalpyRejected+ec.hours,ec.n);assert.equal(ec.missing,1);
});
test('evaporative metrics and chart use the same qualified counts',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),b=S.build(r,true),c=b.visuals.find(x=>x.id==='controls'),m=id=>b.rows.find(x=>x.id===id);
 for(const [id,key,label] of [['evap','evapAudit','Direct evap (qualified)'],['indirectEvap','indirectAudit','Indirect evap (qualified)']]){assert.equal(m(id).value,b[key].hours);assert.equal(c.series[0].values[c.labels.indexOf(label)],b[key].hours);}
 assert.equal(m('indirectPrecool').value,b.indirectAudit.precool);assert.equal(c.series[0].values[c.labels.indexOf('Indirect pre-cooling')],b.indirectAudit.precool);
 assert.ok(P.render(r,'test').includes(b.evapAudit.status));assert.ok(S.csv(b).includes(b.evapAudit.status));
});

test('Standard 169 exact WMO climate-zone provenance and private local lookup',()=>{
 const D=require('./design-weather'),S=require('./climate-study');
 for(const [station,latitude,longitude,zone] of [['711180',52.831,-111.096,'7'],['712010',49.295,-123.122,'4C'],['945780',-27.392,153.129,'2A'],['984290',14.509,121.02,'0A'],['404370',24.958,46.699,'1B']]){
 const loc={station,latitude,longitude};assert.equal(D.referenceZone(loc).zone,zone);assert.equal(D.referenceZone({...loc,latitude:latitude+5}),null);
 }
 const loc={station:'123456',latitude:20,longitude:30};
 const txt='ANSI/ASHRAE Standard 169-2021\nTable A-6 International Stations and Climate Zones\nEXAMPLE 123456 20 30 2A   OTHER 654321 40 −50 5C';
 assert.equal(D.parseZoneText(txt,loc,true).zone,'2A');assert.equal(D.parseZoneText(txt,{station:'654321',latitude:40,longitude:-50},true).zone,'5C');
 assert.throws(()=>D.parseZoneText(txt,loc,false),/permitted/);assert.throws(()=>D.parseZoneText(txt,{...loc,latitude:0},true),/No unique/);
 assert.throws(()=>D.parseZoneText(txt+'\nEXAMPLE 123456 20 30 3A',loc,true),/Conflicting/);
 assert.throws(()=>D.parseZoneText(txt.replace('A-6 International','A-3 United States'),loc,true),/No unique/);
 const r=analyze(fixture());r.location={...r.location,...loc};const b=S.build(r,true,{zoneReference:D.parseZoneText(txt,loc,true)});assert.equal(b.design.zone,'2A');assert.match(b.zoneText,/169-2021/);assert.ok(S.csv(b).includes('Table A-6'));
});

test('2025 station evidence is edition-specific and older imported sources cannot silently downgrade it',()=>{
 const D=require('./design-weather'),loc={station:'984290',latitude:14.509,longitude:121.02},legacy={id:'984290',latitude:14.509,longitude:121.02,zone:'1A',edition:'169-2021',source:'Legacy test'};
 assert.equal(D.referenceZone(loc,{zoneReference:legacy}).zone,'0A');
 assert.match(D.referenceZone(loc).edition,/Addendum a \(2025\)/);
 assert.equal(D.referenceZone({station:'404370',latitude:24.958,longitude:46.699}).edition,'169-2021');
 const latest='ANSI/ASHRAE Standard 169-2025\nTable A-6 International Stations and Climate Zones\nEXAMPLE 984290 14.509 121.02 0A';
 const parsed=D.parseZoneText(latest,loc,true);assert.equal(parsed.edition,'169-2025');assert.equal(D.referenceZone(loc,{zoneReference:parsed}).edition,'169-2025');
 const addendum=latest.replace('ANSI/ASHRAE Standard 169-2025','ANSI/ASHRAE Addendum a to\nANSI/ASHRAE Standard 169-2021\nApproved November 28, 2025');
 assert.match(D.parseZoneText(addendum,loc,true).edition,/Addendum a \(2025\)/);
});


test('CEC classification uses geographic lookup and withholds ambiguous or invalid results',async()=>{
 const D=require('./design-weather'),l={country:'USA',state:'CA',station:'722900',latitude:32.733,longitude:-117.19};
 assert.equal(D.isCalifornia(l),true);
 assert.equal(D.isCalifornia({...l,country:'CAN'}),false);
 assert.equal(D.californiaRecord(l,{features:[{attributes:{BZone:'07'}}]}).zone,'7');
 assert.equal(D.californiaRecord(l,{features:[{attributes:{BZone:'07'}},{attributes:{BZone:'8'}}]}).status,'unavailable');
 assert.equal(D.californiaRecord(l,{features:[]}).status,'unavailable');
 assert.equal(D.californiaRecord(l,{features:[{attributes:{BZone:'17'}}]}).status,'unavailable');
 assert.equal(D.californiaRecord(l,{error:{code:500}}).status,'unavailable');
 const result=await D.lookupCalifornia(l,async url=>{
  const u=new URL(url);assert.equal(u.searchParams.get('geometry'),'-117.19,32.733');assert.equal(u.searchParams.get('inSR'),'4326');assert.equal(u.searchParams.get('outFields'),'BZone');
  return {ok:true,json:async()=>({features:[{attributes:{BZone:'7'}}]})};
 });
 assert.equal(result.zone,'7');
 const design={zone:null};
 assert.equal(D.jurisdictionRows(l,design,{californiaZone:result})[1].zone,'7');
 assert.equal(D.jurisdictionRows({...l,longitude:-118},design,{californiaZone:result})[1].status,'pending');
 assert.equal((await D.lookupCalifornia(l,async()=>{throw Error('offline')})).status,'unavailable');
});
test('Vancouver Harbour official station classification does not depend on precipitation',()=>{
 const D=require('./design-weather'),l={country:'CAN',state:'BC',station:'712010',latitude:49.295,longitude:-123.122};
 assert.equal(D.referenceZone(l).zone,'4C');
 assert.match(D.referenceZone(l).edition,/Addendum a/);
 assert.equal(D.referenceZone({...l,latitude:55}),null);
});


test('DOE-PNNL county map is separate from ASHRAE and CEC',async()=>{
 const D=require('./design-weather'),l={country:'USA',state:'CA',station:'722900',latitude:32.733,longitude:-117.19};
 const response={features:[{attributes:{Climate_Zones:'3B'}}]};
 const result=D.ieccRecord(l,response);
 assert.equal(result.zone,'3B');assert.equal(result.status,'map reference');
 assert.match(result.edition,/not independently confirmed/);
 assert.equal(D.ieccRecord(l,{features:[...response.features,{attributes:{Climate_Zones:'3C'}}]}).status,'unavailable');
 const rows=D.jurisdictionRows(l,{zone:null},{ieccZone:result,californiaZone:D.californiaRecord(l,{features:[{attributes:{BZone:'7'}}]})});
 assert.equal(rows[0].zone,null);assert.equal(rows[1].zone,'7');assert.equal(rows[2].zone,'3B');
 assert.equal((await D.lookupIECC(l,async()=>{throw Error('offline')})).status,'unavailable');
});


test('reported Dallas TMY3 and Bjornholt station cases resolve from published references',()=>{
 const D=require('./design-weather'),S=require('./climate-study'),P=require('./scientific-report');
 for(const [station,latitude,longitude,country,state,zone] of [['722583',32.85,-96.85,'USA','TX','2A'],['014890',60.05,10.683,'NOR','OS','6A']]){
  const loc={station,latitude,longitude,country,state};
  assert.equal(D.referenceZone(loc).zone,zone);assert.equal(D.referenceZone({...loc,latitude:latitude+5}),null);
  const r=analyze(fixture());r.location={...r.location,...loc};
  const b=S.build(r,true);assert.equal(b.design.zone,zone);assert.ok(b.zoneText.includes(zone));assert.ok(P.render(r,'test').includes(zone));
  assert.ok(!b.classifications.some(x=>x.system.includes('California')));
 }
 assert.match(D.referenceZone({station:'722583',latitude:32.85,longitude:-96.85}).source,/County classification/);
});
test('2009 TMY3 EPW layout supports heating cooling and dehumidification data without confusing extremes',()=>{
 const D=require('./design-weather'),h=Array(15).fill(''),c=Array(32).fill(''),x=Array(16).fill('');
 h[1]=-5;h[2]=-3;c[2]=35;c[3]=22;c[16]=18;x[4]=-12;x[5]=42;x[8]=-15;x[9]=44;
 const header=['DESIGN CONDITIONS',1,'Climate Design Data 2009 ASHRAE Handbook','','Heating',...h,'Cooling',...c,'Extremes',...x].join(',');
 const result=D.parseHeader(header,{station:'722583'});
 assert.equal(result.available,true);assert.equal(result.year,2009);assert.equal(result.values['heat99.6'],-5);assert.equal(result.values['cool0.4'],35);assert.equal(result.values['dehum0.4'],18);assert.equal(result.values.annualMin,-12);assert.equal(result.values.annualMax,42);assert.equal(result.values.returnMin5,-15);
 assert.equal(D.parseHeader(header.replace('2009','2017'),{}).available,false);
});
test('unknown station shows only qualified typical-year thermal screening, not a verified ASHRAE zone',()=>{
 const D=require('./design-weather');
 for(const [hAshrae,c10,z] of [[100,6500,'0'],[100,5500,'1'],[1300,3900,'2'],[1800,2000,'3'],[2700,1000,'4'],[3500,1000,'5'],[4500,500,'6'],[6000,500,'7'],[8000,500,'8']])assert.equal(D.thermalScreen({hAshrae,c10}).zone,z);
 assert.equal(D.thermalScreen({hAshrae:null,c10:500}),null);assert.equal(D.thermalScreen({hAshrae:5000,c10:5000}),null);
 const rows=D.jurisdictionRows({country:'NOR'},{zone:null},{exposure:{hAshrae:4500,c10:500}});
 assert.equal(rows[0].zone,null);assert.equal(rows[1].status,'EPW estimate');assert.equal(rows[1].zone,'6');
});

test('local learning uses chronological matched holdout, unit-safe errors and temperature sensitivities',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 for(let i=8;i<lines.length;i++){const x=lines[i].split(',');x[6]=(20+5*Math.sin((i-8)*Math.PI/12)).toFixed(2);lines[i]=x.join(',');}
 const r=analyze(lines.join('\n')),b=S.build(r,true),ip=S.build(r,false),m=b.localAI.models[0];
 assert.equal(m.valid,8760);assert.equal(m.train,6131);assert.equal(m.test,2628);
 assert.ok(m.rmse.every(Number.isFinite));assert.ok(Math.abs(ip.localAI.models[0].rmse[0]-1.8*m.rmse[0])<1e-8);
 const s=b.localAI.scenarios;assert.ok(s[0].heat>=s.at(-1).heat);assert.ok(s[0].cool<=s.at(-1).cool);
 assert.ok(b.visuals.some(x=>x.id==='temperature-scenarios'));assert.match(S.csv(b),/Local model backtest/);assert.match(P.render(r,'test',true),/Climate-ranked system alternatives and predictive validation/);
 const missing=S.build(analyze(fixture({missing:true})),true);assert.ok(missing.localAI.scenarios.every(x=>x.heat===null&&x.cool===null));
});

test('advanced science preserves paired counts, deterministic uncertainty and holdout selection',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 for(let i=8;i<lines.length;i++){const x=lines[i].split(','),h=(i-8)%24;x[6]=(20+8*Math.sin(h*Math.PI/12)).toFixed(3);x[7]=(8+3*Math.sin((i-8)/100)).toFixed(3);x[8]=50;x[13]=Math.max(0,600*Math.sin((h-6)*Math.PI/12)).toFixed(2);lines[i]=x.join(',');}
 const r=analyze(lines.join('\n')),b=S.build(r,true),s=b.science;
 assert.ok(s.models.some(x=>x[0]==='Dry bulb'));assert.ok(s.models.every(x=>x.slice(6).every(Number.isFinite)));assert.ok(s.models.every(x=>x[2]>0&&x[3]>0&&x[4]>0));
 assert.ok(s.regimes.length>=2&&s.regimes.length<=4);assert.equal(s.regimes.reduce((a,x)=>a+x[1],0),s.components[0][1]);assert.ok(s.regimes.every(x=>!/^Regime \d/.test(x[0])));assert.equal(s.regimeDetails.length,s.regimes.length);assert.deepEqual(s.regimes,S.build(r,true).science.regimes);assert.ok(s.uncertainty.every(x=>x[2]<=x[3]&&x[3]<=x[4]));
 assert.deepEqual(s.uncertainty,S.build(r,true).science.uncertainty);assert.match(S.csv(b),/Advanced science/);assert.doesNotMatch(P.render(r,'test',true),/Model comparison, weather regimes and uncertainty/);assert.match(P.render(r,'test',true,{includeResearchAppendix:true}),/Model comparison, weather regimes and uncertainty/);
 assert.equal(S.build(analyze(fixture({missing:true})),true).science.uncertainty.length,0);
});
test('historical forecasting requires unique consecutive real daily dates and reports holdout errors',()=>{
 const S=require('./climate-study'),rows=Array.from({length:730},(_,i)=>new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10)+','+(20+5*Math.sin(i/30))),csv='date,temperature_c\n'+rows.join('\n'),f=S.historicalForecast(csv);
 assert.equal(f.n,730);assert.equal(f.date,'2021-12-31');assert.ok(f.test.every(Number.isFinite));assert.ok(f.low<=f.high);assert.throws(()=>S.historicalForecast('date,temperature_c\n'+rows.slice(1,400).concat(rows.slice(401)).join('\n')),/consecutive/);assert.throws(()=>S.historicalForecast('date,temp\n'+rows.join('\n')),/header/);
});

test('full validated weather field audit preserves coverage and circular wind',()=>{const r=analyze(fixture({missing:true})),S=require('./climate-study'),b=S.build(r,true);assert.equal(r.fieldAudit.length,26);assert.equal(r.fieldAudit.find(x=>x.key==='dryBulbTemp').missing,1);assert.equal(r.fieldAudit.find(x=>x.key==='windDirection').circular,true);assert.equal(r.fieldAudit.find(x=>x.key==='windDirection').mean,180);assert.ok(r.fieldAudit.every(x=>x.n+x.missing===8760));assert.equal(b.audit.length,26);assert.match(S.csv(b),/Validated field audit/);});

test('equipment comparison ranks only fully served alternatives and never extrapolates',()=>{const S=require('./climate-study'),r={exposure:{samples:[{month:1,day:1,hour:1,t:10},{month:1,day:1,hour:2,t:20}]}},m={source:'electricity',rate:.2,emissions:.4,points:[{tempC:0,capacityKW:10,cop:2},{tempC:30,capacityKW:10,cop:2}]},c={currency:'USD',years:10,discountRate:0,alternatives:[{name:'A',capital:100,maintenance:0,heating:m,cooling:m},{name:'B',capital:0,maintenance:0,heating:m,cooling:{...m,points:[{tempC:0,capacityKW:1,cop:2},{tempC:30,capacityKW:1,cop:2}]}}]},csv='month,day,hour,heating_kw,cooling_kw\n1,1,1,4,0\n1,1,2,0,6',q=S.equipmentComparison(r,csv,c);assert.equal(q.best,'A');assert.equal(q.results[0].electric,5);assert.equal(q.results[0].life,110);assert.equal(q.results[1].unmet,5);assert.equal(q.results[1].life,null);r.exposure.samples[1].t=40;assert.equal(S.equipmentComparison(r,csv,c).best,null);assert.throws(()=>S.equipmentComparison(r,csv.replace('1,1,2','1,1,3'),c),/timestamp/);});

test('local climate profiles are validated, comparable and omit location identity',()=>{const S=require('./climate-study'),r=analyze(fixture()),p=S.researchProfile(r);assert.ok(p);assert.equal(p.vector.length,36);assert.deepEqual(Object.keys(p).sort(),['schema','vector']);assert.equal(S.researchSimilarity(p,p),0);assert.ok(S.researchSimilarity(p,{...p,vector:p.vector.map((v,i)=>i%3===0?v+1:v)})>0);assert.throws(()=>S.validateResearchProfile({...p,vector:[1]}),/Invalid/);assert.equal(S.researchProfile(analyze(fixture({missing:true}))),null);});

test('automatic intelligence is visible in climate summary and release cache versions agree',()=>{const fs=require('node:fs'),p=require('node:path'),read=x=>fs.readFileSync(p.join(__dirname,x),'utf8'),dash=read('dashboard.js'),html=read('ace.html'),index=read('index.html'),worker=read('analysis-worker.js');const summary=dash.slice(dash.indexOf('function renderUnifiedStudy'),dash.indexOf('const advHero=add(advanced'));assert.match(summary,/add\(panel,'section'\)/);assert.match(summary,/Engineering decision brief/);assert.match(summary,/Climate-ranked system alternatives/);assert.match(summary,/Predictive model comparison/);assert.match(summary,/temperature-scenarios/);assert.match(index,/ace\.html\?v=2\.9\.8/);assert.match(dash,/analysis-worker\.js\?v=2\.9\.8/);assert.match(worker,/engine\.js\?v=2\.9\.7/);for(const [script,version] of Object.entries({'engine':'2.9.7.6','dashboard':'2.9.8.4','climate-study':'2.9.7.10','scientific-report':'2.9.8.7','atlas-ui':'18','atlas-core':'4','atlas-config':'2'}))assert.ok(html.includes(script+'.js?v='+version+'"'),script+' cache version');});

test('default engineering workspace does not expose disconnected AI and research tools',()=>{const fs=require('node:fs'),p=require('node:path'),c=fs.readFileSync(p.join(__dirname,'dashboard.js'),'utf8');assert.doesNotMatch(c,/Optional on-device AI decision assistant|Historical daily temperature forecast \(separate from EPW\)|Project-specific equipment and life-cycle comparison|Opt-in local climate learning and comparison|Optional research contribution/);assert.match(c,/Persistent operating conditions/);assert.match(c,/Thermal exposure variability/);assert.match(c,/Recurring weather regimes/);});

test('cooling-dominant hot climate with winter heating does not prioritize cold-climate equipment',()=>{const S=require('./climate-study'),N=8760,s=Array.from({length:N},(_,i)=>({t:i<2200?2.5:40,dp:2,wb:12})),r={exposure:{samples:s}},ops={annual:{sensibleHeat:32981,sensibleCool:91143,latent:1028},limits:{evapMinimumHours:24},evap:{n:N,hours:0},indirectEvap:{n:N,hours:0,precool:4000},ventilation:{n:N,hours:0}},sys={backup:{n:N,hours:0},frost:{n:N,hours:0},economizer:{n:N,hours:2062}},climate={p:S.adaptiveDefaults,traits:[]},eq=S.equipmentScreen(r,ops,sys,climate,false,S.airflowView(1000));assert.equal(eq[0].id,'cooling');assert.ok(eq.slice(0,3).every(x=>x.id!=='seasonal-heat'));assert.ok(eq.some(x=>x.id==='seasonal-heat'&&x.priority==='Conditional'));assert.ok(!eq.some(x=>['heating','freeze','frost','latent','evap'].includes(x.id)));assert.ok(eq.some(x=>x.id==='indirect'));assert.ok(!eq.some(x=>/cold-climate/i.test(x.equipment)));assert.deepEqual(S.equipmentScreen(r,{...ops,annual:null},sys,climate,false,S.airflowView(1000)),[]);});

test('revision labels are hidden and system options are not prescriptive',()=>{const fs=require('node:fs'),p=require('node:path'),read=x=>fs.readFileSync(p.join(__dirname,x),'utf8');assert.doesNotMatch(read('ace.html'),/KlimaKoIQ\s*<span[^>]*>\d+\.\d+/);assert.doesNotMatch(read('scientific-report.js'),/ · Report \d+\.\d+/);assert.match(read('dashboard.js'),/Not a code-baseline selection, equipment restriction or proven project optimum/);});

test('local multi-model review strictly validates evidence IDs, risk categories and independent agreement',()=>{
 const R=require('./local-review'),rows=R.packet({localAI:{recommendations:[{id:'cooling',equipment:'High ambient cooling',evidence:'Cooling led',action:'Compare',verify:'Manufacturer capacity',priority:'Primary',source:'Reviewed method'},{id:'tower',equipment:'Cooling tower',evidence:'Wet bulb',action:'Compare water',verify:'Water availability',priority:'Conditional',source:'Reviewed method'}]},location:'Private station'});
 assert.equal(rows.length,2);assert.ok(!JSON.stringify(rows).includes('Private station'));
 const one=R.validate('{"review":[{"id":"cooling","risk":"capacity"},{"id":"tower","risk":"water"}]}',rows),two=R.validate('{"review":[{"id":"tower","risk":"water"}]}',rows);
 assert.equal(one.length,2);assert.equal(two.length,1);
 for(const raw of ['{"review":[{"id":"invented","risk":"water"}]}','{"review":[{"id":"tower","risk":"invented"}]}','{"review":[{"id":"tower","risk":"water","savings":42}]}','{"review":[{"id":"tower","risk":"water"},{"id":"tower","risk":"water"}]}','{"review":[],"claim":"unverified"}','not JSON'])assert.equal(R.validate(raw,rows),null);
 const q=R.consensus([{model:'A',review:one},{model:'B',review:two}],rows);assert.equal(q.independent,true);assert.equal(q.agreed.length,1);assert.equal(q.agreed[0].id,'tower');assert.equal(q.agreed[0].verify,'Water availability');
 assert.equal(R.consensus([{model:'A',review:one}],rows).agreed.length,0);assert.equal(R.consensus([],rows).independent,false);
 assert.equal(R.profiles.advanced.length,2);assert.equal(R.profiles.standard.length,2);assert.equal(R.profiles.lightweight.length,1);
});

test('climate design intent reconciles annual components, coincident peaks and complete mode accounting',()=>{const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),b=S.build(r,true),q=b.intent;assert.equal(q.complete,true);assert.equal(q.counts.reduce((a,b)=>a+b,0),8760);assert.equal(q.valid,8760);assert.ok(q.peakRows.length>0);assert.ok(q.chart);assert.match(S.csv(b),/Climate screening — outdoor-air exposure/);assert.match(P.render(r,'test',true),/Climate-driven design opportunities/);const missing=S.build(analyze(fixture({missing:true})),true).intent;assert.equal(missing.complete,false);assert.equal(missing.peakRows.length,0);assert.ok(missing.modeRows.every(x=>x[1]===null));});

test('shared reference retrieval supplies climate-relevant reviewed methods to every local model',()=>{const R=require('./local-review');const cold=R.retrieve([{id:'freeze'}]),dry=R.retrieve([{id:'heat-rejection'},{id:'indirect'}]),humid=R.retrieve([{id:'radiant'}]);assert.ok(cold.some(x=>x.id==='freeze'));assert.ok(!cold.some(x=>x.id==='plant'));assert.ok(dry.some(x=>x.id==='plant'));assert.ok(dry.some(x=>x.id==='air'));assert.ok(humid.some(x=>x.id==='moisture'));for(const a of [cold,dry,humid]){assert.ok(a.some(x=>x.id==='weather'));assert.ok(a.every(x=>x.source&&x.method));}});

test('shared outdoor-air component kernel and reference duration accounting are dimensionally consistent',()=>{
 const E=require('./engine'),S=require('./climate-study'),P=require('./scientific-report'),p=E.DEFAULT_LIMITS;
 const x={t:35,w:E.humidityRatio(35,30,101325),p:101325},z=E.outdoorAirComponents(x,p);
 assert.ok(Math.abs(z.cooling-(35-p.indoorCoolC)*(1.006+1.86*x.w/1000))<1e-12);
 assert.equal(z.combinedCooling,z.cooling+z.latent);
 assert.equal(E.outdoorAirComponents({...x,w:null},p),null);
 assert.equal(E.outdoorAirComponents(x,{...p,indoorHeatC:30,indoorCoolC:20}),null);
 const r=analyze(fixture()),b=S.build(r,true),q=b.intent,ops=E.operationsStudy(r.exposure.samples);
 for(const [j,k] of ['sensibleHeat','sensibleCool','latent'].entries())assert.equal(q.annual[j],ops.annual[k]);
 for(const x of q.bins){assert.equal(x.hours.reduce((a,b)=>a+b,0),q.hours);const expected=x.label==='Sensible heating'?q.annual[0]:q.annual[1]+q.annual[2];assert.ok(Math.abs(x.energy.reduce((a,b)=>a+b,0)-expected)<1e-6);}
 assert.ok(q.standards.length>=10);assert.ok(q.standards.every(x=>x[5].startsWith('Not evaluated')));assert.ok(q.standards.some(x=>x[0]==='recovery'&&x[2].includes('6.5.6.1')));assert.ok(q.standards.some(x=>x[0]==='prm-system'&&x[2].includes('G3.2.1.1')));assert.ok(q.standards.some(x=>x[0]==='prm-control'&&x[2].includes('G3.2.2.9')));
 assert.doesNotMatch(P.render(r,'test',true),/ASHRAE 90\.1-2022 design-development checklist|01A \/ ENERGY STANDARD REVIEW/);assert.match(S.csv(b),/Observed peak fraction/);
 const bad=S.build(analyze(fixture({missing:true})),true).intent;assert.equal(bad.bins.length,0);assert.ok(bad.standards.every(x=>x[5].startsWith('Not evaluated')));
});

test('multivariate lag models use matched chronological samples, training-only scaling and unit-safe test errors',()=>{
 const S=require('./climate-study'),N=8760,rows=Array.from({length:N},(_,i)=>{const d=new Date(Date.UTC(2025,0,1, i)),h=d.getUTCHours(),t=18+9*Math.sin(i*.021)+4*Math.sin(h*Math.PI/12),w=8+2*Math.cos(i*.033);return {month:d.getUTCMonth()+1,day:d.getUTCDate(),hour:h+1,t,w,dp:3+2*Math.sin(i*.03),wb:t-4,ghi:Math.max(0,600*Math.sin((h-6)*Math.PI/12)),p:100000+500*Math.sin(i*.02),wind:2+Math.cos(i*.05)};});
 const r={exposure:{samples:rows},quality:{}},q=S.multivariateRegression(r,true),ip=S.multivariateRegression(r,false);
 assert.ok(q.summary.some(x=>x[1]==='Multivariable ridge'));assert.ok(q.detail.length>=5);
 for(const [target] of q.detail){const s=q.summary.filter(x=>x[0]===target);assert.equal(s.filter(x=>x[2]==='Selected').length,1);assert.ok(s.every(x=>x[4]===s[0][4]&&x[5]===s[0][5]&&x[6]===s[0][6]));assert.ok(s.every(x=>Number.isFinite(x[9])&&x[9]>=0));}
 const c=q.detail.find(x=>x[0]==='Dry bulb'),f=ip.detail.find(x=>x[0]==='Dry bulb');assert.ok(Math.abs(1.8*c[2]-f[2])<.001);assert.ok(q.detail.every(x=>x[5]<N));
 const constant={exposure:{samples:rows.map(x=>({...x,t:15}))},quality:{}};assert.ok(S.multivariateRegression(constant).withheld.some(x=>x[0]==='Dry bulb'));
});
test('design applications reconcile weather opportunities with coincident reference component exposure',()=>{
 const E=require('./engine'),S=require('./climate-study'),r={exposure:{samples:[{t:35,w:8,p:101325,wb:18,h:55,month:1},{t:8,w:5,p:101325,wb:5,h:20,month:1},{t:28,w:20,p:101325,wb:23,h:80,month:1}]}};
 const ops=E.operationsStudy(r.exposure.samples),q=S.designApplications(r,ops,true,S.airflowView(1000));
 for(const x of q.rows){assert.ok(x[2]<=x[1]&&x[2]<=x[3]);assert.ok(x[4]===null||x[4]>=0&&x[4]<=100);}
 const econ=q.rows.find(x=>x[0]==='Air economizer weather window');assert.equal(econ[1],1);assert.equal(econ[2],0);
 const heat=q.rows.find(x=>x[0]==='Sensible heat recovery');assert.equal(heat[4],100);const scenarios=q.scenarioResults;assert.ok(scenarios[1].h<=scenarios[0].h);assert.ok(scenarios[2].c<=scenarios[0].c);assert.ok(scenarios[3].l>=scenarios[0].l);assert.ok(scenarios[4].l<=scenarios[0].l);assert.match(heat[5],/kWh$/);assert.match(S.designApplications(r,ops,false,S.airflowView(1000)).rows[0][5],/kBtu$/);
 const bad={exposure:{samples:r.exposure.samples.map((x,i)=>i===0?{...x,w:null}:x)}};assert.ok(S.designApplications(bad,E.operationsStudy(bad.exposure.samples),true,S.airflowView(1000)).rows.every(x=>x[1]===null&&x[4]===null));
});

test('reference ingestion and feedback cases do not expose weather or identity and cannot update rules',()=>{
 const R=require('./local-review'),study={intent:{lead:'Cooling-led'},location:'Private location',localAI:{recommendations:[{id:'cooling',priority:'Primary',evidence:'private EPW values'}]}};
 assert.ok(R.knowledge.length>=23);
 const notes=R.retrieve([{id:'tower'}]);assert.ok(notes.some(x=>x.id==='tower-model'&&x.url.startsWith('https://')));assert.ok(notes.some(x=>x.id==='code-maintenance'));
 const caseFile=R.feedback(study,'cooling','priority');assert.equal(caseFile.regime,'Cooling-led');
 assert.deepEqual(Object.keys(caseFile).sort(),['engine','priority','reason','recommendation','regime','schema']);
 assert.ok(!JSON.stringify(caseFile).includes('Private'));assert.ok(!JSON.stringify(caseFile).includes('EPW'));
 assert.equal(R.feedback(study,'unknown','priority'),null);assert.equal(R.validateFeedback({...caseFile,email:'private@example.com'}),null);
 const out=R.aggregateFeedback([caseFile,caseFile,{...caseFile,reason:'untrusted'},null]);assert.equal(out.accepted,2);assert.equal(out.rejected,2);assert.equal(out.groups[0].reports,2);assert.match(out.groups[0].status,/Unverified/);
 assert.equal(R.feedback(study,'cooling','priority').priority,'Primary');
});

test('public source monitor detects changes, preserves failed snapshots and rejects blocked content',async()=>{
 const M=require('./scripts/reference-monitor'),body='<html><body>'+('engineering weather data '.repeat(30))+'</body></html>';
 const first=await M.review({},async()=>body);assert.equal(first.rows.length,5);assert.ok(first.rows.every(x=>x.status==='Initial snapshot'));
 const same=await M.review(first.next,async()=>body+'<script>new Date()</script>');assert.ok(same.rows.every(x=>x.status==='Unchanged'));
 const changed=await M.review(first.next,async url=>{if(url.includes('ashrae'))throw Error('blocked');return body+' corrected method';});
 assert.equal(changed.rows.filter(x=>x.status.startsWith('Changed')).length,3);assert.equal(changed.next['ashrae-addenda'],first.next['ashrae-addenda']);assert.throws(()=>M.fingerprint('Access denied'));
});
test('shared feedback client requires consent and verified sign-in; private aggregation discards resource identity',async()=>{
 const F=require('./engineering-feedback'),R=require('./local-review'),{readFeedback}=require('./scripts/review-shared-feedback');
 const study={intent:{lead:'Cooling-led'},localAI:{recommendations:[{id:'cooling',priority:'Primary'}]}};
 await assert.rejects(F.submit(study,'cooling','priority',false),/consent/i);
 const before={firebase:global.firebase,KlimaReview:global.KlimaReview};let writes=0,deletes=0,stored;
 const u={uid:'test-uid',emailVerified:true,getIdToken:async()=>''},auth={currentUser:u},ref={set:async x=>{writes++;stored=x;},delete:async()=>{deletes++;}},firestore=()=>({collection:()=>({doc:()=>ref})});firestore.FieldValue={serverTimestamp:()=>123};
 try{global.firebase={apps:[{}],auth:()=>auth,firestore};global.KlimaReview=R;await F.submit(study,'cooling','priority',true);assert.equal(writes,1);assert.ok(!JSON.stringify(stored).includes('test-uid'));assert.equal(stored.consentVersion,F.consentVersion);u.emailVerified=false;await assert.rejects(F.submit(study,'cooling','priority',true),/verified/i);await F.remove();assert.equal(deletes,1);}finally{global.firebase=before.firebase;global.KlimaReview=before.KlimaReview;}
 const row=R.feedback(study,'cooling','priority'),fields=Object.fromEntries(Object.entries({...row,consentVersion:F.consentVersion}).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]));
 const out=await readFeedback('klimakoiq','test-token',async()=>({ok:true,json:async()=>({documents:[{name:'private/account-id',fields}]})}));
 assert.equal(out.accepted,1);assert.ok(!JSON.stringify(out).includes('account-id'));assert.ok(!JSON.stringify(out).includes('test-token'));
});

test('model worker retries invalid output, supports non-FP16 GPU and reports actual execution',async()=>{
 const fs=require('node:fs'),vm=require('node:vm'),R=require('./local-review');
 const stage=R.profiles.lightweight[0],fp16=stage[0],fp32=stage[1],secondary=R.profiles.standard[1][1];
 assert.match(fp32,/f32/);assert.match(secondary,/f32/);
 const rows=[{id:'cooling',equipment:'Cooling',evidence:'Qualified',verify:'Capacity'}],attempted=[],unloaded=[];let output;
 const valid=JSON.stringify({review:[{id:'cooling',risk:'capacity'}]});
 const runtime={prebuiltAppConfig:{model_list:[fp16,fp32,secondary].map(model_id=>({model_id}))},CreateMLCEngine:async id=>{attempted.push(id);return {chat:{completions:{create:async()=>({choices:[{message:{content:id===fp32?'{"review":[{"id":"invented","risk":"capacity"}]}':valid}}]})}},unload:async()=>{unloaded.push(id)}};}};
 const code=fs.readFileSync(require('node:path').join(__dirname,'local-review-worker.js'),'utf8').replace("await import('https://esm.sh/@mlc-ai/web-llm@0.2.89')",'runtime');
 const self={postMessage:x=>{output=x;}};vm.runInNewContext(code,{self,navigator:{gpu:{requestAdapter:async()=>({features:new Set()})}},runtime});
 await self.onmessage({data:{rows,methods:[],stages:[[fp16,fp32,secondary]]}});
 assert.deepEqual(attempted,[fp32,secondary]);assert.deepEqual(unloaded,attempted);assert.equal(output.status,'completed');assert.equal(output.results[0].model,secondary);assert.equal(output.attempts[0].status,'requires-f16');assert.equal(output.attempts[1].status,'invalid-output');
});

test('automatic AI selection requires no manual model tiers and preserves conservative device fallback',()=>{
 const R=require('./local-review'),fs=require('node:fs');
 assert.equal(R.autoProfile({deviceMemory:8,userAgent:'Desktop'}),'advanced');
 assert.equal(R.autoProfile({deviceMemory:4,userAgent:'Desktop'}),'standard');
 assert.equal(R.autoProfile({deviceMemory:2,userAgent:'Desktop'}),'lightweight');
 assert.equal(R.autoProfile({deviceMemory:4,userAgent:'Android'}),'lightweight');
 assert.equal(R.autoProfile({deviceMemory:8,userAgent:'Android'}),'standard');
 assert.equal(R.autoProfile({}),'standard');
 assert.match(R.profiles.advanced[0][0],/9B/);
 assert.ok(R.profiles.advanced[0].some(x=>x.includes('0.8B')));
 const html=fs.readFileSync(require('node:path').join(__dirname,'ace.html'),'utf8');
 assert.doesNotMatch(html,/kq-local-model-mode|Two-model desktop review|Advanced desktop review/);
 assert.match(html,/kq-ai-download-consent/);
});

test('single local model exposes only evidence-linked verification priorities',()=>{const R=require('./local-review'),rows=[{id:'cooling',equipment:'Cooling',verify:'Verify capacity'}];const x=R.consensus([{model:'one',review:[{id:'cooling',risk:'capacity'}]}],rows);assert.equal(x.independent,false);assert.equal(x.agreed.length,0);assert.equal(x.reviewed[0].verify,'Verify capacity');});

test('optional AI and feedback privacy controls start hidden outside the account header',()=>{const fs=require('node:fs'),p=require('node:path'),html=fs.readFileSync(p.join(__dirname,'ace.html'),'utf8'),dash=fs.readFileSync(p.join(__dirname,'dashboard.js'),'utf8');const header=html.slice(html.indexOf('<div class="user-info">'),html.indexOf('<aside id="newsletter-invitation"'));assert.doesNotMatch(header,/kq-ai-download|kq-delete-feedback/);assert.match(html,/<details id="kq-ai-download-setting" hidden/);assert.match(html,/<details id="kq-feedback-privacy" hidden/);assert.match(dash,/KlimaReview\.packet\(b\)\.length/);});
test('feedback presence checks only the current signed-in account and server state',async()=>{const F=require('./engineering-feedback'),before=global.firebase,user={uid:'case',emailVerified:true},auth={currentUser:user};let has=false;const firestore=()=>({collection:name=>({doc:uid=>({get:async opts=>{if(name!=='engineeringFeedbackV1'||uid!=='case'||opts.source!=='server')throw Error('Wrong scope');return {exists:has};}})})});try{global.firebase={apps:[{}],auth:()=>auth,firestore};assert.equal(await F.exists(),false);has=true;assert.equal(await F.exists(),true);auth.currentUser=null;await assert.rejects(F.exists(),/Sign-in/);}finally{global.firebase=before;}});

test('reference air density adapts to station pressure and coil schedule is explicit in report',()=>{const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),sea=S.airflowView(1000,[{t:20,p:101325,w:10}]),high=S.airflowView(1000,[{t:20,p:80000,w:10}]);assert.ok(sea.density>high.density);assert.ok(Math.abs(high.density-(80000-80000*.01/(.621945+.01))/(287.05*293.15))<1e-10);assert.equal(sea.densityValid,1);assert.match(S.airflowView(1000,[{t:null,p:80000,w:10}]).statement,/no valid coincident EPW density/);const schedule=Array.from({length:24},(_,i)=>i>=7&&i<19),b=S.build(r,true,{coil:{schedule}});assert.equal(b.airflow.densityValid,8760);assert.match(b.airflow.statement,/EPW-derived mean dry-air density/);assert.match(b.coilView.scheduleText,/07:00–19:00 \(12 hours\/day\)/);assert.match(b.coilView.scheduleText,/4,380 scheduled file hours/);const html=P.render(r,'test',true,{coil:{schedule}});assert.match(html,/Water \/ Condensate tab/);assert.match(html,/General HVAC exposure is continuous-flow/);});

test('full analysis worker emits real stages and returns equivalent engineering study',()=>{const vm=require('node:vm'),fs=require('node:fs'),S=require('./climate-study'),messages=[],context=vm.createContext({self:{postMessage:x=>messages.push(x)}});context.importScripts=(...urls)=>{for(const url of urls)vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,url.split('?')[0]),'utf8'),context);};vm.runInContext(fs.readFileSync(require.resolve('./analysis-worker'),'utf8'),context);const content=fixture();context.self.onmessage({data:{content,si:true,limits:{}}});assert.deepEqual(messages.slice(0,2).map(x=>x.stage),['weather','science']);const last=messages.at(-1);assert.ok(!last.error,last.error);assert.deepEqual(JSON.parse(JSON.stringify(last.result)),analyze(content));assert.deepEqual(JSON.parse(JSON.stringify(last.study)),JSON.parse(JSON.stringify(S.build(analyze(content),true))));});

test('consulting print brief uses exact weather source and keeps diagnostics optional',()=>{const P=require('./scientific-report'),r=analyze(fixture()),source='CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025.epw',brief=P.renderBrief(r,source,true);assert.match(brief,/Climate design brief/);assert.ok(brief.includes(source));assert.match(brief,/Design response/);assert.match(brief,/Water \/ Condensate tab/);assert.match(brief,/Supplied design weather/);assert.doesNotMatch(brief,/Train n|Neural RMSE|Standardized predictor|Model comparison, weather regimes and uncertainty/);assert.ok(brief.length<P.render(r,source,true).length*.75);assert.equal(P.reportFilename(r,source),'CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025 - KlimaKoIQ Full Report');assert.match(P.reportFilename(r,source,false),/Engineering Report$/);});

test('discipline intelligence retains evidence and design deliverables without statistical dumps',()=>{const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),b=S.build(r,true),brief=P.renderBrief(r,'test.epw',true,{},b),csv=S.csv(b);assert.equal(b.disciplineBrief.length,9);assert.ok(b.disciplineBrief.every(g=>g.reference&&g.topics.length>=1&&g.topics.every(q=>q.meaning&&q.action&&q.verify&&q.tradeoff!==undefined)));for(const g of b.disciplineBrief)for(const q of g.topics){assert.ok(brief.includes(q.title.replace(/&/g,'&amp;')));for(const x of q.evidence){const m=b.rows.find(z=>z.id===x.id);assert.ok(Number.isFinite(m.value));assert.equal(x.value,m.display);}}assert.match(brief,/Trade-off \/ limitation/);assert.match(brief,/Verify \/ deliverables/);assert.match(csv,/Engineering interpretation/);assert.doesNotMatch(brief,/See ranked applicable design rules|Train n|Neural RMSE/);});

test('climate optimization compares transparent scenarios and preserves discipline evidence',()=>{const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),b=S.build(r,true),q=b.optimization;assert.ok(q.length>=9);assert.ok(q.every(x=>x.rows.length&&x.interpretation&&x.application&&x.limitations));const h=q.find(x=>x.title==='Compare ventilation treatment and plant efficiency');assert.equal(h.rows.length,4);const report=P.renderBrief(r,'test.epw',true,{},b);assert.match(report,/Design application/);assert.match(report,/Scenario boundaries/);assert.match(report,/Parametric enclosure selection/);assert.match(S.csv(b),/Measure-by-measure economic ceiling/);assert.doesNotMatch(report,/Train n|Neural RMSE|>undefined<|\bNaN\b/);const missing=S.build(analyze(fixture({missing:true})),true);assert.ok(missing.optimization.some(x=>x.title==='Comparative system input withheld'));});

test('2021 design weather and station-specific classification preserve unsupported extremes',()=>{
 const D=require('./design-weather'),h=Array(16).fill(''),c=Array(32).fill(''),x=Array(16).fill('');
 h[1]=2;h[15]=.453;c[2]=33;c[16]=22;
 const loc={station:'875850',latitude:-34.59,longitude:-58.484,country:'ARG'};
 const result=D.parseHeader(['DESIGN CONDITIONS',1,'2021 ASHRAE Handbook','Heating',...h,'Cooling',...c,'Extremes',...x].join(','),loc);
 assert.equal(result.available,true);assert.equal(result.values['heat99.6'],2);assert.equal(result.values['cool0.4'],33);assert.equal(result.values['dehum0.4'],22);assert.equal(result.values.annualMin,null);assert.equal(D.referenceZone(loc).zone,'3A');
 assert.equal(D.referenceZone({...loc,latitude:0}),null);
});
test('unknown rainfall duration preserves raw depth without authorizing hourly rainfall or intensity',()=>{
 const E=require('./engine'),S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 lines[0]='LOCATION,Test,BA,ARG,TMY,875850,-34.59,-58.484,-3,25';
 for(let j=8;j<lines.length;j++){const x=lines[j].split(',');x[6]=[24.5,23,21,18,15,12,11.5,13,15,18,21,23][+x[1]-1];x[7]=Math.min(10,+x[6]);x[33]=j===8?7:j<=1208?1:0;x[34]=0;lines[j]=x.join(',');}
 const r=E.analyze(lines.join('\n')),b=S.build(r,true),pdf=P.renderBrief(r,'test.epw',true,{},b);
 assert.equal(r.annual.precipitationRawMM,1207);assert.equal(r.annual.precipitationMM,null);assert.equal(r.predesign.rainHours,null);assert.equal(r.predesign.rainAudit.provisional,true);assert.equal(r.predesign.rainWind.n,0);assert.equal(E.envelopePredesign(r.predesign).roofYieldProvisional,1207*.8);
 assert.ok(b.rows.some(x=>x.id==='rainRaw'&&x.value===1207));assert.match(pdf,/unverified|unknown accumulation duration/i);assert.ok(!b.classifications.some(x=>x.system==='NECB'));assert.equal(b.design.zone,'3A');
});
test('coincident cooling sensitivity retains influential peak and vertical irradiation is separate',()=>{
 const E=require('./engine'),S=require('./climate-study'),lines=fixture().split('\n');
 for(let j=8;j<lines.length;j++){const x=lines[j].split(',');x[6]=j===100?33:28;x[7]=j===100?29.5:18;x[8]=j===100?82:55;lines[j]=x.join(',');}
 const r=E.analyze(lines.join('\n')),ops=E.operationsStudy(r.exposure.samples),b=S.build(r,true);
 assert.equal(ops.peakAudit.review,true);assert.ok(ops.peakAudit.peak.combined>ops.peakAudit.withoutPeak.combined);assert.equal(ops.n,8760);assert.equal(r.verticalSolarOptions.length,4);assert.ok(r.verticalSolarOptions.every(x=>x.tilt===90));assert.match(b.interpretations.orientation,/Vertical façade hot-hour resource/);assert.match(b.interpretations.peakSensitivity,/Raw observation retained/);
});

test('zone design intelligence covers 0 through 8 and honors moisture evidence',()=>{
 const A=require('./adaptive-climate'),E=require('./engine'),r=analyze(fixture()),ops=E.operationsStudy(r.exposure.samples),cl=A.profile(r,ops),format=(x,k)=>String(x)+' '+k;
 const summaries=[],actions=[];
 for(let n=0;n<=8;n++){const zone=n<=6?n+'A':String(n),v=A.engineeringBasis(r,ops,cl,{zone},null,format);assert.equal(v.zone,zone);assert.equal(v.topics.length,7);assert.ok(v.topics.every(x=>x.action&&x.verify&&x.tradeoff));summaries.push(v.summary);actions.push(v.topics[0].action);}
 assert.equal(new Set(summaries).size,9);assert.equal(new Set(actions).size,9);
 const dry=A.engineeringBasis(r,ops,cl,{zone:'3B'},null,format),marine=A.engineeringBasis(r,ops,cl,{zone:'4C'},null,format);
 assert.match(dry.moisture,/dry subtype/);assert.match(marine.moisture,/marine subtype/);
 const estimate=A.engineeringBasis(r,ops,cl,{}, {zone:'4'},format);assert.match(estimate.source,/Provisional/);assert.match(estimate.moisture,/not assigned/);
 const unknown=A.engineeringBasis(r,{...ops,annual:null},cl,{},null,format);assert.equal(unknown.zone,null);assert.equal(unknown.topics.length,0);assert.match(unknown.summary,/unavailable/);
});
test('Hong Kong stations remain distinct and zone basis reaches the report and CSV',()=>{
 const D=require('./design-weather'),S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 lines[0]='LOCATION,Hong Kong International,,HKG,TMY,450070,22.309,113.922,8,10';
 for(let j=8;j<lines.length;j++){const x=lines[j].split(',');x[6]=30;x[7]=25;x[8]=75;lines[j]=x.join(',');}
 const r=analyze(lines.join('\n')),b=S.build(r,true),brief=P.renderBrief(r,'hk.epw',true,{},b);
 assert.equal(D.referenceZone(r.location).zone,'1A');assert.equal(D.referenceZone({...r.location,station:'450050',latitude:22.302,longitude:114.174}).zone,'2A');
 assert.equal(b.climateBasis.zone,'1A');assert.equal(b.currency,'HKD');assert.match(brief,/typhoon/i);assert.match(brief,/Electricity \(Wiring\) Regulations/);assert.match(brief,/Climate-zone design response/);assert.match(S.csv(b),/Climate zone engineering basis/);assert.match(b.interpretations.orientation,/North.*|South.*/);assert.equal(r.verticalSolarOptions.length,4);
});

test('reference audit verifies Sha Tin and derives provisional moisture zones only with qualified rain',()=>{
 const D=require('./design-weather');
 assert.equal(D.referenceZone({station:'450390',latitude:22.402,longitude:114.21}).zone,'2A');
 assert.equal(D.referenceZone({station:'450041',latitude:22.312,longitude:114.173}),null);
 const make=(t,p,lat=40)=>({monthly:t.map((v,i)=>({meanTemperatureC:v,temperatureSamples:720,hours:720,precipitationMM:p[i]})),location:{latitude:lat},annual:{meanTemperatureC:t.reduce((a,b)=>a+b,0)/12},predesign:{rain:p.reduce((a,b)=>a+b,0)}});
 const thermal=D.thermalScreen({hAshrae:2700,c10:1000});
 const t=[4,6,9,12,15,18,20,20,17,13,9,5];
 assert.equal(D.moistureScreen(make(t,[100,100,80,30,20,10,5,10,20,90,110,120]),thermal).zone,'4C');
 assert.equal(D.moistureScreen(make(t,Array(12).fill(5)),thermal).zone,'4B');
 const hot=Array(12).fill(28),zone=D.thermalScreen({hAshrae:0,c10:5500});
 assert.equal(D.moistureScreen(make(hot,Array(12).fill(200)),zone).zone,'1A');
 assert.equal(D.moistureScreen({...make(hot,Array(12).fill(200)),predesign:{rain:null}},zone),null);
 assert.equal(D.thermalScreen({hAshrae:4500,c10:3000}).zone,'6');
});

test('cooling tower heat-water-solids balance reconciles and rejects invalid inputs',()=>{
 const E=require('./engine'),q=E.towerWaterBalance(1000,.8,3,50),higher=E.towerWaterBalance(1000,.8,5,50);
 assert.ok(Math.abs(q.evaporation-1000*3600*.8/2450)<1e-9);
 assert.ok(Math.abs(q.makeup-q.evaporation-q.blowdown-q.drift)<1e-9);
 assert.ok(Math.abs(q.achievedCycles-3)<1e-9);assert.ok(Math.abs(higher.achievedCycles-5)<1e-9);assert.ok(higher.makeup<q.makeup);
 assert.equal(E.towerWaterBalance(1000,1.1,3),null);assert.equal(E.towerWaterBalance(1000,.8,1),null);
 assert.equal(E.towerWaterBalance(1000,.8,3,1000).cyclesLimitedByDrift,true);
});

test('90.1-2022 reference climate is edition-specific and never silently substituted',()=>{
 const D=require('./design-weather'),loc={country:'HKG',station:'450070',latitude:22.309,longitude:113.922};
 const code=D.energyCodeZone(loc,{zone:'1A'});
 assert.equal(code.zone,'1A');assert.match(code.edition,/169-2013/);
 assert.match(D.energyCodeZone(loc,{zone:'2A'}).reason,/differs from newer/);
 assert.equal(D.energyCodeZone({...loc,latitude:0},{zone:'1A'}).zone,null);
 assert.equal(D.energyCodeZone({...loc,station:'450390'},{zone:'2A'}).status,'unverified');
 assert.match(D.energyCodeZone({country:'USA',station:'722580'},{zone:'2A'}).reason,/county/);
 assert.match(D.energyCodeZone({country:'CAN',station:'712010'},{zone:'4C'}).reason,/Table A-5/);
 assert.equal(D.jurisdictionRows(loc,{zone:'1A'}).find(x=>x.system.includes('90.1-2022')).zone,'1A');
});

test('complete PDF contains every qualified study chart and is default print view',()=>{const S=require('./climate-study'),P=require('./scientific-report'),r=analyze(fixture()),b=S.build(r,true),html=P.render(r,'test.epw',true,{},b);for(const v of b.visuals){assert.ok(html.includes(v.title.replace(/&/g,'&amp;')),v.id+' missing visual or coverage notice');}assert.match(html,/Discipline and system priorities at a glance/);const src=require('node:fs').readFileSync('scientific-report.js','utf8');assert.match(src,/let detailed=true/);assert.match(src,/Full Report · qualified engineering climate screening/);assert.match(html,/<h1>Full Report<\/h1>/);assert.match(P.renderBrief(r,'test.epw',true,{},b),/<h1>Engineering Report<\/h1>/);});

test('report station maps are anchored to validated EPW coordinates and placed first',()=>{const P=require('./scientific-report'),r=analyze(fixture()),q=P.stationCoordinates(r),html=P.render(r,'test.epw',true),brief=P.renderBrief(r,'test.epw',true);assert.equal(q.lat,r.location.latitude);assert.equal(q.lon,r.location.longitude);for(const h of [html,brief]){assert.match(h,/data-station-map="globe"/);assert.match(h,/data-station-map="local"/);assert.ok(h.indexOf('00 / WEATHER STATION LOCATION')<h.indexOf(h===html?'Climate classification':'01 / EXECUTIVE SUMMARY'));assert.match(h,/OpenStreetMap contributors/);}assert.equal(P.stationCoordinates({location:{latitude:null,longitude:44}}),null);assert.equal(P.stationCoordinates({location:{latitude:91,longitude:44}}),null);assert.match(P.stationLocation({location:{latitude:null,longitude:44}}),/Maps withheld/);const src=require('node:fs').readFileSync('scientific-report.js','utf8');assert.match(src,/coordinates:\[q.lon,q.lat\]/);assert.match(src,/preserveDrawingBuffer:true/);assert.match(src,/Preparing station maps/);});

test('station snapshot lifecycle retains only the selected weather and never starts map requests in print',async()=>{
 const P=require('./scientific-report'),fs=require('node:fs'),src=fs.readFileSync('scientific-report.js','utf8'),html=fs.readFileSync('ace.html','utf8');
 const first={location:{latitude:32.734,longitude:-117.183,station:'722900'}},next={location:{latitude:49.3,longitude:-123.1,station:'712010'}};
 try{
  const pending=P.prepareStationSnapshots(first);assert.equal(P.prepareStationSnapshots(first),pending);
  assert.equal(P.snapshotFor(first).result,first);assert.equal(P.snapshotFor(next),null);
  const result=await pending;assert.ok(result.globe.fallback&&result.local.fallback);assert.match(decodeURIComponent(result.globe.url),/32.7340°, -117.1830°/);
  const old=P.snapshotFor(first),replacement=P.prepareStationSnapshots(next);assert.equal(old.controller.signal.aborted,true);assert.equal(old.maps,null);assert.equal(P.snapshotFor(first),null);
  const updated=await replacement;assert.match(decodeURIComponent(updated.local.url),/49.3000°, -123.1000°/);
  P.clearStationSnapshots();assert.equal(P.snapshotFor(next),null);
  const stale=P.prepareStationSnapshots(first);P.clearStationSnapshots();assert.deepEqual(await stale,{});assert.equal(P.snapshotFor(first),null);
  assert.deepEqual(await P.prepareStationSnapshots({location:{latitude:null,longitude:2}}),{});
  assert.match(html,/void window\.KlimaScientificReport\?\.prepareStationSnapshots\(summary\)/);
  assert.match(html,/function releaseWeatherData\(\)\{\s*window\.KlimaScientificReport\?\.clearStationSnapshots\(\)/);
  const print=src.slice(src.indexOf(' function open('));assert.doesNotMatch(print,/captureStationMap\(|prepareStationSnapshots\(|loadReportMaps\(/);assert.match(print,/record\.promise/);
  assert.doesNotMatch(src,/localStorage|sessionStorage|indexedDB/);
 }finally{P.clearStationSnapshots();}
});

test('jurisdiction classification rows adapt across worldwide weather files and report variants',()=>{
 const S=require('./climate-study'),P=require('./scientific-report'),base=analyze(fixture());
 for(const [country,state,necb,cec,iecc] of [['CAN','BC',true,false,false],['Canada','ON',true,false,false],['USA','CA',false,true,true],['United States','California',false,true,true],['USA','TX',false,false,true],['ARG','BA',false,false,false],['PHL','NCR',false,false,false],['HKG','',false,false,false],['NOR','OS',false,false,false],['AUS','NSW',false,false,false],['','',false,false,false]]){
  const r={...base,location:{...base.location,country,state}},b=S.build(r,true),has=name=>b.classifications.some(x=>x.system===name);
  assert.equal(has('NECB'),necb,country+state);assert.equal(has('California Title 24 / CEC'),cec,country+state);assert.equal(has('US IECC / DOE-PNNL map'),iecc,country+state);
  assert.ok(has('ASHRAE Standard 169')&&has('Köppen–Geiger'));assert.ok(b.classifications.every(x=>x.status!=='Not applicable'));
  const full=P.render(r,'test.epw',true,{},b),brief=P.renderBrief(r,'test.epw',true,{},b),csv=S.csv(b);
  for(const [name,expected] of [['NECB',necb],['California Title 24 / CEC',cec],['US IECC / DOE-PNNL map',iecc]]){
   const row=b.classifications.find(x=>x.system===name);
   assert.equal(!!row,expected);
   assert.equal(full.includes('<td>'+name+'</td>'),expected);
   assert.equal(brief.includes(name+' '),expected);
   assert.equal(csv.includes('"'+name+'"'),expected);
  }
 }
});

test('global climate QA/QC: source units, traceability, event thresholds, flow and jurisdiction',()=>{
 const E=require('./engine'),S=require('./climate-study'),P=require('./scientific-report'),lines=fixture().split('\n');
 lines[0]='LOCATION,Seoul,Seoul,KOR,TMY,471080,37.57,126.97,9,86';
 for(let i=8;i<lines.length;i++){const x=lines[i].split(',');x[24]=i===8?9998:20;x[28]=i===8?93:25;x[30]=i===8?36:0;if(i>=8&&i<48){x[6]=29;x[7]=21;x[8]=60;}if(i>=48&&i<58){x[6]=31;x[7]=21;x[8]=55;}if(i>=58&&i<82){x[6]=-17;x[7]=-20;x[8]=65;}lines[i]=x.join(',');}
 const r=E.analyze(lines.join('\n')),b=S.build(r,false);
 assert.equal(r.supplemental.fields.visibility.n,8759);assert.equal(r.supplemental.fields.visibility.mean,20);
 assert.equal(r.quality.supplementalReview.visibility.rawMax,9998);assert.equal(r.quality.supplementalReview.visibility.excludedN,1);
 assert.equal(r.quality.supplementalReview.precipitableWater.rawMax,93);assert.equal(r.quality.supplementalReview.precipitableWater.reviewN,1);assert.equal(r.supplemental.fields.precipitableWater.n,8760);
 assert.equal(r.quality.supplementalReview.snowDepth.rawMax,36);assert.equal(r.quality.supplementalReview.snowDepth.peak.hour,1);
 assert.equal(b.currency,'KRW');assert.equal(b.electricPrice,null);assert.ok(b.classifications.some(x=>x.system.startsWith('Korea —')));
 assert.equal(b.climate.events.humidHeat.hours,10);const event=b.science.transitions.find(x=>x[0].startsWith('Humid heat'));assert.equal(event[1],10);assert.equal(event[2],9);assert.match(event[0],/86(?:\.0)? °F/);
 const flow=b.rows.find(x=>x.id==='oaHeat');assert.match(flow.method,/1,000 CFM.*lb\/s/);assert.doesNotMatch(flow.method,/Continuous 1 lb\/s/);
 const stress=b.optimization.find(x=>x.title==='Cold-weather performance and frost-control sensitivity');assert.ok(stress);assert.match(stress.limitations,/stress test only/);
 const econ=b.optimization.find(x=>x.title==='Measure-by-measure economic ceiling');assert.match(econ.rows[0][2],/Withheld.*KRW/);
 const full=P.render(r,'seoul.epw',false,{},b),brief=P.renderBrief(r,'seoul.epw',false,{},b);
 assert.match(full,/Climate screening · engineering decision support/);assert.match(brief,/Not a project Basis of Design/);assert.doesNotMatch(full,/01 \/ BASIS OF DESIGN|Continuous 1 lb\/s|A2 \/ REGRESSION ANALYSIS/);assert.match(P.render(r,'seoul.epw',false,{includeResearchAppendix:true},b),/A2 \/ REGRESSION ANALYSIS/);
 const user=S.build(r,true,{electricPrice:150});assert.equal(user.electricPrice,150);assert.ok(user.optimization.find(x=>x.title==='Measure-by-measure economic ceiling').rows.some(row=>row[2].endsWith(' KRW')));
});

test('patch reconciliation: advisory source limits, elevation pressure and adaptive persistence',()=>{
 const E=require('./engine'),S=require('./climate-study');
 const edit=(elevation,fn)=>{const lines=fixture().split('\n'),header=lines[0].split(',');header[9]=String(elevation);lines[0]=header.join(',');for(let i=8;i<lines.length;i++){const row=lines[i].split(',');fn(row,i-8);lines[i]=row.join(',');}return lines.join('\n');};
 const r=E.analyze(edit(762,(row,i)=>{row[9]=94700;row[24]=i===0?8000:i===1?150:20;row[28]=i===0?95:30;}));
 assert.equal(r.quality.supplementalReview.visibility.reviewN,2);
 assert.equal(r.quality.supplementalReview.visibility.excludedN,1);
 assert.equal(r.supplemental.fields.visibility.n,8759);
 assert.equal(r.supplemental.fields.precipitableWater.n,8760);
 assert.equal(r.quality.elevationPressureReview.review,true);
 assert.ok(r.warnings.some(x=>/elevation and pressure disagree/.test(x)));
 assert.equal(E.analyze(edit(566,row=>{row[9]=94700;})).quality.elevationPressureReview.review,false);
 const t=E.analyze(edit(100,row=>{row[6]=29;row[7]=22;row[8]=66;}));
 const initial=S.build(t,true),changed=S.build(t,true,{heatC:28,coldC:30,extremeHeatC:29});
 assert.equal(initial.climate.events.humidHeat.hours,0);
 assert.equal(initial.science.transitions.find(x=>x[0].startsWith('Humid heat'))[1],0);
 assert.equal(changed.climate.events.humidHeat.hours,8760);
 for(const [name,n] of changed.science.transitions.slice(0,3)){assert.ok(n>8000,name);}
 assert.match(changed.science.transitions[0][0],/Cold < 30/);
 assert.match(changed.science.transitions[1][0],/Extreme heat ≥ 29/);
 const ip=S.build(t,false,{heatC:28});
 assert.match(ip.science.transitions.find(x=>x[0].startsWith('Humid heat'))[0],/82\.4 °F/);
 for(const [si,factor] of [[true,1],[false,2.204622622]]){const b=S.build(E.analyze(fixture()),si),row=b.rows.find(x=>x.id==='oaHeat'),mass=row.method.match(/\(([\d.]+) (kg\/s|lb\/s) dry-air mass flow\)/);assert.ok(mass);assert.ok(Math.abs(+mass[1]-b.airflow.massFlow*factor)<.001);}
});
