/* Local multi-model review; deterministic engineering output remains authoritative. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KlimaReview=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const profiles=Object.freeze({
 lightweight:[['Qwen3.5-0.8B-q4f16_1-MLC','Qwen3.5-0.8B-q4f32_1-MLC']],
 standard:[['Qwen3.5-4B-q4f16_1-MLC','Qwen3.5-4B-q4f32_1-MLC','Qwen3.5-2B-q4f16_1-MLC','Qwen3.5-2B-q4f32_1-MLC','Qwen3.5-0.8B-q4f16_1-MLC','Qwen3.5-0.8B-q4f32_1-MLC'],['gemma-4-E2B-it-q4f16_1-MLC','gemma-4-E2B-it-q4f32_1-MLC','Phi-4-mini-instruct-q4f16_1-MLC','Phi-4-mini-instruct-q4f32_1-MLC']],
 advanced:[['Qwen3.5-9B-q4f16_1-MLC','Qwen3.5-9B-q4f32_1-MLC','Qwen3.5-4B-q4f16_1-MLC','Qwen3.5-4B-q4f32_1-MLC','Qwen3.5-2B-q4f16_1-MLC','Qwen3.5-2B-q4f32_1-MLC','Qwen3.5-0.8B-q4f16_1-MLC','Qwen3.5-0.8B-q4f32_1-MLC'],['Phi-4-mini-instruct-q4f16_1-MLC','Phi-4-mini-instruct-q4f32_1-MLC','gemma-4-E2B-it-q4f16_1-MLC','gemma-4-E2B-it-q4f32_1-MLC']]
});
const categories=Object.freeze({capacity:'Capacity and operating envelope',moisture:'Humidity / condensation constraints',water:'Water availability and treatment',controls:'Controls and commissioning',energy:'Whole-system energy and economics',reliability:'Resilience and service reliability'});

// Original, compact method notes derived from reviewed engineering excerpts.
// Not a reproduction of standards, complete textbook content, or model training.
const knowledge=Object.freeze([
 {id:'weather',source:'Hensen & Lamberts (2011), ch. 3; Beausoleil-Morrison, ch. 8',ids:['*'],method:'Typical-year weather supports comparative screening, not certified design peaks, actual-year calibration or future risk. Require matched design data and building loads.'},
 {id:'plant',source:'ASHRAE Principles of HVAC (2013), §11.13; Cooling Tower Fundamentals (2009), I-E',ids:['cooling','tower','heat-rejection'],method:'Dry rejection follows dry bulb; evaporative rejection approaches entering wet bulb. Compare whole-plant power, water, recirculation, approach and manufacturer limits; dry climate does not establish water availability.'},
 {id:'reset',source:'NSW HVAC Optimisation Guide (2015), Opportunity 8; ASHRAE Guideline 36-2021, §5.18.4',ids:['heat-reset','cool-reset','cooling','heating','economizer'],method:'Reset temperatures with zone demand and equipment limits. Preserve latent removal and ventilation. Balance fan, pump and compressor energy rather than isolated component efficiency.'},
 {id:'moisture',source:'ASHRAE Design Guide for Natural Ventilation (2021), pp. 317–318; Guideline 36-2021, §3.1.4',ids:['latent','radiant','vent','marine','night-purge','cool-reset'],method:'Use pressure-aware humidity ratio and measured indoor dew point for moisture safeguards. Cold surfaces require condensation margin; natural ventilation is conditional on air quality, humidity and occupancy.'},
 {id:'freeze',source:'ASHRAE Guideline 36-2021, §5.16.12 / §5.18.11; Cooling Tower Fundamentals (2009), I-H',ids:['freeze','frost','heating','seasonal-heat','mixed','tower'],method:'Distinguish actual low-ambient exposure, equipment protection and backup capacity. Outdoor temperature alone cannot determine a freeze sequence or need for auxiliary heat; verify installed equipment and adopted criteria.'},
 {id:'air',source:'ASHRAE Principles of HVAC (2013), ch. 17; Natural Ventilation Design Guide (2021)',ids:['evap','indirect','economizer','vent','night-purge'],method:'Direct evaporative air cooling adds moisture; indirect cooling does not remove primary-air moisture. Economizer and night purge need coincident demand and acceptable outdoor air, not temperature alone.'}
,
 {"id":"code","source":"ANSI/ASHRAE/IES 90.1-2022, §§2, 5, 6, 11, 12; App. G/L","ids":["*"],"method":"Do not infer adopted code, baseline HVAC, minimum efficiency, energy recovery requirement or exemptions from an EPW. Scope, official zone, occupancy, equipment, airflow and exceptions are project inputs."},
 {"id":"recovery-code","source":"ANSI/ASHRAE/IES 90.1-2022, §6.5.6.1","ids":["latent","heating","heat-reset","seasonal-heat","cooling","mixed","frost"],"method":"Evaluate recovery against building use, supply airflow, outdoor-air fraction, hours, exhaust classification and design-mode requirements. Climate exposure alone cannot establish mandatory recovery."},
 {"id":"system-selection","source":"Grimm & Rosaler, HVAC Systems and Components Handbook, 2nd ed.; VA HVAC Design Manual, §2.2","ids":["cooling","heating","seasonal-heat","mixed"],"method":"System selection depends on zoning, operating schedules, maintenance, failure consequences and project design conditions. Critical facilities need project-specific design-weather and reliability criteria."},
 {"id":"thermal-envelope","source":"Building Thermal Envelope (2020), roof window study; BSEEP Passive Design (2013)","ids":["dry","marine","heating","cooling","night-purge"],"method":"Evaluate glazing/frame thermal transmission and surface moisture independently from solar gains. Shading, heat loss and thermal mass need building geometry and indoor conditions."},
 {"id":"grid","source":"ASHRAE Smart Grid Application Guide (2020), ch. 3–4","ids":["cooling","heat-rejection","cool-reset","heat-reset"],"method":"Thermal storage or PV may shift electric demand; assess actual demand profiles, schedules, storage losses, time-varying tariffs and service limits before asserting savings."},
 {"id":"hydronics","source":"ASHRAE Fundamentals of Water System Design, ch. 4; NSW HVAC Optimisation Guide, Opportunity 8","ids":["tower","heat-rejection","heat-reset","cool-reset","radiant"],"method":"Select pumps using actual system and manufacturer curves. Balance chiller, tower and pump energy, minimum flow, pressure, turndown and temperature reset rather than a single component."},
 {"id":"sustainability","source":"Vallero & Brasier, Sustainable Design (2008), Fig. 5.9; Medved et al., ch. 9","ids":["cooling","heating","heat-rejection","evap","indirect","tower","mixed"],"method":"Compare delivered energy and auxiliaries, lifecycle environmental effects, water and economics within consistent system boundaries; no project savings from weather alone."},
 {"id":"loads","source":"BSEEP Active Design (2013), cooling load components; Hensen & Lamberts (2011), ch. 5","ids":["cooling","latent","heating","mixed"],"method":"Outdoor-air sensible and latent exposure is only one load contribution. Include occupancy, internal equipment, lighting, solar and envelope, ventilation and infiltration; avoid double counting."},
 {"id":"measurement","source":"Honeywell Engineering Manual of Automatic Control (1997), air handling; Nikolaou et al. (2015), monitoring","ids":["economizer","vent","cool-reset","heat-reset","radiant","frost"],"method":"Select high limits and feedback according to measured conditions, sensor accuracy and occupancy. Verify actual indoor/outdoor readings and operating trends; do not treat weather as BAS measurements."},
 {"id":"climate-water","source":"Exploring Physical Geography, §7.7; Impact of Climate Change on Water Resources, §6.5.3","ids":["dry","evap","indirect","tower","marine"],"method":"Marine and continental temperature patterns differ; low dew point does not establish precipitation or water supply. Regional hydrologic uncertainty needs independent data and multiple climate scenarios."}
,
 {"id":"epw-format","source":"EnergyPlus 23.2, EPW Data Dictionary","url":"https://bigladdersoftware.com/epx/docs/23-2/auxiliary-programs/energyplus-weather-file-epw-data-dictionary.html","ids":["*"],"method":"Respect field definitions, source flags, missing codes and interval semantics; do not treat absent weather measurements as zero."},
 {"id":"tmy-limits","source":"NREL TMY3 Users Manual; NTIS PB2012103891","url":"https://ntrl.ntis.gov/NTRL/dashboard/searchResults/titleDetail/PB2012103891.xhtml","ids":["*"],"method":"A representative weather year is not a worst-case design year. Use independent design weather and actual historical observations for extremes and long-term trends."},
 {"id":"tower-model","source":"EnergyPlus 26.2 Engineering Reference, Cooling Towers","url":"https://bigladdersoftware.com/epx/docs/26-2/engineering-reference/cooling-towers-and-evaporative-fluid-coolers.html","ids":["tower","heat-rejection"],"method":"Off-design tower performance needs calibrated approach and fan-power curves with flow and wet-bulb inputs; an approach threshold is not an equipment performance simulation."},
 {"id":"code-maintenance","source":"ASHRAE official standards addenda and errata","url":"https://www.ashrae.org/technical-resources/standards-and-guidelines/standards-addenda","ids":["*"],"method":"Confirm the adopted edition and applicable addenda and errata; newer publication does not automatically change adopted requirements."},
 {"id":"staging","source":"Fundamentals of Design and Control of Central Chilled-Water Plants, ch. 7","ids":["cooling","tower","heat-rejection","cool-reset"],"method":"Staging of centrifugal chillers depends on lift as well as load; verify surge boundaries and plant power using the actual selected chiller type and curves."},
 {"id":"decision","source":"Khazaii, Advanced Decision Making for HVAC Engineers (2016), ch. 9","ids":["*"],"method":"Multi-criteria priorities require explicit project criteria and judgments. Weather eligibility is a prerequisite, not a universal preference score; compare sensitivity to project weights."},
 {"id":"performance-monitoring","source":"ASHRAE Fundamentals of Building Operation, Maintenance, and Management, p. 125","ids":["cooling","heating","tower","heat-rejection","cool-reset","heat-reset"],"method":"Operational metrics must be measured at a defined system boundary with consistent units; compare cooling plant power per cooling output and building energy per area only when corresponding observations exist."}
,
 {"id":"future-tmy","source":"NOAA NCEI Typical Meteorological Year, experimental product","url":"https://www.ncei.noaa.gov/products/typical-meteorological-year","ids":["*"],"method":"Separate observed-baseline representative weather from scenario-adjusted future representative weather; record period, model and emissions scenario. Neither describes observed future weather or return-period extremes."},
 {"id":"prototype","source":"DOE Building Energy Codes Program, prototype building models","url":"https://www.energycodes.gov/prototype-building-models","ids":["*"],"method":"Prototype simulations are comparative reference buildings, not site-specific geometry or final system selection. Use actual project schedules, internal gains, envelope and applicable compliance method."}
]);
function retrieve(rows){const ids=new Set(rows.map(x=>x.id)),score=x=>x.ids.reduce((n,id)=>n+(ids.has(id)?1:0),0),base=knowledge.filter(x=>x.ids.includes('*')),special=knowledge.filter(x=>!x.ids.includes('*')&&score(x)>0).sort((a,b)=>score(b)-score(a)||a.id.localeCompare(b.id));return [...base,...special].slice(0,16).map(x=>({id:x.id,source:x.source,method:x.method,...(x.url?{url:x.url}:{})}));}

 // User feedback is an explicitly exported, coarse case, never a training label.
 const reasons=Object.freeze({climate:'Climate applicability',priority:'Wrong priority',equipment:'Equipment applicability',calculation:'Calculation discrepancy',source:'Source or standard',missing:'Missing design strategy'});
 const regimes=new Set(['Heating-led','Cooling-led','Mixed conditioning','Not established']),recommendationIds=new Set(['cooling','latent','dry','evap','indirect','economizer','tower','heating','seasonal-heat','mixed','frost','freeze','vent','marine','altitude','heat-rejection','cool-reset','radiant','heat-reset','night-purge','storage','desiccant','recovery-plant','ground','absorption']);
 const groups=new Set(['Primary','Secondary','Conditional','Unknown']);
 function feedback(study,id,reason){
  const row=study?.localAI?.recommendations?.find(x=>x.id===id);
  if(!row||!recommendationIds.has(id)||!Object.prototype.hasOwnProperty.call(reasons,reason))return null;
  const regime=regimes.has(study.intent?.lead)?study.intent.lead:'Not established';
  const priority=groups.has(row.priority)?row.priority:'Unknown';
  return {schema:1,engine:'2.9.7',regime,recommendation:id,priority,reason};
 }
 function validateFeedback(x){
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).sort().join(',')!=='engine,priority,reason,recommendation,regime,schema')return null;
  if(x.schema!==1||typeof x.engine!=='string'||!/^2\.9\.[0-9]{1,3}$/.test(x.engine)||!regimes.has(x.regime)||!groups.has(x.priority)||!recommendationIds.has(x.recommendation)||!Object.prototype.hasOwnProperty.call(reasons,x.reason))return null;
  return {schema:1,engine:x.engine,regime:x.regime,recommendation:x.recommendation,priority:x.priority,reason:x.reason};
 }
 function aggregateFeedback(items){
  const groups=new Map();let rejected=0,accepted=0;
  for(const item of items){const v=validateFeedback(item);if(!v){rejected++;continue;}accepted++;const key=JSON.stringify([v.engine,v.regime,v.recommendation,v.priority,v.reason]);groups.set(key,(groups.get(key)||0)+1);}
  return {accepted,rejected,groups:[...groups].map(([key,reports])=>{const [engine,regime,recommendation,priority,reason]=JSON.parse(key);return {engine,regime,recommendation,priority,reason,reports,status:'Unverified — reproduce and review before rule change'};}).sort((a,b)=>b.reports-a.reports||a.recommendation.localeCompare(b.recommendation)),notice:'Counts are submitted reports, not unique people, independent observations, votes or validated outcomes. No automatic change to engineering rules.'};
 }

const key='kq-local-review-profile-v1';
function packet(study){
 const rows=(study.localAI?.recommendations||[]).slice(0,12).map(x=>({id:x.id,equipment:x.equipment,evidence:x.evidence,action:x.action,verify:x.verify,priority:x.priority,source:x.source}));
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
 const reviewed=good.length===1?good[0].review.map(x=>{const row=rows.find(v=>v.id===x.id);return row?{id:x.id,equipment:row.equipment,risk:categories[x.risk],verify:row.verify,source:row.source}:null;}).filter(Boolean):[];
 return {models:good.map(x=>x.model),agreed,reviewed,independent:good.length>=2,notice:good.length>=2?'Independent models identify overlapping verification priorities; agreement is not independent engineering validation.':good.length===1?'One model completed; no independent agreement claimed.':'No language-model review completed; engineering calculations remain authoritative.'};
}
let cache=new WeakMap(),active=null;
// The only user preference is consent to downloads, not model selection.
function mode(){try{return localStorage.getItem(key)==='auto'?'auto':'off';}catch(e){return 'off';}}
function autoProfile(device={}){
 const memory=Number(device.deviceMemory),mobile=device.userAgentData?.mobile===true||/Android|iPhone|iPad|Mobile/i.test(String(device.userAgent||''));
 // deviceMemory is a coarse system-memory hint, not GPU VRAM; unknown devices start conservatively.
 if(mobile)return memory>=8?'standard':'lightweight';
 if(Number.isFinite(memory)&&memory>0&&memory<4)return 'lightweight';
 return memory>=8?'advanced':'standard';
}
function cancel(){if(active){active.stop();active=null;}}
function setMode(value){if(value!=='off'&&value!=='auto')throw Error('Unknown download consent setting');localStorage.setItem(key,value);if(active){active.stop();active=null;}cache=new WeakMap();}
function run(study,result,onResult){
 if(mode()!=='auto')return;const selected=autoProfile(navigator);if(typeof Worker==='undefined'||!navigator.gpu){onResult({...consensus([],[]),status:'unsupported-browser'});return;}
 const rows=packet(study);if(!rows.length){onResult({...consensus([],[]),status:'no-evidence'});return;}
 // Do not start on a metered/data-saver connection; never download without saved explicit device consent.
 if(navigator.connection?.saveData||['slow-2g','2g','3g'].includes(navigator.connection?.effectiveType)){onResult({...consensus([],rows),status:'connection-limited'});return;}
 const methods=retrieve(rows),signature=JSON.stringify([selected,rows,methods]);
 const old=cache.get(result);if(old?.signature===signature){if(old.value)onResult(old.value);else old.callbacks=[onResult];return;}
 if(active){active.stop();active=null;}
 const item={signature,callbacks:[onResult],value:null};cache.set(result,item);
 let worker,timer,done=false;const finish=v=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();if(active?.stop===stop)active=null;item.value=v;for(const cb of item.callbacks)cb(v);item.callbacks=[];};
 const stop=()=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();cache.delete(result);};
 try{worker=new Worker('local-review-worker.js?v=5',{type:'module'});active={stop};timer=setTimeout(()=>finish({...consensus([],rows),status:'timeout'}),300000);
 worker.onmessage=e=>{const a=e.data?.results;if(!Array.isArray(a)){finish(consensus([],rows));return;}const allowed=new Set(profiles[selected].flat()),seen=new Set(),valid=[];for(const x of a){if(!allowed.has(x.model)||seen.has(x.model))continue;const review=validate(x.raw,rows);if(review){seen.add(x.model);valid.push({model:x.model,review});}}finish({...consensus(valid,rows),status:valid.length?'completed':String(e.data.status||'no-valid-model'),attempts:Array.isArray(e.data.attempts)?e.data.attempts.filter(x=>allowed.has(x.model)).map(x=>({model:x.model,status:String(x.status).slice(0,32)})):[]});};
 worker.onerror=()=>finish({...consensus([],rows),status:'worker-error'});worker.postMessage({rows,methods,stages:profiles[selected]});}catch(e){finish(consensus([],rows));}
}
return {profiles,autoProfile,categories,knowledge,retrieve,packet,validate,consensus,mode,setMode,run,cancel,reasons,feedback,validateFeedback,aggregateFeedback};
});