const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const {effectiveMode}=require('../homepage-motion.js');
test('dynamic default, explicit calm, device preference always wins',()=>{
 assert.equal(effectiveMode(null,false),'dynamic');
 assert.equal(effectiveMode('dynamic',false),'dynamic');
 assert.equal(effectiveMode('calm',false),'calm');
 assert.equal(effectiveMode('dynamic',true),'reduced');
 assert.equal(effectiveMode('reduced',false),'reduced');
});
test('dynamic default loads video; explicit calm and OS reduction stop it',()=>{
 const listeners={};const docListeners={};const events={};const attrs={};let plays=0,pauses=0,loads=0;
 const video={dataset:{src:'decorative.mp4'},classList:{add(){},remove(){}},hasAttribute:k=>k in attrs,removeAttribute:k=>delete attrs[k],get src(){return attrs.src||''},set src(v){attrs.src=v},load(){loads++},play(){plays++;return Promise.resolve()},pause(){pauses++},addEventListener(k,f){events[k]=f}};
 const control={value:'calm',addEventListener(k,f){events['control-'+k]=f}};
 const note={};let saved=null;const query={matches:false,addEventListener(k,f){events['os-'+k]=f}};
 const document={documentElement:{dataset:{}},hidden:false,getElementById:id=>({'hero-background-video':video,'hero-motion-mode':control,'hero-motion-note':note})[id],addEventListener(k,f){docListeners[k]=f}};
 const window={matchMedia:()=>query,localStorage:{getItem:()=>saved,setItem(k,v){saved=v}},addEventListener(k,f){(listeners[k]??=[]).push(f)},dispatchEvent(e){for(const f of listeners[e.type]||[])f(e)}};
 const context=vm.createContext({window,document,navigator:{},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}}});
 vm.runInContext(read('homepage-motion.js'),context);
 vm.runInContext(read('homepage-video.js'),context);
 assert.equal(plays,1);assert.equal(window.KQHomeMotion.mode,'dynamic');
 control.value='calm';events['control-change']();assert.equal(saved,'calm');assert.equal(attrs.src,undefined);
 control.value='dynamic';events['control-change']();
 assert.equal(saved,'dynamic');assert.equal(plays,2);assert.equal(video.playbackRate,.75);assert.equal(attrs.src,'decorative.mp4');
 query.matches=true;events['os-change']();
 assert.equal(window.KQHomeMotion.mode,'reduced');assert.equal(control.disabled,true);assert.equal(attrs.src,undefined);assert.ok(pauses>0);
 query.matches=false;events['os-change']();assert.equal(window.KQHomeMotion.mode,'dynamic');
 control.value='calm';events['control-change']();assert.equal(attrs.src,undefined);
});
test('globe animation loop and homepage styles are gated',()=>{
 const globe=read('homepage-globe.js'),html=read('index.html'),css=read('professional.css');
 new Function(globe);
 assert.match(globe,/manualPause=!dynamic\(\)/);
 assert.match(globe,/!closed&&dynamic\(\)&&!manualPause&&!flat/);
 assert.match(globe,/kq-motion-change/);
 assert.match(html,/data-kq-motion="dynamic"/);
 assert.ok(html.indexOf('homepage-motion.js')<html.indexOf('homepage-globe.js'));
 assert.match(html,/id="hero-motion-mode"/);
 assert.match(css,/data-kq-motion="reduced"/);
});

test('workspace export cards and guidance use high-contrast night-only surfaces',()=>{
 const css=read('site-theme.css'),html=read('classic/ace.html');
 const rules=css.slice(css.indexOf('/* Export controls and upload guidance'));
 const selector='html[data-kq-theme=night] .professional-workspace ';
 for(const target of [':is(.kq-export-workspace,.analysis-note)','.kq-export-panel','.kq-csv-actions button','.kq-export-panel select','.kq-export-panel #downloadPDFReport']){
  const start=rules.indexOf(selector+target+'{');assert.ok(start>=0,target);
  const rule=rules.slice(start,rules.indexOf('}',start));assert.match(rule,/background:/);assert.match(rule,/color:/);
 }
 for(const line of rules.split('\n').filter(x=>x.includes('{')))assert.ok(line.startsWith(selector));
 const luminance=hex=>hex.match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
 for(const [fg,bg] of [['e3edf2','192630'],['e3edf2','13202a'],['b4c5cf','13202a'],['78d4c8','192630'],['e3edf2','244453'],['ffffff','176b64']]){
  assert.ok(css.includes('#'+fg)&&css.includes('#'+bg));assert.ok((luminance(fg)+.05)/(luminance(bg)+.05)>=4.5);
 }
 assert.match(html,/site-theme\.css\?v=workspace-night-compact-20261205/);
});

