// Optional cross-check against locally supplied EPW reference files. No bundled data.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {analyze}=require('./engine');
const S=require('./climate-study'),P=require('./scientific-report');
const folder=process.argv[2];
if(!folder)throw Error('Usage: node validate-samples.js <directory of EPWs>');
const files=fs.readdirSync(folder).filter(name=>name.toLowerCase().endsWith('.epw'));
assert.ok(files.length,'No EPW files to validate');
for(const name of files){
  const content=fs.readFileSync(path.join(folder,name),'utf8');
  const r=analyze(content);
  // Independent direct reading of raw columns, rather than reusing engine.parse.
  let count=0,tempCount=0,solarCount=0,tempSum=0,solarSum=0;
  for(const line of content.trim().split(/\r?\n/).slice(8)){
    const c=line.split(',');count++;
    if(c[6].trim()&&Number(c[6])>=-70&&Number(c[6])<=70){tempSum+=Number(c[6]);tempCount++;}
    if(c[13].trim()&&Number(c[13])>=0&&Number(c[13])<9999){solarSum+=Number(c[13]);solarCount++;}
  }
  assert.equal(r.annual.hours,count);assert.equal(r.annual.temperatureSamples,tempCount);
  if(tempCount)assert.ok(Math.abs(r.annual.meanTemperatureC-tempSum/tempCount)<1e-9);
  if(solarCount===count)assert.ok(Math.abs(r.annual.solarKWhM2-solarSum/1000)<1e-9);else assert.equal(r.annual.solarKWhM2,null);
  assert.equal(r.monthly.reduce((n,m)=>n+m.hours,0),count);
  for(const wind of r.charts.wind){assert.equal(wind.counts.flat().reduce((a,b)=>a+b,0)+wind.calm,wind.valid);if(wind.valid)assert.ok(Math.abs(wind.percentages.flat().reduce((a,b)=>a+b,0)+wind.calmPercent-100)<1e-8);}
  const b=S.build(r,true),html=P.render(r,name),csv=S.csv(b);
  for(const f of b.findings){assert.ok(html.includes(f.title)&&csv.includes(f.title),f.id+' report mismatch');}
  assert.equal((html.match(/<section(?:\s[^>]*)?>/g)||[]).length,(html.match(/<\/section>/g)||[]).length);
  if(r.quality.windMonths.length){assert.equal(r.annual.meanWindMS,null);assert.ok(!b.findings.some(f=>f.id==='wind'));}
  if(r.quality.snowSuspect)assert.ok(!b.findings.some(f=>f.id==='snow'));
  if(b.climate.dominant==='cooling')assert.equal(b.findings[0].id,'cooling');
  if(r.annual.temperatureSamples===count&&b.climate.loads.total!==null&&!r.quality.windMonths.length&&!r.quality.snowSuspect)assert.ok(!b.findings.some(f=>f.id==='quality'));
  // Named stations are used only to select independent regression expectations.
  if(/Vancouver\.Harbour.*2011-2025/i.test(name)){assert.deepEqual(r.quality.windMonths.map(m=>m.month),[1,3,6,10,11,12]);assert.ok(r.quality.snowSuspect);}
  if(/Wainwright/i.test(name))assert.equal(b.climate.dominant,'heating');
  if(/Riyadh/i.test(name)){assert.equal(b.climate.dominant,'cooling');assert.equal(b.findings[0].id,'cooling');}
  const night=b.system.nightScreen;for(const [id,key] of [['night','dryHours'],['nightDays','dryDays'],['nightMoist','moistHours'],['nightMoistDays','moistDays']])assert.equal(b.rows.find(x=>x.id===id).value,night[key]);
  if(/Vancouver\.Harbour.*2011-2025/i.test(name)){assert.equal(night.dryDays,12);assert.equal(night.moistDays,7);assert.equal(night.dryHours,81);assert.equal(night.moistHours,50);assert.ok(b.findings.findIndex(x=>x.id==='latent')>b.findings.findIndex(x=>x.id==='damp'));assert.ok(b.findings.find(x=>x.id==='latent').score<30);}
  assert.ok(b.design.table.filter(x=>x.label.includes('coincident')).every(x=>!x.flag&&x.difference==='Not comparable'));
  if(/Manila/i.test(name)){assert.equal(b.climate.dominant,'latent');assert.equal(b.findings[0].id,'latent');assert.ok(b.noHeating);assert.ok(b.windPeak.isolated);assert.ok(b.plumbingOpportunity);assert.ok(!b.findings.some(f=>f.id==='condensate'));assert.ok(b.findings.some(f=>f.id==='hazards'));}
  if(/Brisbane/i.test(name)){assert.equal(b.climate.dominant,'latent');assert.equal(b.climate.seasons[0].name,'Summer');assert.ok(b.interpretations.envelope.includes('Heating conduction dominates'));assert.ok(b.findings.some(f=>f.id==='hazards'));}
  const scaled=S.build(r,true,{loadAirflowCFM:2000});
  assert.deepEqual(b.climate.loads,scaled.climate.loads);assert.deepEqual(b.findings.map(f=>[f.id,f.score]),scaled.findings.map(f=>[f.id,f.score]));
  assert.ok(b.findings.some(f=>f.id==='hazards'));assert.ok(!b.findings.some(f=>f.id==='condensate'));assert.ok(!b.suppressed.some(f=>f.id==='hazards'));
  assert.ok(html.includes('1,000 CFM')&&csv.includes('1,000 CFM'));
  assert.equal(html.includes('<strong>Annual wind rose</strong>'),!!r.charts.wind[0].valid&&!r.quality.windMonths.length);
  if(/Riyadh|Brisbane|Manila/i.test(name))assert.ok(!html.includes('Cool air can have high RH'));
  if(!b.climate.koppen)assert.ok(b.climate.kReason.includes('Precipitation data is needed to classify arid or monsoon types'));
  const d=b.evapAudit,ie=b.indirectAudit,ec=b.eco,chart=b.visuals.find(v=>v.id==='controls');
  assert.equal(ec.below+ec.above+ec.enthalpyRejected+ec.hours,ec.n);
  assert.equal(b.rows.find(v=>v.id==='evap').value,d.hours);assert.equal(chart.series[0].values[chart.labels.indexOf('Direct evap (qualified)')],d.hours);
  assert.equal(b.rows.find(v=>v.id==='indirectEvap').value,ie.hours);assert.equal(chart.series[0].values[chart.labels.indexOf('Indirect evap (qualified)')],ie.hours);
  if(d.hours!==null)assert.equal(d.temperatureOnly,d.hours+d.humidityRejected);
  if(/Manila/i.test(name)){assert.equal(d.hours,0);assert.equal(d.temperatureOnly,646);assert.equal(d.humidityRejected,646);assert.equal(ie.hours,0);assert.equal(ec.above,8760);assert.equal(ec.enthalpyAbove,8760);}
  if(/Brisbane/i.test(name)){assert.equal(d.hours,107);assert.equal(ie.hours,411);assert.equal(ec.hours,2261);}
  if(/Riyadh/i.test(name)){assert.ok(d.hours>0);assert.ok(ie.hours>0);}
  const zones={711180:'7',712010:'4C',945780:'2A',984290:'0A',404370:'1B'},expected=zones[r.location.station];if(expected){assert.equal(b.design.zone,expected);assert.equal(b.design.zoneEdition,String(r.location.station)==='404370'?'169-2021':'169-2021 + Addendum a (2025)');assert.equal(b.design.zoneCurrent,String(r.location.station)!=='404370');assert.ok(html.includes(expected+' (169-2021'));assert.ok(csv.includes(b.design.zoneEdition));console.log('Station '+r.location.station+': '+expected+' ('+b.design.zoneEdition+')');}
  console.log(JSON.stringify({station:name,direct:d,indirect:ie,economizer:ec}));
  console.log(JSON.stringify({night,windPeak:b.windPeak,fan:b.fan,condensate:b.coilView.metrics,recovery:b.rows.filter(x=>['oaRecovery','oaLatentRecovery','oaTotalRecovery'].includes(x.id)),envelope:b.interpretations.envelope,coincident:b.design.table.filter(x=>x.label.includes('coincident')).map(x=>({label:x.label,ashrae:x.ashrae,epw:x.epw,n:x.n,difference:x.difference})),file:name,hours:count,profile:b.climate.traits.map(x=>x.trait),dominant:b.climate.dominant,loads:b.climate.loads,windAudit:r.quality.windMonths,findings:b.findings.slice(0,5).map(({id,title,score,trigger})=>({id,title,score,trigger})),suppressed:b.suppressed,passed:true},null,2));
}
console.log(`${files.length} EPW files validated.`);
