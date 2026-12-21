const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../classic/report-cover-presentation.js'),'utf8');
const slice=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b));
// Run the real nearby search against a synthetic Commons response.
async function nearby({title,description='',categories='',lat=32.74,lon=-117.19}){
 const page={title:'File:'+title,coordinates:[{lat,lon}],imageinfo:[{mime:'image/jpeg',width:3000,height:2000,url:'https://upload.wikimedia.org/a.jpg',descriptionurl:'https://commons.wikimedia.org/wiki/File:a.jpg',extmetadata:{Artist:{value:'A'},LicenseShortName:{value:'CC0'},ImageDescription:{value:description},Categories:{value:categories}}}]};
 const run=new Function('fetch','text','timed','hdImage',
  "const names=new Intl.DisplayNames(['en'],{type:'region'});"+
  slice('function allowedLicense(','async function timed(')+slice('async function localPhoto(','// Curated national')+
  slice('function usablePhotoSize(','async function hdImage(')+slice('const localityNorm=','async function cityCommonsPhoto(')+'return localPhoto;')(
  async()=>({ok:true,json:async()=>({query:{pages:{1:page}}})}),v=>String(v||''),fn=>fn({aborted:false}),async()=>'data:image/jpeg;base64,AA==');
 return run({lat:32.73,lon:-117.17},'us',{city:'San Diego',region:'California'});
}
test('a geotagged building nearby qualifies without naming the country',async()=>{
 const p=await nearby({title:'County Administration Building.jpg'});
 assert.equal(p.title,'County Administration Building.jpg');assert.ok(p.distanceKm<10);
});
test('a building category qualifies an untitled photo',async()=>{
 assert.ok(await nearby({title:'DSC 0042.jpg',categories:'Buildings in San Diego'}));
});
test('distance and subject gates still apply',async()=>{
 assert.equal(await nearby({title:'County Administration Building.jpg',lat:33.5}),null);
 assert.equal(await nearby({title:'DSC 0042.jpg',categories:'House sparrows'}),null);
 assert.equal(await nearby({title:'Museum interior.jpg'}),null);
});
