(function(root,factory){const reader=factory();if(typeof module==='object'&&module.exports)module.exports=reader;else {root.readEpwFile=reader;root.readEpwArchive=reader.archive;}})(globalThis,function(){
  async function zipEpw(file,includeMetadata=false){
    const buffer=await file.arrayBuffer(),v=new DataView(buffer),bytes=new Uint8Array(buffer);
    if(bytes.length>64*1024*1024)throw Error('ZIP exceeds 64 MiB. Extract the EPW and upload it directly.');
    let end=-1;for(let i=bytes.length-22;i>=Math.max(0,bytes.length-65557);i--){if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===bytes.length){end=i;break;}}
    if(end<0)throw Error('Invalid ZIP directory. Extract the EPW locally and try again.');
    if(v.getUint16(end+4,true)||v.getUint16(end+6,true))throw Error('Multi-part ZIP is unsupported.');
    const count=v.getUint16(end+10,true);let pos=v.getUint32(end+16,true),entries=[];
    for(let j=0;j<count;j++){if(pos+46>bytes.length||v.getUint32(pos,true)!==0x02014b50)throw Error('Invalid ZIP directory entry.');const flags=v.getUint16(pos+8,true),method=v.getUint16(pos+10,true),packed=v.getUint32(pos+20,true),size=v.getUint32(pos+24,true),n=v.getUint16(pos+28,true),extra=v.getUint16(pos+30,true),comment=v.getUint16(pos+32,true),offset=v.getUint32(pos+42,true),name=new TextDecoder().decode(bytes.slice(pos+46,pos+46+n));if(/\.(epw|ddy|stat|rain|wea)$/i.test(name)&&!name.startsWith('__MACOSX/')&&!name.endsWith('/'))entries.push({flags,method,packed,size,offset,name});pos+=46+n+extra+comment;}
    const epws=entries.filter(e=>/\.epw$/i.test(e.name));if(epws.length!==1)throw Error(epws.length?'ZIP contains multiple EPW files. Select one extracted file to avoid analyzing the wrong station.':'No EPW weather file found inside this ZIP.');
    const e=epws[0],o=e.offset;if(e.flags&1||e.size>32*1024*1024||o+30>bytes.length||v.getUint32(o,true)!==0x04034b50)throw Error('Encrypted, oversized or invalid EPW archive. Extract the file first.');
    const start=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true);if(start+e.packed>bytes.length)throw Error('Truncated ZIP entry.');
    const packed=bytes.slice(start,start+e.packed);let raw;
    if(e.method===0)raw=packed;
    else if(e.method===8&&typeof DecompressionStream==='function'){
      const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();const chunks=[];let length=0;
      try{for(;;){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>32*1024*1024||length>e.size)throw Error('ZIP expansion exceeds expected size.');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
      raw=new Uint8Array(length);let i=0;for(const c of chunks){raw.set(c,i);i+=c.length;}
    }else throw Error('ZIP compression not supported in this browser. Extract the EPW and upload it directly.');
    if(raw.length!==e.size)throw Error('ZIP EPW size mismatch.');
    const text=new TextDecoder().decode(raw).replace(/^\uFEFF/,'').trimStart();if(!/^LOCATION\s*,/i.test(text))throw Error('Archive entry is not a valid EPW weather file.');
    return includeMetadata?{content:text,filename:e.name.split(/[\\/]/).pop(),companions:entries.filter(x=>x!==e).map(x=>({name:x.name.split(/[\\/]/).pop(),bytes:x.size}))}:text;
  }
  const readEpwFile=async function readEpwFile(file,Reader=globalThis.FileReader){
    if(!file||typeof file.name!=='string')throw Error('Select an EPW file first.');
    if(/\.zip$/i.test(file.name))return zipEpw(file);
    const failures=[];
    const validate=text=>{
      if(typeof text!=='string'||!text.trim())throw Error('No readable bytes returned.');
      text=text.replace(/^\uFEFF/,'');
      if(/^\s*LOCATION\s*,/i.test(text))return text.trimStart();
      throw Error('Readable content does not start with an EPW LOCATION header.');
    };
    const decode=buffer=>{const b=new Uint8Array(buffer);const encoding=b[0]===255&&b[1]===254?'utf-16le':b[0]===254&&b[1]===255?'utf-16be':'utf-8';return new TextDecoder(encoding).decode(b);};
    const readViaReader=(blob,method)=>new Promise((resolve,reject)=>{const r=new Reader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error||Error('FileReader failed'));r.onabort=()=>reject(Error('File read was canceled'));r[method](blob);});
    const methods=[];
    if(typeof file.text==='function')methods.push(()=>file.text());
    if(typeof file.arrayBuffer==='function')methods.push(async()=>decode(await file.arrayBuffer()));
    if(typeof Reader==='function')methods.push(()=>readViaReader(file,'readAsText'),async()=>decode(await readViaReader(file,'readAsArrayBuffer')));
    if(typeof file.stream==='function')methods.push(async()=>{const reader=file.stream().getReader();const parts=[];let bytes=0;try{for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>32*1024*1024)throw Error('Weather file exceeds 32 MiB.');parts.push(value);}const b=new Uint8Array(bytes);let i=0;for(const part of parts){b.set(part,i);i+=part.byteLength;}return decode(b.buffer);}finally{reader.releaseLock();}});
    // Browser metadata is diagnostic only: attempt actual reads even when reported size is zero.
    for(const method of methods){try{return validate(await method());}catch(e){failures.push(e);}}
    const invalid=failures.find(e=>e?.message?.includes('LOCATION header'));
    if(invalid)throw Error(file.name+' is readable, but it does not contain a valid EPW LOCATION header. Choose an extracted .epw file, not an archive or shortcut.');
    const code=failures.find(e=>e?.name==='NotReadableError'||e?.name==='NotFoundError')?.name||failures[0]?.name||'ReadError';
    throw Error('Cannot read '+file.name+' (browser reports '+(Number.isFinite(file.size)?file.size:'unknown')+' bytes; '+code+'). No usable EPW text was returned. If it is a cloud placeholder or compressed file, download it to your device first or extract it, then select it again. You can also paste the complete EPW text below.');
  };
  readEpwFile.archive=file=>zipEpw(file,true);
  return readEpwFile;
});
