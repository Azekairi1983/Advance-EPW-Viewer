/* WebGPU inference runs in a dedicated worker. No inference endpoint or API key. */
const supported=new Set(['Qwen3.5-9B-q4f16_1-MLC','Qwen3.5-4B-q4f16_1-MLC','Qwen3.5-2B-q4f16_1-MLC','Qwen3.5-0.8B-q4f16_1-MLC','gemma-4-E2B-it-q4f16_1-MLC','Phi-4-mini-instruct-q4f16_1-MLC']);
self.onmessage=async({data})=>{
 const results=[];
 try{
  if(!Array.isArray(data.rows)||data.rows.length>18||!Array.isArray(data.stages)||data.stages.length>2||!navigator.gpu)throw Error('Unavailable');
  const adapter=await navigator.gpu.requestAdapter();if(!adapter?.features.has('shader-f16'))throw Error('Unsupported GPU');
  const {CreateMLCEngine,prebuiltAppConfig}=await import('https://esm.sh/@mlc-ai/web-llm@0.2.89');
  const configIds=new Set(prebuiltAppConfig.model_list.map(x=>x.model_id));
  // Compact evidence to keep the prompt below supported model context; do not send user data over a network.
  const rows=data.rows.map(x=>({id:x.id,equipment:x.equipment,evidence:x.evidence.slice(0,140),verify:x.verify.slice(0,120)}));
  const methods=Array.isArray(data.methods)?data.methods.slice(0,16).map(x=>({id:String(x.id).slice(0,32),source:String(x.source).slice(0,105),method:String(x.method).slice(0,240)})):[];
  const categories='capacity, moisture, water, controls, energy, reliability';
  for(let i=0;i<data.stages.length;i++){
   for(const model of data.stages[i]){
    if(!supported.has(model)||!configIds.has(model)||results.some(x=>x.model===model))continue;
    let engine;
    try{
     engine=await CreateMLCEngine(model,{});
     const prompt=(i===0?'Primary review: prioritize the most important design verification. ':'Independent review: seek overlooked risks, invalid assumptions and evidence gaps. ')+'Review the qualified climate engineering alternatives below. Identify up to three distinct items whose verification is most important. Use only supplied IDs and one risk category per ID. Do not invent equipment, numbers, climate or sources. Risk categories: '+categories+'. Return JSON only: {"review":[{"id":"provided-id","risk":"capacity"}]}. Apply these engineering method notes, which are not complete standards: '+JSON.stringify(methods)+'. Qualified evidence: '+JSON.stringify(rows.slice(0,12));
     const response=await engine.chat.completions.create({messages:[{role:'user',content:prompt}],temperature:0,max_tokens:384,response_format:{type:'json_object'}});
     const raw=response.choices?.[0]?.message?.content;if(typeof raw!=='string')throw Error('Empty output');results.push({model,raw});break;
    }catch(e){/* fall back to the next supported candidate */}finally{try{await engine?.unload();}catch(e){}}
   }
  }
 }catch(e){/* keep deterministic output available */}
 self.postMessage({results});
};