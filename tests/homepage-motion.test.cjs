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
 assert.match(html,/site-theme\.css\?v=night-export-20261205/);
});
