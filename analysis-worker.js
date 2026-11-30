/* Run deterministic climate calculations away from the browser UI thread. */
importScripts('engine.js?v=2.4.1');
self.onmessage=event=>{try{self.postMessage({result:KlimaEngine.analyze(event.data)});}catch(error){self.postMessage({error:error.message});}};
