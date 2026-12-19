// Real Chromium PDF regression: a late wide table must not shrink page one.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require('playwright-core');
const dir=path.resolve(__dirname,'../classic');
const client=fs.readFileSync(path.join(dir,'original-workspace-client.js'),'utf8');
const start=client.indexOf('function prepareReportPrint(');
const end=client.indexOf('async function boundedReportMaps',start);
const formatter=client.slice(start,end);
const sample={location:'Vancouver Harbour, BC, CAN',reportSource:'CAN_Vancouver.epw'};
test('Chromium prints the same full-size Letter cover for every edition, including oversized evidence',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'kq-pdf-'));
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  for(const kind of ['Executive Brief','Engineering Report','Full Report']){
   const page=await browser.newPage({viewport:{width:800,height:1050}});
   try{
    const header='<header><h1>'+kind+'</h1><p class="meta">8,760 hourly records · Imperial</p></header>';
    const cells=Array.from({length:12},(_,i)=>'<td class="numeric-value">'+(kind==='Full Report'?'UnbrokenClimateValue'.repeat(5):String(i))+'</td>').join('');
    const body=header+'<section><h2>Engineering evidence</h2><table><tr>'+cells+'</tr></table><p>END OF EVIDENCE</p></section>';
    await page.setContent('<!doctype html><html><head><style>@page{size:letter;margin:17mm 16mm 18mm}*{box-sizing:border-box}body{max-width:800px;margin:25px auto;padding:0 16px;font:10pt Arial}table{width:100%;table-layout:auto}td.numeric-value{white-space:nowrap}</style></head><body>'+(kind==='Full Report'?body:'<main class="consulting-brief">'+body+'</main>')+'</body></html>');
    await page.addScriptTag({path:path.join(dir,'report-cover-presentation.js')});
    await page.addScriptTag({content:formatter});
    await page.evaluate(({sample,kind})=>{
     // A synthetic graphic is only a test fixture, never a production photograph.
     const photo=kind==='Executive Brief'?null:{data:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#ef137e"/></svg>'),title:'Test fixture',scope:'national',source:'https://example.invalid/photo',artist:'Test',license:'Test'};
     window.KQReportCover.makeCover(document,sample,null,photo);prepareReportPrint(document,sample);
    },{sample,kind});
    await page.evaluate(async()=>{const img=document.querySelector('.kq-cover-photo-main');if(img)await img.decode();});
    await page.emulateMedia({media:'print'});
    const geometry=await page.evaluate(()=>{const c=document.querySelector('.kq-report-cover'),s=getComputedStyle(c);return {width:c.offsetWidth,height:c.offsetHeight,page:s.page,bodyScroll:document.body.scrollWidth};});
    console.log(kind,geometry);
    const file=path.join(temp,kind.replaceAll(' ','-')+'.pdf'),base=file+'.first';
    await page.pdf({path:file,preferCSSPageSize:true,printBackground:true,scale:1,displayHeaderFooter:true,headerTemplate:'<span></span>',footerTemplate:'<span></span>'});
    const info=execFileSync('pdfinfo',[file],{encoding:'utf8'});
    assert.match(info,/Page size:\s+612 x 792 pts/);assert.match(info,/Pages:\s+3\b/);assert.match(execFileSync('pdftotext',['-f','1','-l','1',file,'-'],{encoding:'utf8'}),/Climate & Engineering/);
    assert.match(execFileSync('pdftotext',[file,'-'],{encoding:'utf8'}),/END OF EVIDENCE/);
    execFileSync('pdftoppm',['-f','1','-l','1','-r','36','-singlefile',file,base]);
    const ppm=fs.readFileSync(base+'.ppm'),m=/^P6\s+(\d+)\s+(\d+)\s+255\n/.exec(ppm.subarray(0,100).toString('ascii'));assert.ok(m);
    const w=Number(m[1]),h=Number(m[2]),offset=m[0].length;assert.equal(w,306);assert.equal(h,396);
    // Navy lower-left region must extend almost to the foot of the actual PDF.
    // The previous global shrink left this entire region white.
    let colored=0,total=0;
    for(let y=Math.floor(h*.91);y<Math.floor(h*.98);y++)for(let x=Math.floor(w*.035);x<Math.floor(w*.30);x++){const i=offset+3*(y*w+x);if(ppm[i]<90&&ppm[i+1]<130&&ppm[i+2]<170)colored++;total++;}
    console.log(kind,'bottom coverage',colored/total,'pages',info.match(/Pages:\s+\d+/)?.[0]);
    assert.ok(colored/total>.8,kind+' cover did not extend to the bottom of Letter paper: '+(colored/total).toFixed(3)+' '+JSON.stringify(geometry));
    // Assert that the actual rasterized PDF contains the photograph fixture pixels,
    // not merely a photo element or the decorative navy/teal cover artwork.
    if(kind!=='Executive Brief'){let photoPixels=0;for(let y=Math.floor(h*.32);y<Math.floor(h*.52);y++)for(let x=Math.floor(w*.15);x<Math.floor(w*.85);x++){const i=offset+3*(y*w+x);if(ppm[i]>210&&ppm[i+1]<65&&ppm[i+2]>90&&ppm[i+2]<165)photoPixels++;}assert.ok(photoPixels>1500,kind+' image missing from rasterized PDF: '+photoPixels);}
   }finally{await page.close();}
  }
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
});

