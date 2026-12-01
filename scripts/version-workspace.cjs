// Refresh content-derived cache keys after editing extracted workspace files.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),file=path.join(root,'ace.html');
let html=fs.readFileSync(file,'utf8');
for(const name of ['workspace-auth.js','workspace-legacy.js','workspace.css']){
 const body=fs.readFileSync(path.join(root,name));
 const sha=crypto.createHash('sha1').update('blob '+body.length+'\0').update(body).digest('hex').slice(0,12);
 const escaped=name.replaceAll('.','\\.');
 const re=new RegExp('('+escaped+'\\?v=)[a-f0-9]{12}(?=")','g');
 if([...html.matchAll(re)].length!==1)throw Error('Missing or duplicate workspace reference: '+name);
 html=html.replace(re,(_,prefix)=>prefix+sha);
}
if(process.argv.includes('--check')){if(html!==fs.readFileSync(file,'utf8'))throw Error('Workspace cache keys stale; run node scripts/version-workspace.cjs');}
else fs.writeFileSync(file,html);
