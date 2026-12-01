/* Run deterministic climate calculations away from the browser UI thread. */
importScripts('engine.js?v=2.9.7.6');
self.onmessage=event=>{const input=event.data,full=typeof input==='object'&&input!==null;try{
 if(full)self.postMessage({stage:'weather'});
 const result=KlimaEngine.analyze(full?input.content:input);
 if(!full){self.postMessage({result});return;}
 self.postMessage({stage:'science',hours:result.annual.hours});
 importScripts('adaptive-climate.js?v=2.9.7','design-weather.js?v=2.9.7.1','climate-study.js?v=2.9.7.10');
 const study=KlimaStudy.build(result,input.si,input.limits||{});
 self.postMessage({result,study});
 }catch(error){self.postMessage({error:error.message});}};