test('component schedule gives the rationale a majority of printable width and wraps long labels',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:800,height:1050}});
  await page.setContent('<html><head><style>table{width:100%;border-collapse:collapse;font-size:9pt}th,td{text-align:left;padding:6px}</style></head><body><header><h1>Engineering Report</h1></header><section class="kq-component-performance"><table><thead><tr><th>Component / application</th><th>Performance range to evaluate</th><th>Climate rationale and qualification</th></tr></thead><tbody><tr><td>Above-grade wall · steel-framed U<p class="meta">Nonresidential; conditional zone 3; check assembly and exceptions.</p></td><td>0.0284–0.077 Btu/h·ft²·°F</td><td>Target 0.0284 Btu/h·ft²·°F. '+('Wall conduction and thermal bridges govern the heat flux. '.repeat(12))+'</td></tr></tbody></table></section><table id="other"><tr><td>Reference</td><td>Value</td><td>Notes</td></tr></table></body></html>');
  await page.addScriptTag({content:formatter});await page.evaluate(sample=>prepareReportPrint(document,sample),sample);
  await page.emulateMedia({media:'print'});
  const m=await page.evaluate(()=>{const t=document.querySelector('.kq-component-performance table'),c=[...t.tBodies[0].rows[0].cells],w=t.getBoundingClientRect().width;return {shares:c.map(x=>x.getBoundingClientRect().width/w),wrap:c.map(x=>getComputedStyle(x).whiteSpace),fonts:c.map(x=>parseFloat(getComputedStyle(x).fontSize)),meta:parseFloat(getComputedStyle(c[0].querySelector('.meta')).fontSize),other:[...document.querySelector('#other tr').cells].map(x=>x.getBoundingClientRect().width/document.querySelector('#other').getBoundingClientRect().width),overflow:c.some(x=>x.scrollWidth>x.clientWidth+2)};});
  assert.ok(m.shares[2]>.54&&m.shares[2]<.58,JSON.stringify(m));assert.ok(m.shares[0]<.25&&m.shares[1]<.23);
  assert.ok(m.wrap.every(x=>x==='normal'));assert.ok(m.fonts[2]<m.fonts[0]&&m.fonts[2]>=10.5);assert.ok(m.meta<m.fonts[0]);assert.ok(!m.overflow);assert.ok(m.other.every(x=>Math.abs(x-1/3)<.03));
 }finally{await browser.close();}
});


