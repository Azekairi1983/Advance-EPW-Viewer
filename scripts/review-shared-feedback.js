#!/usr/bin/env node
'use strict';
// Run on a trusted maintainer device. Do not put account-linked data in public CI logs.
const R=require('../local-review');
async function readFeedback(project,token,get=fetch){
 if(!/^[a-z][a-z0-9-]{4,29}$/.test(project)||typeof token!=='string'||!token)throw Error('Private OAuth access token and valid project required.');
 const rows=[];let pageToken='',pages=0;
 do{
  if(++pages>100)throw Error('Collection exceeds bounded review limit; no partial aggregate.');
  const url=new URL('https://firestore.googleapis.com/v1/projects/'+project+'/databases/(default)/documents/engineeringFeedbackV1');
  url.searchParams.set('pageSize','100');if(pageToken)url.searchParams.set('pageToken',pageToken);
  // Return only selected fields; resource names are discarded, never emitted.
  for(const k of ['schema','engine','regime','recommendation','priority','reason','consentVersion'])url.searchParams.append('mask.fieldPaths',k);
  const response=await get(url,{headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error('Private feedback read failed; check authorization.');
  const data=await response.json();
  for(const d of data.documents||[]){
   const f=d.fields||{},keys=['schema','engine','regime','recommendation','priority','reason'];let row={};
   for(const k of keys)row[k]=k==='schema'?Number(f[k]?.integerValue):f[k]?.stringValue;
   rows.push(f.consentVersion?.stringValue==='2026-11-30-feedback-v1'?row:null);
  }
  pageToken=data.nextPageToken||'';
 }while(pageToken);
 return R.aggregateFeedback(rows);
}
if(require.main===module){if(process.env.GITHUB_ACTIONS==='true'){console.error('Private feedback review must not run in public CI.');process.exit(1);}
 readFeedback(process.env.KLIMA_FIREBASE_PROJECT||'',process.env.KLIMA_FEEDBACK_ACCESS_TOKEN||'').then(x=>console.log(JSON.stringify(x,null,2))).catch(()=>{console.error('Feedback review unavailable. No account data printed.');process.exitCode=1;});}
module.exports={readFeedback};
