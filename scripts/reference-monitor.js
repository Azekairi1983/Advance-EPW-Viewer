'use strict';
const fs=require('node:fs'),crypto=require('node:crypto');
const sources=[
 {id:'ashrae-addenda',url:'https://www.ashrae.org/technical-resources/standards-and-guidelines/standards-addenda'},
 {id:'ashrae-errata',url:'https://www.ashrae.org/technical-resources/standards-and-guidelines/standards-errata'},
 {id:'energyplus',url:'https://energyplus.readthedocs.io/en/stable/'},
 {id:'noaa-tmy',url:'https://www.ncei.noaa.gov/products/typical-meteorological-year'},
 {id:'doe-prototypes',url:'https://www.energycodes.gov/prototype-building-models'}
];
function fingerprint(html){
 // Source pages are untrusted data; never execute or send to a model.
 const clean=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
 if(clean.length<250||/access denied|verify you are human|captcha/i.test(clean.slice(0,500)))throw Error('Incomplete or blocked page');
 return crypto.createHash('sha256').update(clean).digest('hex');
}
async function fetchBounded(url){
 const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(30000),headers:{'User-Agent':'KlimaKoIQ engineering reference review (weekly metadata check)'}});
 if(!res.ok||!res.headers.get('content-type')?.includes('text/html'))throw Error('Source unavailable or unexpected content type');
 const reader=res.body.getReader(),parts=[];let n=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>4*1024*1024)throw Error('Source too large');parts.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(parts).toString('utf8');
}
async function review(previous={},get=fetchBounded){
 const next={...previous},rows=[];
 for(const s of sources){try{const hash=fingerprint(await get(s.url)),old=previous[s.id];next[s.id]=hash;rows.push({id:s.id,url:s.url,status:!old?'Initial snapshot':old===hash?'Unchanged':'Changed — review required'});}catch{rows.push({id:s.id,url:s.url,status:'Unavailable — previous snapshot retained'});}}
 return {next,rows};
}
async function main(){const file=process.argv[2]||'/tmp/klima-source-monitor.json';let previous={};try{previous=JSON.parse(fs.readFileSync(file,'utf8'));}catch{}const {next,rows}=await review(previous);fs.writeFileSync(file,JSON.stringify(next,null,2));const md=['## Engineering reference review queue','Changes are page-change indicators, not confirmed normative revisions. Review the actual source and adopted edition before modifying code.','',...rows.map(r=>'- ['+r.id+']('+r.url+'): '+r.status)].join('\n');console.log(md);if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,md+'\n');if(rows.every(x=>x.status.startsWith('Unavailable')))process.exitCode=1;}
if(require.main===module)main().catch(e=>{console.error('Reference check failed');process.exitCode=1;});
module.exports={sources,fingerprint,review};
