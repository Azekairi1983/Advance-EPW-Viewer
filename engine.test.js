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
