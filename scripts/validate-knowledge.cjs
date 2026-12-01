#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),reg=JSON.parse(fs.readFileSync(path.join(root,'docs/knowledge/method-register.json'),'utf8')),tests=fs.readFileSync(path.join(root,'engine.test.js'),'utf8');
assert.equal(reg.schema_version,1);
const allowed=new Set(['indexed','analyzed_not_implemented','partial_screen_only','implemented_with_reviewed_tests','independently_validated','superseded']),ids=new Set();
for(const r of reg.records){
 assert.match(r.id,/^[A-Z]+-\d{3}$/);assert.ok(!ids.has(r.id),'duplicate '+r.id);ids.add(r.id);
 for(const k of ['source','section','scope','interpretation','application','limits','next'])assert.ok(typeof r[k]==='string'&&r[k].trim(),r.id+' missing '+k);
 for(const k of ['inputs','code','validation'])assert.ok(Array.isArray(r[k]),r.id+' missing '+k);
 assert.ok(r.inputs.length>0&&allowed.has(r.status),r.id+' invalid inputs/status');
 if(['implemented_with_reviewed_tests','independently_validated'].includes(r.status))assert.ok(r.code.length&&r.validation.length,r.id+' missing evidence');
 for(const pointer of r.code){const [file,symbol]=pointer.split(':');assert.ok(file&&symbol&&!file.includes('..')&&!path.isAbsolute(file));assert.ok(fs.readFileSync(path.join(root,file),'utf8').includes(symbol),r.id+' missing code '+pointer);}
 for(const name of r.validation)assert.ok(tests.includes(name),r.id+' missing test '+name);
}
console.log('Knowledge register: '+ids.size+' method records; structural and code/test traceability checks passed. Not independent engineering validation.');
