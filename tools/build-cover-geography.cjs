// Precompute compact geographic cover paths from the project's existing
// public-domain Natural Earth 1:110m dataset. No network or new data source.
const fs=require('node:fs'),path=require('node:path');
const maps=require('../classic/report-map-presentation.js');
const cover=path.join(__dirname,'../classic/report-cover-presentation.js');
function worldPath(){
 const url=maps.offlineLocator({lat:0,lon:0},'globe').url;
 const svg=decodeURIComponent(url.slice(url.indexOf(',')+1));
 const boundaries=[...svg.matchAll(/<path d="([^"]+)" fill="#e2e7d4"/g)];
 if(boundaries.length<100)throw Error('Expected Natural Earth land boundaries');
 // Integer pixel quantization at 720x460. Remove duplicate consecutive
 // vertices; retain a fixed projected world and all recognizable outlines.
 const rings=boundaries.flatMap(item=>item[1].split(' Z').filter(Boolean));
 return rings.map(ring=>{
  const pts=[...ring.matchAll(/[ML](-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)]
    .map(v=>Math.round(Number(v[1]))+' '+Math.round(Number(v[2])))
    .filter((p,i,arr)=>!i||p!==arr[i-1]);
  if(pts.length<3)return '';
  return 'M'+pts.join('L')+'Z';
 }).join('');
}
function generatedLine(){return 'const COVER_WORLD_LAND='+JSON.stringify(worldPath())+';';}
if(require.main===module){
 const before=fs.readFileSync(cover,'utf8');
 const updated=before.replace(/^const COVER_WORLD_LAND=.*;$/m,generatedLine());
 if(updated===before&&!before.includes(generatedLine()))throw Error('Missing generated land marker');
 if(process.argv.includes('--check')){if(updated!==before)throw Error('Stale geographic path');}
 else fs.writeFileSync(cover,updated);
}
module.exports={worldPath,generatedLine};
