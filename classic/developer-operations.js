'use strict';
(() => {
 const API='https://klimakoiq-skin-pilot.cutiehunk17.workers.dev/v1/developer/performance';
 let allowedUid=null,authEpoch=0;
 const isOwner=u=>u?.emailVerified===true&&u.uid===allowedUid;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const title=s=>String(s).replaceAll('_',' ');
 const sec=n=>Number.isFinite(n)?(n/1000).toFixed(2)+' s':'—';
 const fmt=n=>Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:1}):'Unavailable';
 const date=v=>v?new Date(v).toLocaleString():'Unavailable';
 const bytes=n=>Number.isFinite(n)?fmt(n/1048576)+' MiB':'Unavailable';
 const table=(head,rows)=>{const wrap=el('div'),t=el('table'),h=el('thead'),tr=el('tr');wrap.style.overflowX='auto';t.style.cssText='width:100%;border-collapse:collapse;text-align:left;font-size:13px;';for(const label of head){const th=el('th',label);th.scope='col';th.style.padding='8px';tr.append(th);}h.append(tr);t.append(h);const b=el('tbody');for(const row of rows){const line=el('tr');for(const value of row){const td=el('td',String(value??'Unavailable'));td.style.cssText='padding:8px;border-top:1px solid #9ca3af55;white-space:nowrap';line.append(td);}b.append(line);}t.append(b);wrap.append(t);return wrap;};
 const card=(parent,name,content)=>{const section=el('section');section.style.cssText='margin:22px 0;padding:14px;border:1px solid #9ca3af77;border-radius:10px';section.append(el('h3',name));if(content)section.append(el('p',content));parent.append(section);return section;};
 function renderAnalytics(data,area,performance){
  const a=data.activity||{},d=data.directory||{},h=data.history||{},u=data.usage||{},v=data.visitors||{},i=data.infrastructure||{},o=data.optimization||{},r2=data.r2||{};
  const users=card(area,'Registered accounts and recent activity',d.status==='available'?fmt(d.count)+' accounts with email'+(d.complete?'':' (partial directory)'):'Account directory: '+(d.reason||'Unavailable'));
  if(d.status==='available'){const rows=(d.users||[]).slice(0,3000);users.append(table(['Email','Name','Verified','Created','Last sign-in','Disabled'],rows.map(x=>[x.email,x.name,x.verified?'Yes':'No',date(x.createdAt),date(x.lastLoginAt),x.disabled?'Yes':'No'])));}
  users.append(el('p',a.status==='available'?fmt(a.count)+' opted-in accounts observed; '+fmt(a.recentlyActive)+' active in the past 15 minutes. '+a.scope:'Activity: '+(a.reason||'Unavailable')));
  if(a.status==='available')users.append(table(['Account','Approximate location','First observed','Last active','Auth time','Requests','Completed','Unavailable'],(a.users||[]).map(x=>[x.email,[x.location?.city,x.location?.region,x.location?.country].filter(Boolean).join(', ')||'Unavailable',date(x.firstSeen),date(x.lastSeen),date(x.authTime),x.requests,x.completed,x.unavailable])));
  const visitors=card(area,'Visitors and geography',v.status==='available'?v.scope:'Analytics: '+(v.reason||'Unavailable'));
  if(v.status==='available'){const total=v.total?.rows?.[0];if(total)visitors.append(el('p',fmt(total.activeUsers)+' active visitors • '+fmt(total.sessions)+' sessions • '+fmt(total.newUsers)+' new visitors.'));for(const [label,source,headers] of [['Approximate geography',v.geography,['Country','Region','City']],['Devices and browsers',v.devices,['Device','Browser']]]){visitors.append(el('h4',label));if(source?.thresholded)visitors.append(el('p','Provider privacy threshold applied.'));visitors.append(table([...headers,'Active users','Sessions','New users'],(source?.rows||[]).map(x=>[...x.dimensions,x.activeUsers,x.sessions,x.newUsers])));}}
  const hist=card(area,'Monthly reports',h.status==='available'?h.scope+(h.complete?'':' • partial result; query cap reached'):'Historical logging: '+(h.reason||'Unavailable'));
  if(h.status==='available'){const rows=h.days||[],sum=k=>rows.reduce((n,x)=>n+(Number(x[k])||0),0);hist.append(el('p','Requests '+fmt(sum('requested'))+' • baseline ready '+fmt(sum('baselineReady'))+' • terminal ready '+fmt(sum('terminalReady'))+' • qualified climate '+fmt(sum('climateQualified'))+' • unavailable '+fmt(sum('terminalUnavailable'))));hist.append(table(['UTC date','Requests','Baseline ready','Terminal ready','Qualified climate','Unavailable'],rows.map(x=>[x.date,x.requested,x.baselineReady,x.terminalReady,x.climateQualified,x.terminalUnavailable])));}
  const infra=card(area,'Infrastructure and free-tier planning','Current instance and selected-service allocation; not total billing-account usage.');
  infra.append(table(['Metric','Observed / configured'],[['vCPU limit',fmt(i.vcpuLimit)],['Container memory',bytes(i.containerMemoryBytes)],['Memory limit',bytes(i.memoryLimitBytes)],['Node RSS',bytes(i.nodeRssBytes)],['Node CPU seconds (excludes subprocesses)',fmt(i.nodeCpuSeconds)],['Uptime seconds',fmt(i.uptimeSeconds)],['Local projection cache',bytes(i.cache?.localProjectionCache?.bytes)],['Cached projections',fmt(i.cache?.localProjectionCache?.entries)],['Shared cache enabled',i.sharedCacheEnabled?'Yes':'No'],['Shared cache payload cap',bytes(i.sharedCachePayloadCapBytes)],['R2 account published payload',r2.status==='available'?bytes(r2.payloadBytes):r2.reason||i.r2Status||'Unavailable'],['Distributed jobs',i.distributedEnabled?'Enabled':'Disabled'],['Parallel climate collection',i.parallelClimateEnabled?'Enabled':'Disabled']]));
  if(r2.status==='available'){infra.append(el('p',r2.scope));infra.append(table(['R2 metric','Value'],[['Payload',bytes(r2.payloadBytes)],['Metadata',bytes(r2.metadataBytes)],['Objects',fmt(r2.objects)],['Planning free allocation',fmt(r2.planningFreeBytes/1e9)+' GB']]));}
  if(u.status==='available'){infra.append(el('p',u.scope+(u.complete?'':' • partial results')));infra.append(table(['Monthly allocation','Used','Planning allowance','Planning %'],[['CPU seconds',fmt(u.cpuSeconds),fmt(u.planningFreeCpuSeconds),Number.isFinite(u.cpuSeconds)?fmt(100*u.cpuSeconds/u.planningFreeCpuSeconds)+'%':'Unavailable'],['GiB-seconds',fmt(u.memoryGiBSeconds),fmt(u.planningFreeMemoryGiBSeconds),Number.isFinite(u.memoryGiBSeconds)?fmt(100*u.memoryGiBSeconds/u.planningFreeMemoryGiBSeconds)+'%':'Unavailable']]));}else infra.append(el('p','Cloud allocation metrics: '+(u.reason||'Unavailable')));
  const opt=card(area,'Optimization review',o.method||'No observations yet.');
  for(const x of o.recommendations||[])opt.append(el('p',(x.stage?title(x.stage)+' • P95 '+sec(x.p95Ms)+' • '+x.samples+' samples. ':'')+x.action));
  if(Number.isFinite(o.localProjectionHitRate))opt.append(el('p','Local projection cache hit rate: '+fmt(100*o.localProjectionHitRate)+'%.'));
  const exportButton=el('button','Export anonymous performance JSON for AI review');exportButton.type='button';exportButton.onclick=()=>{const payload={performance,history:h,usage:u,infrastructure:i,r2,optimization:o};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const link=el('a');link.href=url;link.download='klimakoiq-performance.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};opt.append(exportButton);
 }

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
   if(!data.stages.length)body.append(el('p','No observations yet. Generate a report after telemetry is enabled.'));
   body.append(el('h3','Processing stages'));
   const wrap=el('div'),table=el('table'),thead=el('thead'),tr=el('tr');
   wrap.style.overflowX='auto';table.style.cssText='width:100%;border-collapse:collapse;text-align:left;font-size:13px;';
   for(const h of ['Stage','Outcome','Count','Samples','Mean','P50','P95','P99','Maximum']){const th=el('th',h);th.scope='col';th.style.padding='8px';tr.append(th);}thead.append(tr);table.append(thead);
   const tbody=el('tbody');
   for(const row of data.stages.slice(0,220)){const line=el('tr');for(const val of [title(row.stage),row.outcome,row.count,row.sampleCount,sec(row.meanMs),sec(row.p50Ms),sec(row.p95Ms),sec(row.p99Ms),sec(row.maxMs)]){const td=el('td',String(val));td.style.cssText='padding:8px;border-top:1px solid #9ca3af55;white-space:nowrap';line.append(td);}tbody.append(line);}
   table.append(tbody);wrap.append(table);body.append(wrap);
   const area=el('div');area.append(el('p','Loading additional private analytics…'));body.append(area);
   const extra=await fetch(API.replace('/performance','/analytics'),{headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:own.signal});
   if(seq!==epoch||!dialog.open||!isOwner(auth.currentUser)||auth.currentUser.uid!==user.uid)return;
   if(!extra.ok){area.replaceChildren(el('p','Additional analytics unavailable on this revision.'));return;}
   const metrics=await extra.json();if(seq!==epoch||!dialog.open||!isOwner(auth.currentUser)||auth.currentUser.uid!==user.uid)return;area.replaceChildren();renderAnalytics(metrics,area,data);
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
  const consent=el('button','Activity sharing');consent.type='button';consent.className='logout-btn';consent.hidden=true;consent.style.display='none';anchor.before(consent);
  const preference=u=>'kq_owner_activity_v1:'+u.uid;
  function choice(u){try{return localStorage.getItem(preference(u));}catch{return null;}}
  async function activity(user,action){try{const token=await user.getIdToken();if(auth.currentUser?.uid!==user.uid)return false;const response=await fetch(API.replace('/developer/performance','/activity'),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({action}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});return response.ok;}catch{return false;}}
  consent.onclick=async()=>{const user=auth.currentUser;if(!user?.emailVerified)return;const old=choice(user),withdraw=old==='yes';if(!withdraw&&!window.confirm('Optional activity sharing: the site owner can see your account email, name if available, approximate city/region/country, access time and report counts. Data is limited to the current server instance, up to 30 days. No exact IP, GPS or weather-file contents are stored. Share this information?'))return;consent.disabled=true;try{const ok=await activity(user,withdraw?'withdraw':'share');if(auth.currentUser?.uid!==user.uid)return;if(withdraw||ok){try{localStorage.setItem(preference(user),withdraw?'no':'yes');}catch{}consent.textContent=withdraw?'Activity sharing: off':'Activity sharing: on';}if(!ok)window.alert(withdraw?'Local sharing disabled; server withdrawal could not be confirmed.':'Activity sharing is not available on this release.');}finally{consent.disabled=false;}};
  button.onclick=()=>{if(!isOwner(auth.currentUser))return;if(!dialog.open)dialog.showModal();void load();};
  dialog.addEventListener('close',()=>{epoch++;controller?.abort();controller=null;body.replaceChildren();status.textContent='';refresh.disabled=false;});
  auth.onAuthStateChanged(async user=>{
   clear();allowedUid=null;const seq=++authEpoch;button.hidden=true;button.style.display='none';consent.hidden=true;consent.style.display='none';
   if(user?.emailVerified!==true)return;
   consent.hidden=false;consent.style.display='';consent.textContent=choice(user)==='yes'?'Activity sharing: on':'Activity sharing: off';if(choice(user)==='yes')void activity(user,'share');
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