test('night palette covers legacy and dynamic climate workspace surfaces',()=>{
 const css=read('site-theme.css'),section=css.slice(css.indexOf('/* Workspace-wide night palette'),css.indexOf('/* Export controls and upload guidance'));
 for(const selector of ['.climate-zone-card','.kq-zone-item','.kq-zone-evidence','#verified-summary','#verified-detail','.recommendation-card','.facade-card','.polar-chart-container','.sunpath-container','.analysis-section','.reg-model','.kq-tab-intelligence','.kq-interpretation','.kq-method-grid article','#hourly-schedule','.risk-item','.good-traits','.performance-item','.stat-card']){
  assert.ok(section.includes(selector),selector);
 }
 assert.match(section,/background:var\(--kq-night-panel\)!important;color:var\(--kq-night-ink\)!important/);
 assert.match(section,/html\[data-kq-theme=night\] \.professional-workspace/);
});
test('chart night palette preserves source data and day settings',()=>{
 const document={documentElement:{dataset:{},style:{}},readyState:'loading',addEventListener(){},querySelectorAll(){return []}};
 const window={matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener(){}};
 vm.runInNewContext(read('site-theme.js'),{window,document,localStorage:{getItem(){return null}}});
 const theme=window.KQTheme;
 const chart={library:'chartjs',config:{data:{datasets:[{data:[1,2,3],backgroundColor:'#ff6600'}]},options:{scales:{x:{ticks:{maxTicksLimit:6},grid:{display:true}}},plugins:{legend:{display:true}}}}};
 const before=JSON.stringify(chart),night=theme.chartAppearance(chart,true);
 assert.equal(JSON.stringify(chart),before);assert.equal(JSON.stringify(night.config.data),JSON.stringify(chart.config.data));assert.equal(night.config.options.scales.x.ticks.color,'#e3edf2');assert.equal(night.config.options.scales.x.ticks.maxTicksLimit,6);assert.equal(theme.chartAppearance(chart,false),chart);
 const plot={library:'plotly',data:[{x:[1,2],y:[3,4],marker:{color:'red'}}],layout:{paper_bgcolor:'white',polar:{radialaxis:{tickfont:{size:12}},angularaxis:{}},scene:{xaxis:{},yaxis:{},zaxis:{}}}};
 const themed=theme.chartAppearance(plot,true);assert.equal(themed.layout.paper_bgcolor,'#192630');assert.equal(themed.layout.polar.radialaxis.tickfont.color,'#e3edf2');assert.equal(themed.layout.scene.xaxis.backgroundcolor,'#192630');assert.equal(JSON.stringify(themed.data),JSON.stringify(plot.data));assert.equal(plot.layout.paper_bgcolor,'white');
});

test('remote ZIP range timeout falls back directly to the verified complete archive',async()=>{
 const zip=require('../classic/remote-weather-zip.js');
 const data=Buffer.from('LOCATION,Test\n'+'A'.repeat(100000)),name=Buffer.from('test.epw'),local=Buffer.alloc(30),dir=Buffer.alloc(46),end=Buffer.alloc(22);
 local.writeUInt32LE(0x04034b50);local.writeUInt16LE(name.length,26);
 dir.writeUInt32LE(0x02014b50);dir.writeUInt32LE(zip.crc32(data),16);dir.writeUInt32LE(data.length,20);dir.writeUInt32LE(data.length,24);dir.writeUInt16LE(name.length,28);
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(1,8);end.writeUInt16LE(1,10);end.writeUInt32LE(dir.length+name.length,12);end.writeUInt32LE(local.length+name.length+data.length,16);
 const archive=Buffer.concat([local,name,data,dir,name,end]),calls=[];
 const result=await zip.read(async range=>{calls.push(range);if(range)throw new DOMException('Request timed out','TimeoutError');return new Response(archive);},{retryDelay:0,validate:r=>assert.equal(r.content,data.toString())});
 assert.deepEqual(calls,['bytes=-65557',null]);assert.equal(result.filename,'test.epw');assert.equal(result.mode,'full-memory');
});
test('Atlas worker reports unexpected aborts but ignores explicitly canceled requests',async()=>{
 const messages=[],station={id:'test',variants:[{path:'/test.zip'}]},self={};
 let read=async()=>{throw new DOMException('Network interrupted','AbortError');};
 const context={self,importScripts(){},postMessage:m=>messages.push(m),AbortController,AbortSignal,DOMException,URL,Response,ReadableStream,setTimeout,clearTimeout,fetch:async()=>new Response('{}'),KQAtlasCore:{fromSnapshot:()=>[station],features:()=>[],regionCounts:()=>({}),validateSelectedArchive(){}},KQRemoteZip:{read:(...args)=>read(...args)}};
 context.fetch=async()=>new Response(JSON.stringify({catalogues:[]}));
 vm.runInNewContext(readSource(),context);
 function readSource(){return fs.readFileSync(path.join(__dirname,'../classic/atlas-worker.js'),'utf8');}
 await self.onmessage({data:{type:'snapshot'}});
 const request={type:'archive',id:'test',path:'/test.zip',request:1,relay:'https://relay.example',token:'test'};
 await self.onmessage({data:request});
 assert.equal(messages.at(-1).type,'error');assert.equal(messages.at(-1).request,1);
 read=async(get,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new DOMException('Cancelled','AbortError')),{once:true}));
 const pending=self.onmessage({data:{...request,request:2}});await self.onmessage({data:{type:'cancel'}});await pending;
 assert.equal(messages.filter(m=>m.request===2).length,0);
});

 test('Atlas overview uses available canvas and preserves fallback when hidden',()=>{const src=fs.readFileSync(path.join(__dirname,'../classic/atlas-ui.js'),'utf8');const block=src.slice(src.indexOf('function atlasOverviewZoom('),src.indexOf('function status(s)'));const fit=new Function(block+';return atlasOverviewZoom')();assert.equal(fit(0,0),1.2);for(const [w,h] of [[500,400],[800,600],[320,300]]){const z=fit(w,h,20),r=512*2**z/(2*Math.PI*Math.cos(20*Math.PI/180)),limb=2*r/Math.sqrt(1+2*r/(1.5*h));assert.ok(Math.abs(limb/Math.min(w,h)-.93)<.01);}});