test('real sandboxed report frame permits only Unsplash CDN and decodes the photograph',async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:800,height:1050}});
  await page.route('https://images.unsplash.com/photo-fixture**',route=>route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#ef137e"/></svg>'}));
  await page.setContent('<html><body></body></html>');await page.addScriptTag({path:path.join(dir,'report-cover-presentation.js')});await page.addScriptTag({content:formatter});
  const result=await page.evaluate(async sample=>{
   const markup=`<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"></head><body><header><h1>Engineering Report</h1></header></body></html>`;
   const create=async html=>{const frame=document.createElement('iframe');frame.sandbox='allow-same-origin allow-modals';const done=new Promise(resolve=>frame.onload=resolve);frame.srcdoc=html;document.body.append(frame);await done;return frame;};
   const blocked=await create(reportPhotoPolicy(markup,false)),allowed=await create(reportPhotoPolicy(markup,true));
   const photo={data:'https://images.unsplash.com/photo-fixture?ixid=test',provider:'Unsplash',scope:'city',title:'Photo fixture',artist:'Test',source:'https://unsplash.com/photos/test',license:'Unsplash License'};
   const denied=await KQReportCover.loadPrintPhoto(blocked.contentDocument,photo,1000);
   const loaded=await KQReportCover.loadPrintPhoto(allowed.contentDocument,photo,3000);
   KQReportCover.makeCover(allowed.contentDocument,sample,null,photo,loaded);
   const hero=allowed.contentDocument.querySelector('.kq-cover-photo-main');
   const csp=allowed.contentDocument.querySelector('meta[http-equiv]').content;
   return {blocked:denied===null,loaded:hero===loaded&&hero.complete&&hero.naturalWidth===1600,csp};
  },sample);
  assert.equal(result.blocked,true);assert.equal(result.loaded,true);assert.match(result.csp,/img-src data: https:\/\/images\.unsplash\.com;/);assert.match(result.csp,/default-src 'none'/);assert.doesNotMatch(result.csp,/img-src[^;]*\*/);
 }finally{await browser.close();}
});


test('actual licensed index files and worldwide offline vector survive Chromium print with every external provider blocked',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'kq-cover-real-'));
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const fixtures=[
  {location:'Luncheon Hill Forestry, TAS, AUS',reportSource:'AUS_TAS_Luncheon.Hill.Forestry.959560_TMYx.2011-2025.epw',dashboard:{station:{lat:-41.149,lon:145.152}},country:'au',photo:true,credit:'Gary Houston',name:'luncheon'},
  {location:'Nemuro, HK, JPN',reportSource:'JPN_HK_Nemuro.474200_TMYx.2011-2025.epw',dashboard:{station:{lat:43.3306,lon:145.5856}},country:'jp',photo:true,credit:'MaedaAkihiko',name:'nemuro'},
  {location:'Remote station, NOR',reportSource:'NOR_Unknown.123456_TMYx.epw',dashboard:{station:{lat:78.21,lon:15.64}},country:'no',photo:false,credit:'Natural Earth',name:'remote'}
 ];
 try{
  for(const fixture of fixtures){
   const page=await browser.newPage({viewport:{width:800,height:1050}});
   const requested=[];
   await page.route('**/*',async route=>{
    const u=new URL(route.request().url());requested.push(u.hostname+u.pathname);
    if(u.hostname!=='kq.test')return route.abort();
    if(u.pathname==='/classic/ace.html')return route.fulfill({contentType:'text/html',body:'<!doctype html><html><head></head><body><header><h1>Full Report</h1><p class="meta">8,760 hourly records</p></header><section><h2>Engineering evidence</h2><p>END OF EVIDENCE</p></section></body></html>'});
    const match=u.pathname.match(/^\/classic\/report-cover-assets\/(nemuro-hokkaido-cc0|smithton-tas-cc0)\.jpg$/);
    if(match)return route.fulfill({contentType:'image/jpeg',path:path.join(dir,'report-cover-assets',match[1]+'.jpg')});
    return route.abort();
   });
   await page.goto('https://kq.test/classic/ace.html');
   for(const script of ['report-map-presentation.js','report-cover-index.js','report-cover-presentation.js'])await page.addScriptTag({path:path.join(dir,script)});
   await page.addScriptTag({content:formatter});
   const result=await page.evaluate(async snap=>{
    const t=performance.now(),r=await KQReportCover.prepare({isConnected:true,contentDocument:document},snap,{photo:true,waitMs:1500});
    const img=document.querySelector('.kq-cover-photo-main'),svg=document.querySelector('.kq-cover-geographic-vector'),elapsed=performance.now()-t;
    prepareReportPrint(document,snap);
    return {...r,elapsed,width:img?.naturalWidth,vector:!!svg,credit:document.querySelector('.kq-cover-credit')?.textContent,scope:document.querySelector('.kq-cover-hero-note')?.textContent};
   },fixture);
   console.log(fixture.name,result);
   assert.equal(result.photo,fixture.photo);assert.equal(result.graphic,!fixture.photo);
   assert.equal(result.provenance,fixture.photo?'local_verified_index':'procedural_geographic_svg');assert.match(result.credit,new RegExp(fixture.credit));assert.ok(result.elapsed<2300,JSON.stringify(result));
   assert.ok(requested.every(v=>!v.includes('workers.dev')),'commercial API requested');
   if(fixture.photo){assert.ok(result.width>=1200);if(fixture.name==='luncheon')assert.match(result.scope,/34\.4 km from EPW station/);}
   else{assert.equal(result.vector,true);assert.match(result.scope,/not a photograph/);}
   const file=path.join(temp,fixture.name+'.pdf');await page.emulateMedia({media:'print'});await page.pdf({path:file,preferCSSPageSize:true,printBackground:true});
   assert.match(execFileSync('pdfinfo',[file],{encoding:'utf8'}),/Page size:\s+612 x 792 pts/);
   const text=execFileSync('pdftotext',[file,'-'],{encoding:'utf8'});assert.match(text,new RegExp('Cover provenance: '+result.provenance));assert.match(text,new RegExp(fixture.credit));
   if(fixture.photo){const imgs=execFileSync('pdfimages',['-f','1','-l','1','-list',file],{encoding:'utf8'});assert.match(imgs,/\n\s*1\s+\d+\s+image\s+\d+\s+\d+/);}
   else assert.match(text,/Geographic illustration/);
   await page.close();
  }
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
});

