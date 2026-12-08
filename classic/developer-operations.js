'use strict';
(() => {
 const API='https://klimakoiq-skin-pilot.cutiehunk17.workers.dev/v1/developer/performance';
 let allowedUid=null,authEpoch=0;
 const isOwner=u=>u?.emailVerified===true&&u.uid===allowedUid;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const title=s=>String(s).replaceAll('_',' ');
 const sec=n=>Number.isFinite(n)?(n/1000).toFixed(2)+' s':'—';
 let button,dialog,body,status,refresh,auth,epoch=0,controller;
 function clear(){epoch++;controller?.abort();controller=null;body?.replaceChildren();if(dialog?.open)dialog.close();}
 async function load(){
  const user=auth?.currentUser;if(!isOwner(user)){clear();return;}
  controller?.abort();const own=new AbortController(),seq=++epoch;controller=own;
  refresh.disabled=true;status.textContent='Loading private operations statistics…';body.replaceChildren();
  try{
   const token=await user.getIdToken(true);
   if(seq!==epoch||!isOwner(auth.currentUser)||auth.currentUser.uid!==user.uid)return;
   const res=await fetch(API,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:own.signal});
   if(!res.ok)throw Error(res.status===403?'Verified developer access required.':res.status===404?'Developer dashboard is not enabled on this release.':'Statistics temporarily unavailable.');
   const data=await res.json();
   if(seq!==epoch||!dialog.open||!isOwner(auth.currentUser)||auth.currentUser.uid!==user.uid)return;
   if(data.scope!=='current-instance-since-start'||!Array.isArray(data.stages))throw Error('Unexpected statistics response.');
   status.textContent='Current Cloud Run instance • since '+new Date(data.startedAt).toLocaleString()+' • refreshed '+new Date(data.asOf).toLocaleString();
   const queue=el('p',data.queue?'Active heavy calculations: '+data.queue.active+' • Queued: '+data.queue.queued+' • Retained job records: '+data.queue.retained:'Queue metrics unavailable.');
   body.append(queue,el('p','Timings are server-side elapsed seconds across all requests on this instance, grouped by stage and outcome. Percentiles use recent bounded samples; counts, means and maxima are since instance start. This is not a billing or unique-user count.'));
   if(!data.stages.length){body.append(el('p','No observations yet. Generate a report after telemetry is enabled.'));return;}
   const wrap=el('div'),table=el('table'),thead=el('thead'),tr=el('tr');
   wrap.style.overflowX='auto';table.style.cssText='width:100%;border-collapse:collapse;text-align:left;font-size:13px;';
   for(const h of ['Stage','Outcome','Count','Samples','Mean','P50','P95','P99','Maximum']){const th=el('th',h);th.scope='col';th.style.padding='8px';tr.append(th);}thead.append(tr);table.append(thead);
   const tbody=el('tbody');
   for(const row of data.stages.slice(0,220)){const line=el('tr');for(const val of [title(row.stage),row.outcome,row.count,row.sampleCount,sec(row.meanMs),sec(row.p50Ms),sec(row.p95Ms),sec(row.p99Ms),sec(row.maxMs)]){const td=el('td',String(val));td.style.cssText='padding:8px;border-top:1px solid #9ca3af55;white-space:nowrap';line.append(td);}tbody.append(line);}
   table.append(tbody);wrap.append(table);body.append(wrap);
  }catch(e){if(seq===epoch&&!own.signal.aborted)status.textContent=e.message||'Unable to retrieve statistics.';}
  finally{if(seq===epoch)refresh.disabled=false;}
 }
 function start(){
  auth=window.firebaseAuth;if(!auth)return false;
  const anchor=document.getElementById('signOutButton');if(!anchor)return false;
  button=el('button','Developer dashboard');button.type='button';button.className='logout-btn';button.hidden=true;button.style.display='none';anchor.before(button);
  dialog=el('dialog');dialog.setAttribute('aria-labelledby','kq-developer-title');dialog.style.cssText='width:min(960px,94vw);max-height:85vh;overflow:auto;padding:22px;border:1px solid #64748b;border-radius:12px;background:#fff;color:#172b3a;box-shadow:0 14px 50px #0005;';
  const h=el('h2','KlimaKoIQ Developer Dashboard');h.id='kq-developer-title';
  const controls=el('div');controls.style.cssText='display:flex;gap:12px;align-items:center;flex-wrap:wrap';
  refresh=el('button','Refresh');refresh.type='button';refresh.onclick=load;const close=el('button','Close');close.type='button';close.onclick=()=>dialog.close();controls.append(refresh,close);
  status=el('p');status.setAttribute('role','status');body=el('div');dialog.append(h,controls,status,body);document.body.append(dialog);
  button.onclick=()=>{if(!isOwner(auth.currentUser))return;if(!dialog.open)dialog.showModal();void load();};
  dialog.addEventListener('close',()=>{epoch++;controller?.abort();controller=null;body.replaceChildren();status.textContent='';refresh.disabled=false;});
  auth.onAuthStateChanged(async user=>{
   clear();allowedUid=null;const seq=++authEpoch;button.hidden=true;button.style.display='none';
   if(user?.emailVerified!==true)return;
   try{
    const token=await user.getIdToken();
    const res=await fetch(API,{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!res.ok||seq!==authEpoch||auth.currentUser?.uid!==user.uid)return;
    const data=await res.json();
    if(seq!==authEpoch||auth.currentUser?.uid!==user.uid||data.scope!=='current-instance-since-start')return;
    allowedUid=user.uid;button.hidden=false;button.style.display='';
   }catch{/* Fail closed. The private server decides eligibility. */}
  });
  return true;
 }
 let attempts=0;function init(){if(!start()&&++attempts<60)setTimeout(init,250);}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
