#!/usr/bin/env node
'use strict';
// Run only against explicitly shared case files. Do not commit input files.
const fs=require('node:fs'),R=require('../local-review');
const files=process.argv.slice(2);
if(!files.length){console.error('Usage: node scripts/review-feedback.js case1.json case2.json ...');process.exit(1);}
const items=[];
for(const file of files){try{if(fs.statSync(file).size>65536)throw Error('too large');items.push(JSON.parse(fs.readFileSync(file,'utf8')));}catch(e){items.push(null);}}
process.stdout.write(JSON.stringify(R.aggregateFeedback(items),null,2)+'\n');
