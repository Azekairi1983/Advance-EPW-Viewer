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

// Real selection order for the Davao station label, with every provider stubbed.
async function order(location,code){
 const calls=[],patched=source.replace("'Davao station skyline',davaoPhoto","'Davao station skyline',()=>mock('bundled')")
  .replace('const local=await localPhoto(station,code,locality)',"const local=await mock('nearby')")
  .replaceAll('()=>pixabayPhoto(code,snapshot,','()=>mock(').replaceAll('()=>unsplashPhoto(code,snapshot,','()=>mock(')
  .replaceAll('()=>cityCommonsPhoto(code,','()=>mock(').replaceAll('()=>openversePhoto(code,','()=>mock(')
  .replace('()=>loadReviewed(review)',"()=>mock('reviewed:'+review.file)");
 const module={exports:{}};
 new Function('module','mock',patched.replace('async function selectPhoto(','module.exports.selectPhoto=selectPhoto;async function selectPhoto('))(module,async v=>{calls.push(v?.city===undefined?v:v.city+'|'+v.region);return null;});
 await module.exports.selectPhoto({lat:7.126,lon:125.646},code,location,()=>true,{});
 return calls;
}
test('Davao airport label tries the reviewed photo first and then the city name',async()=>{
 const calls=await order('Davao-Bangoy.Intl.AP, DAV, PHL','ph');
 assert.equal(calls[0],'bundled');assert.match(calls[1],/^reviewed:Davao /);
 assert.equal(calls.filter(c=>c==='Davao-Bangoy|DAV').length,4);
 assert.equal(calls.filter(c=>c==='Davao|').length,4);
});
test('hyphenated names that are not airports are not shortened',async()=>{
 assert.ok(!(await order('Winston-Salem, NC, USA','us')).some(c=>String(c).startsWith('Winston|')));
});

test('Davao station matches the EPW alone and excludes other stations',()=>{
 const {davaoStation}=require('../classic/report-cover-presentation.js');
 const file='PHL_DAV_Davao-Bangoy.Intl.AP.987530_TMYx.2011-2025.epw';
 assert.ok(davaoStation('ph','Weather station',file));
 assert.ok(davaoStation('ph','Davao-Bangoy.Intl.AP, DAV, PHL'));
 assert.ok(!davaoStation('ph','Tagum, Davao del Norte, PHL'));
 assert.ok(!davaoStation('us','Davao-Bangoy',file));
 const jpg=fs.readFileSync(path.join(__dirname,'../classic/davao-987530.jpg'));
 assert.equal(require('node:crypto').createHash('sha256').update(jpg).digest('hex'),'d6d8b4b74dd5973783906b3656cf62b606b52e4cdb87866d5802d47b28e2e3da');
});

test('country APIs after local misses respect cooldown, print decode and attribution',async()=>{
 const {JSDOM}=require('jsdom');
 for(const winner of ['Pixabay','Unsplash','Openverse',null]){
  const calls=[],mod={exports:{}};
  const fetch=async url=>{
   const u=new URL(url),q=u.searchParams;
   if(u.hostname==='api.openverse.org'){
    if(!q.get('q').includes('Nemuro')&&!q.get('q').includes('Hokkaido'))calls.push('Openverse');
    return Response.json({results:[]});
   }
   if(u.pathname!=='/v1/report-photo')return Response.json({});
   const provider=q.has('provider')?'Unsplash':'Pixabay';
   const national=!q.has('city')&&!q.has('region');
   if(national)calls.push(provider);
   if(provider==='Pixabay'&&winner!=='Pixabay')return Response.json({reason:'rate_limit'},{status:429});
   if(!national||provider!==winner)return Response.json({reason:'no_matching_metadata'},{status:404});
   return Response.json({scope:'national',provider,title:'Tokyo skyline',artist:'Test',license:provider+' License',licenseUrl:'https://unsplash.com/license',
    source:provider==='Pixabay'?'https://pixabay.com/photos/test':'https://unsplash.com/photos/test',
    artistUrl:'https://unsplash.com/@test',url:'https://images.unsplash.com/photo-fixture?ixid=abc',data:'data:image/jpeg;base64,AA=='});
  };
  const patched=source.replace('async function nationalPhoto(code){','async function nationalPhoto(code){calls.push("Wikimedia");return null;')
   .replace('async function openversePhoto(code,locality=null){','async function openversePhoto(code,locality=null){if(!locality&&winner==="Openverse"){calls.push("Openverse");return {scope:"national",data:"data:image/jpeg;base64,AA==",artist:"Test",title:"Tokyo skyline",license:"CC0",source:"https://commons.wikimedia.org/wiki/File:Test.jpg"};}');
  const w=new JSDOM('<header><h1>Full Report</h1></header>').window;
  Object.defineProperties(w.HTMLImageElement.prototype,{complete:{get:()=>true},naturalWidth:{get:()=>1800},naturalHeight:{get:()=>1800},decode:{value:async()=>{}}});
  new Function('module','window','fetch','Image','calls','winner',patched)(mod,{firebaseAuth:{currentUser:{getIdToken:async()=>'token'}}},fetch,w.Image,calls,winner);
  const snapshot={location:'Nemuro, HK, JPN'};
  const result=await mod.exports.prepare({isConnected:true,contentDocument:w.document},snapshot,{photo:true});
  assert.deepEqual(calls,winner==='Pixabay'?['Wikimedia','Pixabay']:winner==='Unsplash'?['Wikimedia','Unsplash']:['Wikimedia','Unsplash','Openverse']);
  assert.equal(result.photo,!!winner);
  if(winner){
   assert.equal(result.scope,'national');
   assert.match(w.document.querySelector('.kq-cover-hero-note').textContent,/Japan · National building reference/);
   assert.match(w.document.querySelector('.kq-cover-credit').textContent,/Test/);
  }else assert.equal(w.document.querySelector('.kq-cover-photo-main'),null);
  w.close();
 }
});
