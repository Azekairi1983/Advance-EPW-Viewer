// Optional cross-check against locally supplied EPW reference files. No bundled data.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {analyze}=require('./engine');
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
  console.log(`${name}: ${count} hours, temperature and solar reconciled; wind distributions reconcile`);
}
console.log(`${files.length} EPW files validated.`);