test('offline geographic cover prints pixel-identically regardless of external network availability',async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'kq-vector-parity-'));
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/google-chrome',args:['--no-sandbox']});
 const snapshot={location:'Remote station, NOR',reportSource:'NOR_Unknown.123456_TMYx.epw',dashboard:{station:{lat:78.21,lon:15.64}}};
 const outputs=[];
 try{
  for(const blocked of [false,true]){
   const page=await browser.newPage({viewport:{width:800,height:1050}}); const attempted=[];
   await page.route('**/*',route=>{attempted.push(route.request().url());return blocked?route.abort():route.fulfill({status:200,contentType:'text/plain',body:'network available'});});
   await page.setContent('<!doctype html><html><head></head><body><header><h1>Full Report</h1></header><section><h2>Evidence</h2></section></body></html>');
   await page.addScriptTag({path:path.join(dir,'report-cover-presentation.js')});
   await page.addScriptTag({content:formatter});
   const result=await page.evaluate(async snap=>{
    const r=await KQReportCover.prepare({isConnected:true,contentDocument:document},snap,{photo:false,waitMs:0});prepareReportPrint(document,snap);
    const svg=document.querySelector('.kq-cover-geographic-vector');
    return {provenance:r.provenance,svg:svg.outerHTML,viewBox:svg.getAttribute('viewBox')};
   },snapshot);
   assert.equal(result.provenance,'procedural_geographic_svg');assert.equal(result.viewBox,'0 0 1600 1022');assert.equal(attempted.length,0);
   const file=path.join(temp,String(blocked)+'.pdf'),raster=path.join(temp,String(blocked));
   await page.emulateMedia({media:'print'});await page.pdf({path:file,preferCSSPageSize:true,printBackground:true});
   execFileSync('pdftoppm',['-f','1','-l','1','-r','96','-png','-singlefile',file,raster]);
   outputs.push({svg:result.svg,raster:fs.readFileSync(raster+'.png')});
   await page.close();
  }
  assert.equal(outputs[0].svg,outputs[1].svg);assert.deepEqual(outputs[0].raster,outputs[1].raster);
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
});
