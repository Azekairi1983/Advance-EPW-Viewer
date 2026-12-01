// Reconstruct only the three extracted first-party blocks for existing workspace regression tests.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
function workspaceHtml(){
 const html=fs.readFileSync(path.join(__dirname,'..','ace.html'),'utf8');
 const read=(name,version)=>{
   const body=fs.readFileSync(path.join(__dirname,'..',name),'utf8');
   const blob=crypto.createHash('sha1').update('blob '+Buffer.byteLength(body)+'\0').update(body).digest('hex');
   if(blob.slice(0,12)!==version)throw Error('Workspace asset version mismatch: '+name);
   return body;
 };
 return html.replace(/<script src="(workspace-(?:auth|legacy)\.js)\?v=([a-f0-9]{12})"><\/script>/g,(_,name,v)=>'<script>\n'+read(name,v)+'</script>')
 .replace(/<link rel="stylesheet" href="(workspace\.css)\?v=([a-f0-9]{12})">/g,(_,name,v)=>'<style>\n'+read(name,v)+'</style>');
}
module.exports={workspaceHtml};
