const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../classic/atlas-ui.js'),'utf8');
const pick=new Function(src.slice(src.indexOf('function pickStationFeature'),src.indexOf('function addStations'))+'return pickStationFeature;')();
const feature=(x,y,properties)=>({geometry:{type:'Point',coordinates:[x,y]},properties});
test('touch selects nearest visible station or cluster, not an arbitrary feature',()=>{
 const station=feature(14,3,{id:'station-a'}),cluster=feature(3,4,{cluster_id:2});
 const m={queryRenderedFeatures:(box,opts)=>{assert.deepEqual(opts.layers,['kq-points','kq-clusters']);return [station,cluster];},project:([x,y])=>({x,y})};
 assert.equal(pick(m,{x:0,y:0},22),cluster);
 assert.equal(pick(m,{x:15,y:3},22),station);
 assert.equal(pick(m,{x:100,y:100},22),null);
});
test('touch atlas retains early cluster expansion and responsive resize',()=>{
 assert.match(src,/clusterMaxZoom:touch\(\)\?6:11/);
 assert.match(src,/touch\(\)\?22:6/);
 assert.match(src,/new ResizeObserver/);
 assert.match(src,/scrollIntoView/);
 assert.match(src,/selectedMarker\?\.remove/);
 new Function(src);
});
