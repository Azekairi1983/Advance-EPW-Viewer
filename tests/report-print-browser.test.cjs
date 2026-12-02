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
     const photo=kind==='Executive Brief'?null:{data:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900"><rect width="1600" height="900" fill="#4c85a8"/></svg>'),title:'Test fixture',scope:'national',source:'https://example.invalid/photo',artist:'Test',license:'Test'};
     window.KQReportCover.makeCover(document,sample,null,photo);prepareReportPrint(document,sample);
    },{sample,kind});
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
   }finally{await page.close();}
  }
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true});}
});
