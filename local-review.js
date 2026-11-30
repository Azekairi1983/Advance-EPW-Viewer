/* Local multi-model review; deterministic engineering output remains authoritative. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KlimaReview=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const profiles=Object.freeze({
 lightweight:[['Qwen3.5-0.8B-q4f16_1-MLC']],
 standard:[['Qwen3.5-4B-q4f16_1-MLC','Qwen3.5-2B-q4f16_1-MLC'],['gemma-4-E2B-it-q4f16_1-MLC','Phi-4-mini-instruct-q4f16_1-MLC']],
 advanced:[['Qwen3.5-9B-q4f16_1-MLC','Qwen3.5-4B-q4f16_1-MLC'],['Phi-4-mini-instruct-q4f16_1-MLC','gemma-4-E2B-it-q4f16_1-MLC']]
});
const categories=Object.freeze({capacity:'Capacity and operating envelope',moisture:'Humidity / condensation constraints',water:'Water availability and treatment',controls:'Controls and commissioning',energy:'Whole-system energy and economics',reliability:'Resilience and service reliability'});
const key='kq-local-review-profile-v1';
function packet(study){
 const rows=(study.localAI?.recommendations||[]).slice(0,18).map(x=>({id:x.id,equipment:x.equipment,evidence:x.evidence,action:x.action,verify:x.verify,priority:x.priority,source:x.source}));
 // Model sees only qualified calculated engineering evidence; no user identity, raw EPW or file metadata.
 return rows.filter(x=>typeof x.id==='string'&&typeof x.evidence==='string'&&typeof x.verify==='string').map(x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,String(v??'').slice(0,k==='id'?40:k==='evidence'?320:230)])));
}
function validate(raw,rows){
 if(typeof raw!=='string'||raw.length>6000)return null;
 let x;try{x=JSON.parse(raw.trim());}catch(e){return null;}
 if(!x||Object.keys(x).length!==1||!Array.isArray(x.review)||x.review.length>3)return null;
 const ids=new Set(rows.map(x=>x.id)),used=new Set();
 for(const y of x.review){if(!y||Object.keys(y).length!==2||!ids.has(y.id)||!Object.prototype.hasOwnProperty.call(categories,y.risk)||used.has(y.id))return null;used.add(y.id);}
 return x.review;
}
function consensus(results,rows){
 const good=results.filter(x=>x&&Array.isArray(x.review)),agreed=[];
 if(good.length>=2){for(const x of good[0].review){if(good.slice(1).every(z=>z.review.some(v=>v.id===x.id&&v.risk===x.risk))){const row=rows.find(v=>v.id===x.id);if(row)agreed.push({id:x.id,equipment:row.equipment,risk:categories[x.risk],verify:row.verify,source:row.source});}}}
 return {models:good.map(x=>x.model),agreed,independent:good.length>=2,notice:good.length>=2?'Independent models identify overlapping verification priorities; agreement is not independent engineering validation.':good.length===1?'One model completed; no independent agreement claimed.':'No language-model review completed; engineering calculations remain authoritative.'};
}
let cache=new WeakMap(),active=null;
function mode(){try{return localStorage.getItem(key)||'off';}catch(e){return 'off';}}
function cancel(){if(active){active.stop();active=null;}}
function setMode(value){if(value!=='off'&&!profiles[value])throw Error('Unknown local review profile');localStorage.setItem(key,value);if(active){active.stop();active=null;}cache=new WeakMap();}
function run(study,result,onResult){
 const selected=mode();if(!profiles[selected]||typeof Worker==='undefined'||!navigator.gpu)return;
 const rows=packet(study);if(!rows.length)return;
 // Do not start on a metered/data-saver connection; never download without saved explicit device consent.
 if(navigator.connection?.saveData||['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType))return;
 const signature=JSON.stringify([selected,rows]);
 const old=cache.get(result);if(old?.signature===signature){if(old.value)onResult(old.value);else old.callbacks=[onResult];return;}
 if(active){active.stop();active=null;}
 const item={signature,callbacks:[onResult],value:null};cache.set(result,item);
 let worker,timer,done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();if(active?.stop===stop)active=null;item.value=v;for(const cb of item.callbacks)cb(v);item.callbacks=[];};
 const stop=()=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();cache.delete(result);};
 try{worker=new Worker('local-review-worker.js?v=1',{type:'module'});active={stop};timer=setTimeout(()=>finish(consensus([],rows)),300000);
 worker.onmessage=e=>{const a=e.data?.results;if(!Array.isArray(a)){finish(consensus([],rows));return;}const allowed=new Set(profiles[selected].flat()),seen=new Set(),valid=[];for(const x of a){if(!allowed.has(x.model)||seen.has(x.model))continue;const review=validate(x.raw,rows);if(review){seen.add(x.model);valid.push({model:x.model,review});}}finish(consensus(valid,rows));};
 worker.onerror=()=>finish(consensus([],rows));worker.postMessage({rows,stages:profiles[selected]});}catch(e){finish(consensus([],rows));}
}
return {profiles,categories,packet,validate,consensus,mode,setMode,run,cancel};
});