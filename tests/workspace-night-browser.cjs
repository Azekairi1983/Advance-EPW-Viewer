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
  for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
   const page=await browser.newPage({viewport});await page.route('**/*',route=>route.abort());await page.setContent(html,{waitUntil:'domcontentloaded'});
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
   await page.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
