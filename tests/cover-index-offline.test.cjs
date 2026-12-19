// Pure Node verification, independent of a browser or external network.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const index=require('../classic/report-cover-index.js');
const dir=path.join(__dirname,'../classic/report-cover-assets');
test('manifest and actual cached originals satisfy provenance and pixel bounds',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(dir,'station_covers.json'),'utf8'));
 assert.deepEqual(index.manifest,manifest);
 const jpegSize=b=>{let i=2;assert.equal(b.readUInt16BE(0),0xffd8);while(i<b.length){while(b[i]===0xff)i++;const marker=b[i++],n=b.readUInt16BE(i);if([0xc0,0xc1,0xc2].includes(marker))return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];i+=n;}throw Error('Missing JPEG SOF');};
 for(const p of manifest.images){assert.equal(index.validEntry(p),true);const bytes=fs.readFileSync(path.join(dir,p.asset));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),p.sha256);assert.deepEqual(jpegSize(bytes),[p.width,p.height]);for(const field of ['license','attribution_text','source_url','sha256'])assert.equal(index.validEntry({...p,[field]:''}),false);assert.equal(index.validEntry({...p,width:800,height:3000}),false);}
});
test('actual station matches and exact spatial rejection',()=>{
 const a=index.lookup({lat:-41.149,lon:145.152},'au',{city:'Luncheon Hill Forestry',region:'Tasmania'},'AUS_TAS_Luncheon.Hill.Forestry.959560_TMYx.2011-2025.epw');assert.equal(a[0].scope,'region');assert.ok(a[0].distanceKm>34&&a[0].distanceKm<35);
 const b=index.lookup({lat:43.3306,lon:145.5856},'jp',{city:'Nemuro',region:'Hokkaido'},'JPN_HK_Nemuro.474200_TMYx.2011-2025.epw');assert.equal(b[0].scope,'city');assert.ok(b[0].distanceKm<1);
 assert.deepEqual(index.lookup({lat:-41.149,lon:145.152},'au',{city:'Luncheon Hill Forestry',region:'Tasmania'},'AUS_TAS_Unknown.123456.epw'),[]);
 assert.deepEqual(index.lookup({lat:-41.149,lon:145.152},'us',{city:'Smithton',region:'Tasmania'},'USA_959560.epw'),[]);
 assert.ok(index.distance(index.point(0,179.99),index.point(0,-179.99))<3);
});
test('country waterfall cancels hung providers under shared budget',async()=>{
 const source=fs.readFileSync(path.join(__dirname,'../classic/report-cover-presentation.js'),'utf8'),mod={exports:{}},seen=[];
 const patched=source.replace("Wikimedia:async signal=>{for(const p of direct.slice(0,1)){const photo=await directPhoto(p,signal);if(photo)return photo;}return signal.aborted?null:nationalPhoto(code,signal);}","Wikimedia:signal=>mock('Wikimedia',signal)").replace("Wikidata:signal=>wikidataCountryPhoto(code,signal)","Wikidata:signal=>mock('Wikidata',signal)").replace("Openverse:signal=>openversePhoto(code,null,signal)","Openverse:signal=>mock('Openverse',signal)");
 new Function('module','window','mock',patched)(mod,{performance},(name,signal)=>new Promise(resolve=>{seen.push({name,signal});signal.addEventListener('abort',()=>resolve(null),{once:true});}));
 const start=performance.now();assert.equal(await mod.exports.selectPhoto({lat:50,lon:-100},'ca','Unknown, MB, CAN',()=>true,{reportSource:'CAN_X.123456.epw'}),null);
 assert.ok(performance.now()-start<1500);assert.ok(seen.length>=1&&seen.length<=3);assert.ok(seen.every(x=>x.signal.aborted));
 const n=seen.length;await mod.exports.selectPhoto({lat:50,lon:-100},'ca','Unknown, MB, CAN',()=>true,{});assert.equal(seen.length,n);
});
test('global geographic SVG is deterministic, non-photo, self-contained',()=>{
 const cover=require('../classic/report-cover-presentation.js');
 for(const [code,lat,lon] of [['au',-41.149,145.152],['jp',43.33,145.58],['aq',-78,12],['no',78,15],['ki',1,179.9],['us',32.7,-117.1], [null,0,0]]){
  const snap={dashboard:{station:{lat,lon}}};const a=cover.geographicFallback(snap,code),b=cover.geographicFallback(snap,code);assert.equal(a.data,b.data);
  const svg=decodeURIComponent(a.data.split(',')[1]);assert.match(svg,/viewBox="0 0 1600 1022"/);assert.doesNotMatch(svg,/<(?:image|script|foreignObject)\b|href=/i);assert.equal(a.provenance,'procedural_geographic_svg');assert.equal(a.scope,'geographic');
 }
});
