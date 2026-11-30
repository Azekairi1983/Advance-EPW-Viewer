(function(root,factory){const reader=factory();if(typeof module==='object'&&module.exports)module.exports=reader;else root.readEpwFile=reader;})(globalThis,function(){
  return async function readEpwFile(file,Reader=globalThis.FileReader){
    if(!file||typeof file.name!=='string')throw Error('Select an EPW file first.');
    if(file.size===0)throw Error('This file is empty. Select a complete EPW weather file.');
    const failures=[];
    const validate=text=>{if(typeof text!=='string'||!text.trim())throw Error('The selected file contains no readable text.');return text.replace(/^\uFEFF/,'');};
    if(typeof file.text==='function'){try{return validate(await file.text());}catch(e){failures.push(e);}}
    if(typeof file.arrayBuffer==='function'){try{return validate(new TextDecoder('utf-8').decode(await file.arrayBuffer()));}catch(e){failures.push(e);}}
    if(typeof Reader==='function'){try{return validate(await new Promise((resolve,reject)=>{const r=new Reader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('FileReader failed'));r.onabort=()=>reject(Error('File read was canceled'));r.readAsText(file);}));}catch(e){failures.push(e);}}
    const code=failures.find(e=>e?.name==='NotReadableError'||e?.name==='NotFoundError')?.name||failures[0]?.name||'ReadError';
    throw Error(`Cannot read ${file.name} (${code}). If this file is on OneDrive, Dropbox, or another cloud folder, download it to your device first, then select it again. You can also paste the EPW text below.`);
  };
});
