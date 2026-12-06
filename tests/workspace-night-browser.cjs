const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try{
  // Load real workspace markup and CSS in their real order, without auth or network.
  const html=read('classic/ace.html').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi,tag=>{
   const file=tag.match(/href=["']\.\.\/([^?"']+)/i)?.[1];
   return file&&['professional.css','atlas.css','workspace.css','site-theme.css'].includes(file)?'<style>'+read(file)+'</style>':'';
  });
  const targets=['.climate-zone-card','.climate-zone-title','.climate-zone-description','.kq-zone-item','.kq-zone-item small','.kq-zone-item strong','.kq-zone-evidence summary','.kq-export-workspace','.kq-export-panel','.kq-export-panel h4','.analysis-note','.recommendation-card','.facade-card','.kq-interpretation','.kq-tab-intelligence article','.risk-item','.good-traits','.performance-item','.analysis-section','.stat-card','#verified-summary'];
  for(const viewport of [{width:360,height:800},{width:390,height:844},{width:1100,height:800},{width:1440,height:900}]){
   const page=await browser.newPage({viewport});await page.route('**/*',route=>route.abort());await page.setContent(html,{waitUntil:'domcontentloaded'});await page.addScriptTag({content:read('classic/atlas-layout.js')});
   await page.evaluate(()=>{
    const root=document.querySelector('.professional-workspace');if(!root)throw Error('Missing actual workspace');
    const badges=document.querySelector('#climate-badges');badges.innerHTML='<div class="kq-zone-item"><small>ASHRAE Standard 169</small><strong>4C</strong><small>Published reference</small></div><details class="kq-zone-evidence"><summary>Classification references</summary></details>';
    const sample=document.createElement('div');sample.innerHTML='<div class="recommendation-card">Recommendation</div><div class="facade-card critical-priority">Facade</div><div class="kq-interpretation">Interpretation</div><div class="kq-tab-intelligence"><article>Engineering insight</article></div><div class="risk-item">Risk</div><div class="good-traits">Opportunity</div><div class="performance-item">Performance</div><div class="analysis-section">Analysis</div><div class="stat-card">Statistic</div>';root.append(sample);
   });
   const inspect=()=>page.evaluate(selectors=>selectors.map(selector=>{
    const node=document.querySelector(selector);if(!node)throw Error('Missing fixture: '+selector);
    const color=getComputedStyle(node).color;
    let bg='rgba(0, 0, 0, 0)';for(let e=node;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none'&&cs.backgroundImage.includes('gradient'))return {selector,color,bg:cs.backgroundImage,gradient:true};if(cs.backgroundColor!=='rgba(0, 0, 0, 0)'){bg=cs.backgroundColor;break;}}
    return {selector,color,bg};
   }),targets);
   await page.evaluate(()=>document.documentElement.dataset.kqTheme='day');const day=await inspect();
   await page.evaluate(()=>document.documentElement.dataset.kqTheme='night');const night=await inspect();
   const lum=v=>{const nums=v.match(/[\d.]+/g);if(!nums||nums.length<3)throw Error('Unsupported color '+v);return nums.slice(0,3).map(Number).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0);};
   for(const x of night){assert.equal(Boolean(x.gradient),false,x.selector+' retains a light gradient');const a=lum(x.color),b=lum(x.bg);assert.ok(b<.15,x.selector+' retains a light surface: '+x.bg);assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5,x.selector+' fails contrast: '+JSON.stringify(x));}
   await page.evaluate(()=>document.documentElement.dataset.kqTheme='day');assert.deepEqual(await inspect(),day,'Day mode must restore original appearance');
   console.log('Computed contrast passed for '+targets.length+' workspace targets at '+viewport.width+'px');
   // Verify the actual layout (not a screenshot mockup) with the workspace visible.
   await page.evaluate(()=>{
    const root=document.querySelector('#mainApp');root.style.display='block';root.style.visibility='visible';
    document.documentElement.classList.remove('kq-booting');
    for(const t of document.querySelectorAll('.tab-content'))t.classList.toggle('active',t.id==='weather-atlas');
    window.layoutNodes=['fileInput','parameterSelect','downloadPDFReport','atlas-map','atlas-query','atlas-load','atlas-mode','atlas-station-mode'].map(id=>document.getElementById(id));
   });
   const geometry=()=>page.evaluate(()=>{
    const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
    return {upload:rect('#uploadSection'),heading:rect('#weather-atlas .atlas-head'),brand:rect('.header-content>div:first-child'),appearance:rect('header .kq-theme-control'),header:rect('#mainApp>header'),canvas:rect('#atlas-map'),exports:rect('.kq-export-workspace'),map:rect('.atlas-map-frame'),search:rect('.atlas-sidebar'),layout:document.querySelector('#weather-atlas').classList.contains('kq-compact-atlas')?'grid':'block',atlas:getComputedStyle(document.querySelector('#weather-atlas')).display,grid:getComputedStyle(document.querySelector('.kq-export-grid')).gridTemplateColumns,viewport:innerWidth};
   });
   for(const theme of ['day','night']){
    await page.evaluate(theme=>document.documentElement.dataset.kqTheme=theme,theme);
    if(viewport.width>=1050)await page.waitForFunction(()=>document.querySelector('#weather-atlas').classList.contains('kq-compact-atlas'));const g=await geometry();
    assert.ok(g.exports.w>0&&g.map.w>0&&g.search.w>0,'Existing controls remain visible');
    assert.equal(await page.evaluate(()=>{const head=document.querySelector('#weather-atlas .atlas-head');return ['atlas-mode','atlas-station-mode'].every(id=>{const b=document.getElementById(id),r=b.getBoundingClientRect(),h=head.getBoundingClientRect();return head.contains(b)&&r.width>0&&r.left>=h.left-1&&r.right<=h.right+1&&r.bottom<=h.bottom+1;});}),true,'Map mode buttons remain visible within the map heading');
    if(viewport.width>=1050)assert.equal(await page.locator('.kq-atlas-right #atlas-mode,.kq-atlas-right #atlas-station-mode').count(),0,'Map controls must not appear in report/search column');
    if(viewport.width>=1050){
     assert.equal(g.layout,'grid');assert.equal(g.atlas,'grid');
     assert.ok(g.heading.y-g.upload.bottom>=0&&g.heading.y-g.upload.bottom<=16,'No gap between upload and Atlas heading: '+JSON.stringify(g));
     assert.ok(g.map.y-g.heading.bottom>=0&&g.map.y-g.heading.bottom<=16,'No gap between heading and map: '+JSON.stringify(g));
     assert.ok(g.brand.x-g.header.x<=24,'Brand anchors at upper left');
     assert.ok(g.appearance.x>g.brand.x,'Appearance belongs to account controls');
     assert.ok(g.canvas.h>=400,'Desktop globe has sufficient canvas height');
     assert.ok(g.upload.right<=g.exports.x+1&&Math.abs(g.upload.y-g.exports.y)<2,'Upload and exports must align at top in separate columns: '+JSON.stringify(g));
     assert.ok(Math.abs(g.map.x-g.upload.x)<2&&Math.abs(g.search.x-g.exports.x)<2,'Map left; search right');
     assert.ok(g.search.right<=g.viewport&&g.map.right<=g.exports.x+1,'No overlapping or clipped columns');
    }else{
     assert.equal(g.layout,'block');assert.equal(g.atlas,'block');
     assert.ok(g.map.bottom<=g.search.y+1,'Mobile keeps stacked Atlas map and search');
     const nav=await page.evaluate(()=>{const bar=document.querySelector('.tabs');return {height:bar.getBoundingClientRect().height,count:bar.querySelectorAll('.tab').length,scroll:bar.scrollWidth,client:bar.clientWidth,buttons:[...bar.querySelectorAll('.tab')].map(x=>({w:x.getBoundingClientRect().width,h:x.getBoundingClientRect().height}))};});
     assert.equal(nav.count,11);assert.ok(nav.height<=70&&nav.scroll>nav.client,'Compact single-row mobile tab strip: '+JSON.stringify(nav));
     assert.ok(nav.buttons.every(x=>x.h>=44&&x.w<nav.client),'All tabs are reachable and touch sized');
    }
   }
   await page.evaluate(()=>{for(const t of document.querySelectorAll('.tab-content'))t.classList.toggle('active',t.id==='climate');});
   await page.waitForFunction(()=>!document.querySelector('#weather-atlas').classList.contains('kq-compact-atlas'));const restored=await geometry();
   assert.equal(await page.locator('#weather-drop').isVisible(),false,'Upload must be Atlas only');
   assert.equal(restored.layout,'block');assert.equal(restored.atlas,'none');
   assert.equal(restored.exports.w,0,'PDF controls must be hidden outside the Atlas');
   assert.equal(await page.locator('#kq-csv-workspace').isVisible(),false,'CSV hidden outside Time Series');
   for(const id of ['histogram','psychro','hdd-cdd','advanced','water','daylighting','heatmaps','windrose','timeseries','weather-atlas']){
    await page.evaluate(id=>{for(const t of document.querySelectorAll('.tab-content'))t.classList.toggle('active',t.id===id);},id);
    await page.waitForFunction(id=>document.querySelector('#kq-pdf-workspace').hidden===(id!=='weather-atlas'),id);
    assert.equal(await page.locator('#kq-pdf-workspace').isVisible(),id==='weather-atlas',id+' PDF scope');
    assert.equal(await page.locator('#kq-csv-workspace').isVisible(),id==='timeseries',id+' CSV scope');
    assert.equal(await page.locator('#uploadSection').isVisible(),id==='weather-atlas',id+' upload scope');
    assert.equal(await page.locator('#weather-drop').isVisible(),id==='weather-atlas',id+' dropzone scope');
    if(id==='timeseries')assert.ok(await page.evaluate(()=>document.querySelector('#kq-csv-workspace').getBoundingClientRect().bottom<=document.querySelector('#weatherChart').getBoundingClientRect().top),'CSV controls must precede chart');
   }
   assert.equal(await page.evaluate(()=>window.layoutNodes.every(node=>node&&node===document.getElementById(node.id))),true,'Existing controls retain their DOM identity');
   const client=read('classic/original-workspace-client.js');const extract=name=>{const start=client.indexOf('function '+name+'(');if(start<0)throw Error('Missing '+name);return client.slice(start,client.indexOf('\n',start));};
   await page.addScriptTag({content:extract('safeHTML')+'\n'+extract('replaceWorkspacePanel')});
   await page.evaluate(()=>{const t=document.getElementById('timeseries');window.savedExport=t.querySelector('#kq-csv-workspace');window.savedPicker=t.querySelector('#parameterSelect');window.savedButton=t.querySelector('#downloadSelectedCSV');window.savedButton.disabled=false;window.testClicks=0;window.savedButton.onclick=()=>window.testClicks++;for(let i=0;i<3;i++)replaceWorkspacePanel(t,'<div class="chart-wrapper"><canvas id="weatherChart"></canvas></div>');window.savedButton.click();});
   assert.equal(await page.evaluate(()=>{const t=document.getElementById('timeseries');return t.firstElementChild===window.savedExport&&t.querySelector('#parameterSelect')===window.savedPicker&&t.querySelector('#downloadSelectedCSV')===window.savedButton&&window.testClicks===1&&t.querySelectorAll('#kq-csv-workspace').length===1;}),true,'CSV controls survive repeated server-rendered tab refreshes with their handlers');
   console.log('Atlas layout and analysis-tab restoration passed at '+viewport.width+'px in both themes');
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
