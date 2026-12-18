/* Original interface API transport. The original engineering calculations and dashboard renderer execute privately. */
'use strict';
let isSignUp=false;
    function showLogin() {
      isSignUp = false;
      document.getElementById('loginTab').classList.add('active');
      document.getElementById('signupTab').classList.remove('active');
      document.getElementById('authSubmit').textContent = 'Sign In';
      const option = document.getElementById('newsletter-signup-option');
      option.hidden = !isSignUp; option.style.display = isSignUp ? 'flex' : 'none';
      if (!isSignUp) document.getElementById('newsletter-signup-optin').checked = false;
    }

    function showSignup() {
      isSignUp = true;
      document.getElementById('loginTab').classList.remove('active');
      document.getElementById('signupTab').classList.add('active');
      document.getElementById('authSubmit').textContent = 'Sign Up';
      const option = document.getElementById('newsletter-signup-option');
      option.hidden = !isSignUp; option.style.display = isSignUp ? 'flex' : 'none';
      if (!isSignUp) document.getElementById('newsletter-signup-optin').checked = false;
    }



    async function handleAuthSubmit(event) {
      event.preventDefault();
      
      const email = document.getElementById('email').value;
      const password = document.getElementById('password').value;
      const authMessage = document.getElementById('authMessage');
      const authSubmit = document.getElementById('authSubmit');
      
      if (!window.firebaseAuth || typeof firebase === 'undefined' || !firebase.auth) {
        console.error('Firebase auth check failed:', {
          firebaseAuth: !!window.firebaseAuth,
          firebase: typeof firebase !== 'undefined',
          firebaseAuthMethod: typeof firebase !== 'undefined' && !!firebase.auth
        });
        authMessage.innerHTML = '<div class="auth-message error">Authentication system loading. Please wait a moment and try again.</div>';
        // Retry initialization if needed
        setTimeout(() => {
          if (typeof firebase !== 'undefined' && firebase.auth) {
            window.firebaseAuth = firebase.auth();
            console.log('Firebase auth retry successful');
          }
        }, 1000);
        return;
      }

      authSubmit.disabled = true;
      authSubmit.textContent = isSignUp ? 'Creating Account...' : 'Signing In...';

      try {
        if (isSignUp) {
          const wantsNewsletter = document.getElementById('newsletter-signup-optin').checked;
          const result = await window.createUserWithEmailAndPassword(window.firebaseAuth, email, password);
          if (wantsNewsletter && result.user) {
            const preferences = document.getElementById('newsletter-preferences');
            if (preferences) preferences.open = true;
            try { await Promise.race([result.user.sendEmailVerification(),new Promise(resolve=>setTimeout(resolve,5000))]); } catch {}
          }
          authMessage.innerHTML = '<div class="auth-message success">Account created successfully!</div>';
        } else {
          await window.signInWithEmailAndPassword(window.firebaseAuth, email, password);
          authMessage.innerHTML = '<div class="auth-message success">Signed in successfully!</div>';
        }
      } catch (error) {
        authMessage.className='auth-message error'; authMessage.textContent=error.message;
      } finally {
        authSubmit.disabled = false;
        authSubmit.textContent = isSignUp ? 'Sign Up' : 'Sign In';
      }
    }

    async function handleLogout() {
      const button = document.querySelector('.logout-btn');
      if (button) button.disabled = true;
      try {
        if (!window.firebaseAuth) throw new Error('Authentication is unavailable. Reload this page and try again.');
        await window.firebaseAuth.signOut();
        window.kqReleaseSession?.();
        currentUser = null;
        showAuthOverlay();
        window.location.replace(new URL('../index.html?v=2.9.7#signin', window.location.href).href);
      } catch (error) {
        console.error('Logout error:', error);
        alert('Sign-out did not complete: ' + error.message);
        if (button) button.disabled = false;
      }
    }

    // Initialize authentication form
    document.addEventListener('DOMContentLoaded', function() {
      const authForm = document.getElementById('authForm');
      if (authForm) {
        authForm.addEventListener('submit', handleAuthSubmit);
      }
    });

const $=id=>document.getElementById(id);
const endpoint='https://klimakoiq-skin-pilot.cutiehunk17.workers.dev/v1/analyze',sample='CAN_BC_Vancouver.Harbour.CS.712010_TMYx.2011-2025.epw';
let publicWeather=false,selectedStation=null,selectedFile=null,study=null,activeTab='climate',unit='IP',controller=null,epoch=0,lastUid=null,plotLib=null,chartLib=null,charts=new Map(),frame=null,settings={};
const selection={tab:'climate',parameter:'dryBulbTemp',bins:20,series:'hourly',distribution:'frequency',wind:'annual',daylight:'annual',solar:'irradiance',heatmap:'temperature',heatview:'hourly',heatrange:'robust',band:true,humidityLines:true,degreeHeat:18.3333333333,degreeCool:18.3333333333};
const status=x=>{$('upload-status').textContent=x;const other=$('analysis-status');if(other)other.textContent=x;};
const getAuth=()=>window.firebaseAuth?.currentUser;
function safeHTML(el,html){const doc=new DOMParser().parseFromString(html,'text/html');for(const x of doc.querySelectorAll('script,iframe,object,embed'))x.remove();for(const x of doc.querySelectorAll('*'))for(const a of [...x.attributes])if(/^on/i.test(a.name))x.removeAttribute(a.name);el.replaceChildren(...[...doc.body.childNodes].map(n=>document.importNode(n,true)));}
// Print presentation only: the report's validated weather source controls its filename.
function prepareReportPrint(doc,snapshot){
 const header=doc.querySelector('header');
 const source=snapshot.reportSource||header?.querySelector('.source-file')?.textContent?.replace(/^Weather file:\s*/i,'')?.trim()||header?.querySelector('p.meta')?.textContent?.split(' · ')[0]?.trim()||'';
 const location=typeof snapshot.location==='string'?snapshot.location:header?.querySelector('.location')?.textContent||'Weather study';
 // Keep the export name concise; the exact EPW source remains in the cover and study details.
 const fallback=String(source).split(/[\\/]/).pop().replace(/\.(epw|zip)$/i,'').replace(/(?:[._-]\d{5,7})?(?:[._-]TMY.*)$/i,'');
 const stem=(location==='Weather study'&&fallback?fallback:location).replace(/\.(epw|zip)$/i,'').replace(/\bCS(?=\s*,|$)/gi,'').replace(/[._]+/g,' ').replace(/[\s,]+/g,' ').replace(/[<>:"/\\|?*\x00-\x1f\x7f]/g,' ').trim().replace(/\s+/g,'_').slice(0,60).replace(/[._ ]+$/,'')||'Weather_Study';
 const originalKind=header?.querySelector('h1')?.textContent?.trim()||'Climate Report';
 const kind=/^Full\b/i.test(originalKind)?'Full':/^Engineering\b/i.test(originalKind)?'Engineering':/^Executive\b/i.test(originalKind)?'Executive':'Climate';
 const title='KlimaKoIQ_'+stem+'_'+kind;
 doc.title=title;
 const style=doc.createElement('style');style.textContent=`
 @page{size:letter;margin:0}
 @page kqCover{size:letter;margin:0}
 @page kqBody{size:letter;margin:15mm 12mm 16mm}
 @media print{
 /* Chromium scales all pages down if even one later table exceeds the paper width.
    Keep the complete evidence readable by wrapping cells rather than clipping. */
 html,body{width:auto!important;min-width:0!important;max-width:none!important;margin:0!important;padding:0!important}
 body>*:not(.kq-report-cover){page:kqBody!important}
 body>*:not(.kq-report-cover),main,section,article,figure,div:not(.kq-report-cover *){min-width:0!important;max-width:100%!important}
 table{width:100%!important;max-width:100%!important;table-layout:fixed!important}
 th,td,td.numeric-value{min-width:0!important;white-space:normal!important;overflow-wrap:anywhere!important;word-break:break-word!important}
 /* Component schedules need narrative room, unlike equal-width numeric evidence tables. */
 .kq-component-performance table{table-layout:fixed!important}
 .kq-component-performance table th:nth-child(1),.kq-component-performance table td:nth-child(1){width:23%!important}
 .kq-component-performance table th:nth-child(2),.kq-component-performance table td:nth-child(2){width:21%!important}
 .kq-component-performance table th:nth-child(3),.kq-component-performance table td:nth-child(3){width:56%!important}
 .kq-component-performance table th,.kq-component-performance table td{padding:5px 5px!important;vertical-align:top!important}
 .kq-component-performance table td{font-size:8.3pt!important;line-height:1.32!important}
 .kq-component-performance table td:nth-child(3){font-size:8pt!important;line-height:1.3!important}
 .kq-component-performance table td:first-child p.meta{font-size:7.5pt!important;line-height:1.3!important;margin:4px 0 0!important}
 .kq-component-performance table thead{display:table-header-group}

 p,li,figcaption,a,pre,code{overflow-wrap:anywhere!important;word-break:break-word}
 pre,code{white-space:pre-wrap!important}
 svg,img{max-width:100%!important}
 .kq-report-cover{page:kqCover!important;width:8.49in!important;height:10.98in!important;max-width:none!important;margin:0!important;box-sizing:border-box!important}
 .kq-report-cover img,.kq-report-cover svg{max-width:none!important}
 .kq-report-cover h1{color:#fff!important}
 .kq-report-cover,.kq-report-contents{break-after:page;page-break-after:always}
 figure.kq-figure{display:block;width:100%;max-width:100%;margin:12pt 0;padding:6pt;break-inside:avoid;page-break-inside:avoid}
 figure.kq-figure svg{display:block;width:100%;height:auto;max-height:5.8in;overflow:visible}
 .kq-climate-model-card{display:block;break-inside:avoid!important;page-break-inside:avoid!important;margin:8pt 0;padding:6pt 0}
 .kq-climate-model-card h2,.kq-climate-model-card p,.kq-climate-model-card [data-climate-future-metrics]{break-after:avoid!important;page-break-after:avoid!important}
 .kq-climate-model-card svg{display:block;width:100%;height:auto;max-height:3.1in!important;break-inside:avoid!important}
 [data-climate-future-slice]{break-inside:auto!important;page-break-inside:auto!important}
 [data-climate-evolution] figure,.kq-spectrum-figure{break-inside:avoid!important;page-break-inside:avoid!important}
 .kq-spectrum{print-color-adjust:exact;-webkit-print-color-adjust:exact}
 .kq-spectrum .kq-spectrum-halo{animation:none!important}
 figure.kq-figure svg[viewBox="0 0 760 300"] text{font-size:12.5px}
 figure.kq-figure figcaption strong{font-size:12pt}
 figure.kq-figure figcaption span,figure.kq-figure small,.kq-legend{font-size:9.5pt}
 .kq-interpretation{font-size:9.5pt;line-height:1.4}
 }
 `;doc.head.append(style);return title;
}
// Preserve the private report's deny-by-default CSP, permitting only the approved
// Unsplash CDN when a cover photograph is requested. Apply before srcdoc parses.
function reportPhotoPolicy(report,wantPhoto){
 if(!wantPhoto)return report;
 return report.replace(/(<meta\s+http-equiv="Content-Security-Policy"\s+content="[^"]*?\bimg-src\s+)data:;([^"]*">)/i,'$1data: https://images.unsplash.com;$2');
}
async function boundedReportMaps(pdfFrame,snapshot,hasMaps){
 if(!hasMaps||!window.KQReportMaps?.prepare)return 0;
 const ctl=new AbortController();let timer;
 try{return await Promise.race([Promise.resolve().then(()=>window.KQReportMaps.prepare(pdfFrame,snapshot,ctl.signal)).catch(()=>0),new Promise(resolve=>{timer=setTimeout(()=>{ctl.abort();resolve(0);},(window.KQReportMaps.MAP_CAPTURE_BUDGET_MS||22000)+1500);})]);}
 finally{clearTimeout(timer);ctl.abort();}
}
// Honor the complete provider chain rather than stopping after the first slow source.
const PDF_PHOTO_WAIT=window.KQReportCover?.PHOTO_SEARCH_BUDGET_MS??65000;
let pdfProgress=null;
function setPDFProgress(percent,message,visible=true){
 const box=$('pdfExportProgress'),bar=$('pdfExportBar'),label=$('pdfExportLabel'),number=$('pdfExportPercent');
 if(!box||!bar||!label||!number)return;
 box.hidden=!visible;bar.value=percent;number.textContent=percent+'%';label.textContent=message;
}
function stopPDFProgress(){if(pdfProgress){clearInterval(pdfProgress.timer);pdfProgress=null;}}
function startPDFProgress(snapshot,wantPhoto){
 stopPDFProgress();const job={snapshot,start:performance.now(),timer:null};pdfProgress=job;
 setPDFProgress(5,'Generating report…');
 job.timer=setInterval(()=>{if(pdfProgress!==job)return;if(study!==snapshot){stopPDFProgress();setPDFProgress(0,'',false);return;}
 const elapsed=performance.now()-job.start;const state=window.KQReportCover?.photoState(snapshot);
 const value=Math.min(90,15+Math.floor(75*elapsed/(wantPhoto?PDF_PHOTO_WAIT:(window.KQReportMaps?.MAP_CAPTURE_BUDGET_MS||22000)+1500)));
 setPDFProgress(value,wantPhoto&&state!=='ready'?'Finding cover photograph…':'Preparing station maps and formatting report…');
 },200);return job;
}
function printWeatherReport(pdfFrame,snapshot){
 const doc=pdfFrame.contentDocument;if(!doc)throw Error('Report preview unavailable.');
 const title=prepareReportPrint(doc,snapshot),previousTitle=document.title;
 const restore=()=>{if(document.title===title)document.title=previousTitle;};
 document.title=title;
 try{pdfFrame.contentWindow.print();}finally{restore();}
}
function downloadCSVFile(content,name){const url=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function library(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Chart library unavailable'));document.head.append(s);});}

function windCoverage(data){
 const d=data?.dashboard,wind=d?.series?.find(s=>s.id==='wind');
 return (d?.periods||[]).slice(1).map((p,i)=>({month:['January','February','March','April','May','June','July','August','September','October','November','December'][i],key:['january','february','march','april','may','june','july','august','september','october','november','december'][i],n:wind?.statistics?.[i+1]?.n??null,total:p.start>=0&&p.end>p.start?p.end-p.start:0}));
}
function presentWindAvailability(data){
 const select=$('windrosePeriod');if(!select)return;
 const months=windCoverage(data);
 for(const month of months){const opt=[...select.options].find(o=>o.value===month.key);if(opt)opt.textContent=month.month+(month.n===0?' · unavailable':month.n===null?'':(' · '+month.n.toLocaleString()+' valid hours'));}
 const period=months.find(m=>m.key===select.value);
 const label=$('strong-wind-hours')?.nextElementSibling;if(label)label.textContent=data.originalWorkspace.units==='IP'?'Hours ≥17.9 mph':'Hours ≥8 m/s';
 $('wind-coverage-note')?.remove();
 const note=document.createElement('p');note.id='wind-coverage-note';note.className='analysis-note';
 const known=months.length===12&&months.every(m=>m.n!==null),total=months.reduce((n,m)=>n+m.total,0),valid=months.reduce((n,m)=>n+(m.n||0),0);
 if(known&&total){note.textContent='Weather-file wind coverage: '+valid.toLocaleString()+' / '+total.toLocaleString()+' hours ('+(100*valid/total).toFixed(2)+'%).'+(period?' Selected month: '+period.n.toLocaleString()+' / '+period.total.toLocaleString()+' hours.':'')+' Suspect whole months are excluded, not replaced with calm observations.';select.closest('.controls-group')?.after(note);}
}
function showWindUnavailable(el,data,reason){
 el.replaceChildren();el.classList.add('kq-wind-empty');const box=document.createElement('div');box.className='kq-wind-message';box.setAttribute('role','status');
 const title=document.createElement('h3');title.textContent='Wind rose unavailable for this period';box.append(title);
 const p=document.createElement('p');p.textContent=reason||$('wind-recommendations')?.textContent?.trim()||'No qualified wind direction and speed observations were returned.';box.append(p);
 const available=windCoverage(data).filter(m=>m.n>0);if(available.length){const intro=document.createElement('p');intro.textContent='View a month with qualified wind records:';box.append(intro);const actions=document.createElement('div');actions.className='kq-wind-months';for(const m of available){const b=document.createElement('button');b.type='button';b.textContent=m.month+' · '+m.n.toLocaleString()+' h';b.onclick=()=>{const select=$('windrosePeriod');select.value=m.key;selection.wind=m.key;title.textContent='Analyzing '+m.month+' wind observations…';for(const button of actions.querySelectorAll('button'))button.disabled=true;void analyze();};actions.append(b);}box.append(actions);}
 el.append(box);
}
function showZoneClassification(data){
 const title=$('ashrae-zone'),desc=$('zone-description'),badges=$('climate-badges');if(!title||!desc||!badges)return;
 const full=data.originalWorkspace.metrics?.zone||'Climate zone not available',summary=$('verified-summary');
 const records=[...summary.querySelectorAll('.kq-hero .verified-grid article')].map(a=>({system:a.querySelector('small')?.textContent?.trim(),zone:a.querySelector('strong')?.textContent?.trim(),status:[...a.querySelectorAll(':scope > small')][1]?.textContent?.trim()})).filter(x=>x.system&&x.zone);
 const ashrae=records.find(x=>/ASHRAE Standard 169/.test(x.system)&&x.zone!=='Not available');
 title.textContent=ashrae?'ASHRAE climate zone: '+ashrae.zone:'Climate zone screening';desc.textContent='Weather-station classification · confirm the adopted code edition and actual project site.';
 badges.replaceChildren();for(const item of records){const div=document.createElement('div');div.className='kq-zone-item';const k=document.createElement('small');k.textContent=item.system;const v=document.createElement('strong');v.textContent=item.zone;const meta=document.createElement('small');meta.textContent=item.status||'';div.append(k,v,meta);badges.append(div);}
 const evidence=document.createElement('details');evidence.className='kq-zone-evidence';const label=document.createElement('summary');label.textContent='Classification references and limitations';const p=document.createElement('p');p.textContent=full;evidence.append(label,p);badges.append(evidence);
}

// Render only result data already qualified and converted by the private engine.
function applyCachedSeries(){
 const dto=study?.originalWorkspace,bundle=dto?.seriesViews,view=bundle?.parameters?.[selection.parameter],mode=view?.modes?.[selection.series];
 if(bundle?.version!==1||!mode?.chart?.config?.data||!view.exports?.selected||!view.histogram||dto.selection.bins!==selection.bins||dto.selection.distribution!==selection.distribution)return false;
 const config=structuredClone(mode.chart.config);if(!config.data.labels)config.data.labels=bundle.labels[selection.series].slice();
 dto.charts.weatherChart={library:'chartjs',config};
 if(view.histogram.chart)dto.charts.histogramChart=structuredClone(view.histogram.chart);
 for(const [id,html] of [['timeseries',mode.panel],['histogram',view.histogram.panel]]){const panel=$(id)?.querySelector('.kq-tab-intelligence:not(.kq-decision-rationale)');if(panel&&typeof html==='string')safeHTML(panel,html);}
 dto.selection={...dto.selection,parameter:selection.parameter,series:selection.series};
 for(const [id,key] of [['downloadSelectedCSV','selected'],['downloadBinCSV','bins']]){const button=$(id),payload=view.exports[key];if(payload)dto.exports[key]=payload;else delete dto.exports[key];if(button){button.disabled=!payload;button.onclick=()=>{if(payload)downloadCSVFile(payload.content,payload.filename);};}}
 void draw();return true;
}
function changeSeriesView(){
 if(applyCachedSeries()){status('Selected weather parameter updated.');return;}
 // Older reference payloads do not have precomputed views. Upgrade once without
 // the full-screen analysis overlay; subsequent selections use the new response.
 if(controller)return;
 for(const id of ['downloadSelectedCSV','downloadBinCSV'])if($(id))$(id).disabled=true;
 void analyze({quiet:true});
}
async function draw(){if(!study?.originalWorkspace)return;const snapshot=study,dto=study.originalWorkspace;for(const [id,c] of Object.entries(dto.charts)){const el=$(id);if(!el||el.closest('.tab-content')?.id!==activeTab)continue;try{if(c.library==='plotly'){if(id==='windrose-chart'&&!c.data?.length){showWindUnavailable(el,snapshot);continue;}if(!plotLib)plotLib=library('https://cdn.plot.ly/plotly-2.18.0.min.js').catch(e=>{plotLib=null;throw e;});await plotLib;if(study===snapshot&&el.isConnected&&el.closest('.tab-content')?.id===activeTab){if(el.classList.contains('kq-wind-empty')){el.classList.remove('kq-wind-empty');el.replaceChildren();}const themed=window.KQTheme?.chartAppearance(c)||c;await Plotly.react(el,themed.data,themed.layout,themed.config);}}else{if(!chartLib)chartLib=(async()=>{await library('https://cdn.jsdelivr.net/npm/chart.js@4.4.9/dist/chart.umd.min.js');try{await library('https://cdn.jsdelivr.net/npm/hammerjs@2.0.8/hammer.min.js');await library('https://cdn.jsdelivr.net/npm/chartjs-plugin-zoom@2.2.0/dist/chartjs-plugin-zoom.min.js');}catch{}})();await chartLib;if(study===snapshot&&dto.charts[id]===c&&el.isConnected&&el.closest('.tab-content')?.id===activeTab){charts.get(id)?.destroy();const themed=window.KQTheme?.chartAppearance(c)||c;charts.set(id,new Chart(el,themed.config));}}}catch(e){status(e.message);if(id==='windrose-chart'&&study===snapshot&&el.isConnected)showWindUnavailable(el,snapshot,'Chart rendering failed: '+e.message+'. Select a qualified month to retry.');}}}
// Preserve live control nodes when private-rendered tab markup is refreshed.
function replaceWorkspacePanel(el,html){const retained=[...el.children].filter(n=>n.id==='kq-csv-workspace'||n.id==='kq-histogram-parameter');retained.forEach(n=>n.remove());safeHTML(el,html);for(const n of retained)el.prepend(n);}
function initialPanelHTML(el){const clone=el.cloneNode(true);clone.querySelectorAll('#kq-csv-workspace,#kq-histogram-parameter').forEach(n=>n.remove());return clone.innerHTML;}
function syncParameterControls(){const a=$('parameterSelect'),b=$('histogramParameterSelect');if(b&&a){b.value=a.value;b.disabled=a.disabled;}}
function switchTab(tab){const node=$(tab);if(!node)return;activeTab=tab;const other=$('analysis-status');if(other)other.hidden=tab==='weather-atlas';for(const t of document.querySelectorAll('.tab-content'))t.classList.toggle('active',t===node);for(const t of document.querySelectorAll('.tabs .tab')){t.classList.toggle('active',t.dataset.tab===tab);t.setAttribute('aria-selected',String(t.dataset.tab===tab));}if(tab==='weather-atlas'){if(getAuth())window.KQAtlas?.open();}else{window.KQAtlas?.close();void draw();}}
function toggleToSI(){void changeUnits('SI');}function toggleToImperial(){void changeUnits('IP');}
// Keep only the two exact, engine-rendered editions for the active EPW and
// settings. Never rewrite numeric strings or silently reset operating inputs.
const unitEditions=new Map();
function unitEditionKey(){const {tab,...view}=selection;return JSON.stringify([settings,view]);}
function rememberUnitEdition(data,key,displayUnit){if(data?.originalWorkspace?.units!==displayUnit)return;const previous=unitEditions.values().next().value;if(previous&&previous.key!==key)unitEditions.clear();unitEditions.set(displayUnit,{key,data:structuredClone(data)});}
function convertWorkspaceLimits(values,from,to){
 if(!values||from===to)return values;
 // Match the private engine's WORKSPACE_LIMIT_KINDS and affine transforms.
 const dimensions={economizerMaxEnthalpy:[.429922614,7.688],evapMaxSupplyW:[7,0],envelopeU:[.1761101838,0],windowU:[.1761101838,0],insideFilmR:[5.678263337,0],ventMinWind:[2.236936,0],ventMaxWind:[2.236936,0],towerApproachC:[1.8,0],hxApproachC:[1.8,0],indirectMinDropC:[1.8,0],swingC:[1.8,0],designDeltaC:[1.8,0],seasonalRangeC:[1.8,0],marineRangeC:[1.8,0]};
 return Object.fromEntries(Object.entries(values).map(([k,v])=>{if(v===null||!Number.isFinite(v))return [k,v];const [scale,offset]=dimensions[k]||(k.endsWith('C')?[1.8,32]:k.endsWith('MS')?[2.236936,0]:k.endsWith('Km')?[.621371,0]:k.endsWith('M')?[3.280839895,0]:[1,0]);return [k,to==='IP'?v*scale+offset:(v-offset)/scale];}));
}
function requestSettings(){const {workspaceLimitUnit,...rest}=settings;if(rest.workspaceLimits)rest.workspaceLimits=convertWorkspaceLimits(rest.workspaceLimits,workspaceLimitUnit||unit,unit);return rest;}
async function changeUnits(next){
 if(unit===next)return;
 if(controller){status('Wait for the current analysis to complete before switching units.');return;}
 unit=next;try{localStorage.setItem('epw-units',unit==='IP'?'Imperial':'SI');}catch{}$('siButton').classList.toggle('active',unit==='SI');$('imperialButton').classList.toggle('active',unit==='IP');
 const cached=unitEditions.get(next);if(selectedFile&&cached?.key===unitEditionKey()){apply(structuredClone(cached.data));status('Display units updated from verified results. No new analysis.');return;}
 if(selectedFile?.name===sample&&publicWeather&&!Object.keys(settings).length&&selection.parameter==='dryBulbTemp'&&selection.series==='hourly'&&selection.bins===20)await loadSample();else if(selectedFile)await analyze();
}
function bindControls(){const bindings={kqDistributionMode:'distribution',binCount:'bins',windrosePeriod:'wind','daylighting-period':'daylight','analysis-metric':'solar',heatmapParameter:'heatmap',heatmapView:'heatview',heatmapRange:'heatrange'};for(const [id,key] of Object.entries(bindings)){const el=$(id);if(!el)continue;el.value=String(selection[key]);el.onchange=()=>{selection[key]=key==='bins'?Number(el.value):el.value;if(key==='bins')$('binCountValue').textContent=el.value;void analyze();};}
 for(const [id,key] of [['toggleComfortZone','band'],['toggleHumidityLines','humidityLines']])if($(id))$(id).onclick=()=>{selection[key]=!selection[key];void analyze();};
 $('toggleDaily').onclick=()=>{selection.series=selection.series==='daily'?'hourly':'daily';changeSeriesView();};$('toggleMonthly').onclick=()=>{selection.series=selection.series==='monthly'?'hourly':'monthly';changeSeriesView();};
 $('resetZoom').onclick=()=>{const chart=charts.get('weatherChart');if(chart?.resetZoom)chart.resetZoom();else void draw();status('Time series zoom reset.');};
 for(const [id,key] of [['hddBase','degreeHeat'],['cddBase','degreeCool']])$(id).onchange=()=>{const v=Number($(id).value);selection[key]=unit==='SI'?v:(v-32)/1.8;void analyze();};
 $('calculate-condensate').onclick=()=>{const f=Number($('airflow-input').value),u=$('airflow-units').value,t=Number($('supply-temp').value);settings={...settings,coilCFM:u==='cfm'?f:u==='cmh'?f/3600/.00047194745:f/.00047194745,coilSupplyC:unit==='SI'?t:(t-32)/1.8,coilEffectiveness:Number($('coil-effectiveness').value),coilBypass:Number($('bypass-factor').value),coilSchedule:Array.from({length:24},(_,i)=>$('hour-'+i)?.checked??true)};void analyze();};
 const schedule=$('hourly-schedule');if(schedule&&!schedule.querySelector('label')){schedule.replaceChildren();for(let i=0;i<24;i++){const l=document.createElement('label'),input=document.createElement('input');input.id='hour-'+i;input.type='checkbox';input.checked=settings.coilSchedule?.[i]??true;l.append(input,String(i).padStart(2,'0')+':00');input.onchange=updateHourCount;schedule.append(l);}}updateHourCount();
 for(const [id,valueId] of [['coil-effectiveness','coil-effectiveness-value'],['bypass-factor','bypass-factor-value']]){$(id).oninput=()=>{$(valueId).textContent=Math.round(Number($(id).value)*100)+'%';};$(id).oninput();}
 const water=$('water');if(water){const buttons=[...water.querySelectorAll('button')];for(const b of buttons){if(b.textContent.includes('All On'))b.onclick=()=>setAllHours(true);else if(b.textContent.includes('All Off'))b.onclick=()=>setAllHours(false);else if(b.textContent.includes('Business Hours'))b.onclick=setBusinessHours;}}
 const advanced=$('verified-detail');const summary=$('verified-summary');for(const b of summary.querySelectorAll('button'))if(b.textContent.trim()==='View complete engineering evidence')b.onclick=()=>switchTab('advanced');if(advanced){for(const btn of advanced.querySelectorAll('button')){const name=btn.textContent.trim();if(name==='Download engineering analysis CSV')btn.remove();else if(name==='View complete engineering evidence')btn.onclick=()=>switchTab('advanced');else if(name==='Apply limits'&&advanced.querySelector('[data-limit-key]'))btn.onclick=()=>{const values={};for(const el of advanced.querySelectorAll('[data-limit-key]')){if(el.value===''&&el.dataset.limitKey!=='electricPrice'){status('Enter a value for '+el.dataset.limitKey+'.');return;}values[el.dataset.limitKey]=el.value===''?null:Number(el.value);}settings={...settings,workspaceLimits:values,workspaceLimitUnit:unit,currency:advanced.querySelector('[data-limit-currency]').value.trim().toUpperCase()};void analyze();};else{btn.disabled=true;btn.title='This action still requires its original private API binding.';}}}
}
function updateHourCount(){if($('total-hours'))$('total-hours').textContent=String(Array.from({length:24},(_,i)=>$('hour-'+i)?.checked===true).filter(Boolean).length);}
function setAllHours(on){for(let i=0;i<24;i++)if($('hour-'+i))$('hour-'+i).checked=on;updateHourCount();}
function setBusinessHours(){for(let i=0;i<24;i++)if($('hour-'+i))$('hour-'+i).checked=i>=8&&i<18;updateHourCount();}
function updateHistogram(){void analyze();}function updateDaylightingAnalysis(){void analyze();}function updateHeatMaps(){void analyze();}

// Restore display-only cards from the existing private result data. No independent EPW engine.
function populateClimateCards(data){
 const dto=data.originalWorkspace,ip=dto.units==='IP',dash=data.dashboard,all=dto.exports?.all?.content||'',rows=all.trim().split(/\r?\n/),headers=(rows.shift()||'').split(','),col=key=>headers.findIndex(x=>x===key||x.startsWith(key+' (')),rhCol=col('relativeHumidity'),dirCol=col('windDirection');
 const parse=x=>x==null||x.trim()===''?null:Number(x),records=rows.map(row=>row.split(',')),rh=rhCol<0?[]:records.map(r=>parse(r[rhCol])).filter(Number.isFinite),s=id=>dash?.series?.find(v=>v.id===id),db=s('db')?.statistics?.[0],wind=s('wind'),solar=s('ghi'),sv=solar?.values||[],wv=wind?.values||[],validSolar=sv.filter(Number.isFinite),validWind=wv.filter(Number.isFinite),valid=n=>Number.isFinite(n),fmt=(n,d=1)=>valid(n)?n.toLocaleString(undefined,{minimumFractionDigits:d,maximumFractionDigits:d}):'Not available';
 const put=(id,v)=>{if($(id))$(id).textContent=v;},label=(id,text)=>put(id,text),unit=ip?'°F':'°C',su=ip?'mph':'m/s',flux=ip?'Btu/(h·ft²)':'W/m²',energy=ip?'kBtu/ft²':'kWh/m²';
 const t=(v)=>fmt(v);put('avg-temp',t(db?.mean));put('max-temp',t(db?.max));put('min-temp',t(db?.min));put('temp-range',valid(db?.max)&&valid(db?.min)?t(db.max-db.min):'Not available');
 for(const [id,name] of [['avg-temp','Annual Average Temperature'],['max-temp','Maximum Temperature'],['min-temp','Minimum Temperature'],['temp-range','Annual Temperature Range']])label(id+'-label',name+' ('+unit+')');
 put('avg-rh',fmt(rh.length?rh.reduce((a,b)=>a+b,0)/rh.length:null));put('high-humidity-hours',fmt(rh.length?rh.filter(x=>x>80).length:null,0));put('low-humidity-hours',fmt(rh.length?rh.filter(x=>x<30).length:null,0));
 put('annual-solar',dto.metrics?.ghi?.replace(/\s*(?:kWh\/m²|kBtu\/ft²)\s*$/,'')||'Not available');put('peak-solar',fmt(validSolar.length?Math.max(...validSolar):null));put('solar-hours',fmt(validSolar.length?validSolar.filter(v=>v>(ip?31.6998:100)).length:null,0));
 label('annual-solar-label','Annual Global Horizontal Solar Radiation ('+energy+')');label('peak-solar-label','Peak Global Horizontal Radiation ('+flux+')');const sh=$('solar-hours')?.nextElementSibling;if(sh)sh.textContent='Hours with Solar > '+(ip?'31.7 Btu/(h·ft²)':'100 W/m²');
 // The private engine already removes quarantined wind observations. Withhold annual metrics if a whole month has no qualified wind.
 const withheld=(dash?.periods||[]).slice(1).some(p=>p.start>=0&&p.end>p.start&&!wv.slice(p.start,p.end).some(Number.isFinite));
 put('avg-wind',fmt(!withheld&&validWind.length?wind.statistics[0].mean:null));put('max-wind',fmt(!withheld&&validWind.length?wind.statistics[0].max:null));label('avg-wind-label','Average Wind Speed ('+su+')');label('max-wind-label','Maximum Wind Speed ('+su+')');
 let direction='Not available';if(!withheld&&dirCol>=0&&records.length===wv.length){const counts=Array(16).fill(0);records.forEach((r,i)=>{const d=parse(r[dirCol]);if(valid(wv[i])&&wv[i]>=(ip?1.118468:.5)&&valid(d)&&d>=0&&d<=360)counts[Math.round(d/22.5)%16]++;});const peak=Math.max(...counts);if(peak>0)direction=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][counts.indexOf(peak)];}
 put('prevailing-wind',direction);showZoneClassification(data);
}

function apply(data){const dto=data.originalWorkspace;if(dto?.version!==1)throw Error('Original dashboard API is not deployed yet.');for(const c of charts.values())c.destroy();charts.clear();study=data;
 const summary=$('verified-summary');safeHTML(summary,dto.panels.summary);
 let advanced=$('verified-detail');if(!advanced){advanced=document.createElement('div');advanced.id='verified-detail';$('advanced').replaceChildren(advanced);}safeHTML(advanced,dto.panels.advanced);
 for(const [id,markup] of Object.entries(dto.panels))if(!['summary','advanced','weather-atlas'].includes(id)&&$(id))replaceWorkspacePanel($(id),markup);
 populateClimateCards(data);$('weatherFileInfo').textContent='Weather File: '+selectedFile.name;
 const params=$('parameterSelect');params.replaceChildren(...dto.parameters.filter(k=>typeof k==='string').map(k=>new Option(k.replace(/([a-z])([A-Z])/g,'$1 $2'),k)));params.value=selection.parameter;params.disabled=false;const hist=$('histogramParameterSelect');hist.replaceChildren(...[...params.options].map(o=>new Option(o.text,o.value)));syncParameterControls();$('viewClimateResults').disabled=false;
 const editions=$('pdfReportType');if(editions){for(const opt of editions.options)opt.disabled=typeof data[opt.value]!=='string'||!data[opt.value];if(editions.selectedOptions[0]?.disabled){const first=[...editions.options].find(o=>!o.disabled);if(first)editions.value=first.value;}}$('downloadPDFReport').disabled=editions?![...editions.options].some(o=>!o.disabled):!data.brief;stopPDFProgress();setPDFProgress(0,'',false);
 for(const [id,key] of [['downloadSelectedCSV','selected'],['downloadAllCSV','all'],['downloadBinCSV','bins']]){const el=$(id),payload=dto.exports?.[key];el.disabled=!payload;el.onclick=()=>{if(payload)downloadCSVFile(payload.content,payload.filename);};}
 const engineering=$('downloadEngineeringCSV');engineering.disabled=!data.csv;engineering.onclick=()=>{if(study===data&&data.csv)downloadCSVFile(data.csv,data.csvName);};
 const errors=Object.keys(dto.failures||{});status(errors.length?'Private study returned; unavailable tabs: '+errors.join(', '):'Weather study ready.');bindControls();presentWindAvailability(data);if(!applyCachedSeries()){selection.parameter=dto.selection.parameter;selection.series=dto.selection.series;params.value=selection.parameter;syncParameterControls();void draw();}
}

const climateWaitInsights=[
 'A typical weather year contains 8,760 hourly records.',
 'Solar exposure changes with façade orientation, shading and time of day.',
 'Dew point helps engineers assess condensation risk.',
 'Heating and cooling degree days compare seasonal thermal demand.',
 'Thermal mass can slow indoor temperature changes during an outage.',
 'Wind roses reveal how wind direction and speed vary together.',
 'Future climate scenarios describe possible pathways, not exact forecasts.',
 'A weather file is a starting point for design, not a substitute for building simulation.'
];
let loadingProgress=null;
function endLoadingProgress(){if(loadingProgress){clearInterval(loadingProgress.timer);loadingProgress=null;}}
function progressView(state,percent,step,title,copy,label,queue=null){
 if(loadingProgress!==state)return;
 const waiting=queue?.phase==='queued';
 state.percent=Math.max(state.percent,Math.min(100,Math.floor(percent)));
 const warmth=state.percent/100;for(const [id,value] of [['kq-orb-heat',warmth],['kq-cold-effects',Math.max(0,1-warmth*1.65)],['kq-warm-effects',Math.max(0,(warmth-.35)/.65)]]){const el=$(id);if(el)el.setAttribute('opacity',String(value));}
 const bar=$('kq-load-fill'),track=bar?.parentElement;
 $('loading').classList.toggle('kq-waiting',waiting);
 if(bar)bar.style.setProperty('--kq-progress',state.percent+'%');
 if(track){if(waiting){track.removeAttribute('aria-valuenow');track.setAttribute('aria-valuetext','Queued; waiting for calculation');}else{track.setAttribute('aria-valuenow',String(state.percent));track.setAttribute('aria-valuetext',state.percent+'% · '+label);}}
 $('kq-load-percent').textContent=waiting?'Queued':state.percent+'%';
 $('kq-load-progress-label').textContent=waiting?'Waiting for a worker':'Stage progress';
 $('kq-load-elapsed').textContent=Math.floor((performance.now()-state.start)/1000)+'s elapsed';
 if($('kq-load-title').textContent!==title)$('kq-load-title').textContent=title;
 let message='';
 if(waiting){const parts=[];if(Number.isInteger(queue.queuePosition)&&queue.queuePosition>0&&queue.queuePosition<=10000)parts.push('Position '+queue.queuePosition);if(Number.isFinite(queue.estimatedWaitSeconds)&&queue.estimatedWaitSeconds>=0&&queue.estimatedWaitSeconds<=86400)parts.push('Estimated wait: '+(queue.estimatedWaitSeconds<60?Math.ceil(queue.estimatedWaitSeconds)+' sec':Math.ceil(queue.estimatedWaitSeconds/60)+' min'));message=parts.length?parts.join(' · '):'Your calculation will start when capacity is available.';}
 if($('kq-load-copy').textContent!==message)$('kq-load-copy').textContent=message;
 const stages=['read','weather','science','render'],index=stages.indexOf(step);
 for(const el of document.querySelectorAll('[data-kq-step]')){const i=stages.indexOf(el.dataset.kqStep);el.classList.toggle('active',!waiting&&i===index&&state.percent<100);el.classList.toggle('done',i<index||state.percent===100);}
}
function beginLoadingProgress(){
 endLoadingProgress();const state={start:performance.now(),requestStart:null,percent:0,timer:null,insight:-1};loadingProgress=state;
 const updateInsight=()=>{const index=Math.floor((performance.now()-state.start)/12000)%climateWaitInsights.length;if(index!==state.insight){state.insight=index;$('kq-load-note').textContent='Climate insight · '+climateWaitInsights[index];}};
 progressView(state,0,'read','Reading weather file','','Stage progress');
 updateInsight();
 state.timer=setInterval(()=>{
 if(loadingProgress!==state)return;
 $('kq-load-elapsed').textContent=Math.floor((performance.now()-state.start)/1000)+'s elapsed';
 updateInsight();
 },500);return state;
}

// Resolve Climate Future before publishing a completed study to the workspace.
async function pollClimateFuture(target,n,uid,signal,progress){
 const id=target.climateFutureJob?.id;
 const current=()=>!signal.aborted&&n===epoch&&getAuth()?.uid===uid;
 const unavailable=reason=>{
  if(!current())return;
  const safe=String(reason||'Projection preparation failed.').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const markup='<section data-climate-future-status="unavailable"><h2>Climate Future: projections unavailable</h2><p>'+safe+'</p></section>';
  const patch=html=>typeof html==='string'?html.replace(/<section data-climate-future-status="pending">[\s\S]*?<\/section>/,markup):html;
  for(const k of ['full','brief','executive'])target[k]=patch(target[k]);
  target.originalWorkspace.panels.summary=patch(target.originalWorkspace.panels.summary);
  target.dashboard.climateFutureStatus={status:'unavailable',reason};
  delete target.climateFutureJob;
 };
 if(!/^[a-f0-9]{32}$/.test(id||'')){unavailable('Projection job identifier unavailable.');return;}
 const deadline=Date.now()+300000;
 while(current()&&Date.now()<deadline){
  await new Promise(resolve=>setTimeout(resolve,3000));if(!current())return;
  try{
   const token=await getAuth().getIdToken();if(!current())return;
   const u=new URL('/v1/climate-future-job',endpoint);u.searchParams.set('id',id);
   const response=await fetch(u,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(12000)])});
   if(!current())return;
   if(response.status===401||response.status===403){unavailable('Sign-in authorization expired.');return;}
   if(!response.ok)continue;
   const data=await response.json();if(!current())return;
   if(data.status==='pending'){
    const phases={queued:[55,'Preparing Climate Future',''],cmip6:[60,'Analyzing future climate',''],era5:[75,'Retrieving climate history',''],engineering:[85,'Analyzing resilience',''],review:[88,'Checking results','']};
    const p=Object.hasOwn(phases,data.phase)?phases[data.phase]:null;if(progress&&data.phase==='queued')progressView(progress,progress.percent,'science','Waiting for your calculation','','Queued',data);else if(progress&&p)progressView(progress,p[0],'science',p[1],p[2],'Confirmed server stage · not measured compute percentage');
    continue;
   }
   if(data.status==='ready'&&data.report?.originalWorkspace?.version===1){
    Object.assign(target,data.report);delete target.climateFutureJob;return;
   }
   if(data.status==='unavailable'){unavailable(data.reason);return;}
  }catch{/* poll until bounded deadline */}
 }
 if(current())unavailable('Projection preparation did not complete within the allowed time.');
}
// Distributed Atlas analysis is enabled only when the serving engine advertises
// it. Never resubmit to the legacy path after ambiguous admission or a job ID.
async function submitWeatherAnalysis(file,options,token,signal,eligible){
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/octet-stream','X-KQ-Options':JSON.stringify(options),'X-KQ-Source':encodeURIComponent(file.name)};
 const post=url=>fetch(url,{method:'POST',headers,body:file,signal});
 let queued=false;
 if(eligible){
  try{
   const health=await fetch(new URL('/health',endpoint),{cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});
   queued=health.ok&&(await health.json()).queuedAtlas===true;
  }catch(e){if(signal.aborted)throw e;}
 }
 if(signal.aborted)throw new DOMException('Analysis canceled','AbortError');
 if(!queued)return post(endpoint);
 const response=await post(new URL('/v1/analyze-queued',endpoint));
 if(response.status===409){
  const error=await response.clone().json().catch(()=>null);
  if(error?.code==='atlas-not-eligible')return post(endpoint);
 }
 return response;
}
// Exact compact JSON decoder; ordinary report objects remain unchanged.
function decodeDistributedWire(packet){
const REPORT_WIRE_FORMAT='kq-report-refs-v1';
const MAX_EXPANDED_REPORT_BYTES=28*1024*1024;
const REF='$kqRef',MAX_DICT=4096,MAX_DEPTH=64;
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s).length;
const primitive=v=>v===null||typeof v==='string'||typeof v==='number'&&Number.isFinite(v)||typeof v==='boolean';
const candidate=v=>typeof v==='string'&&v.length>=256||Array.isArray(v)&&v.length>=128&&v.every(primitive);
function unpackReport(packet,maxExpanded=MAX_EXPANDED_REPORT_BYTES){
 if(packet?.format!==REPORT_WIRE_FORMAT)return packet;
 if(!Number.isSafeInteger(maxExpanded)||maxExpanded<1||maxExpanded>MAX_EXPANDED_REPORT_BYTES||
    Object.keys(packet).length!==4||!Number.isSafeInteger(packet.expandedBytes)||packet.expandedBytes<1||packet.expandedBytes>maxExpanded||
    !Array.isArray(packet.dict)||packet.dict.length<1||packet.dict.length>MAX_DICT||
    !packet.dict.every(candidate))throw Error('Invalid report wire packet');
 const sizes=packet.dict.map(x=>bytes(JSON.stringify(x)));
 let total=0;
 const add=n=>{total+=n;if(total>packet.expandedBytes||total>maxExpanded)throw Error('Expanded report size');};
 function decode(v,d){
  if(d>MAX_DEPTH)throw Error('Report depth');
  if(primitive(v)){add(typeof v==='string'?bytes(JSON.stringify(v)):JSON.stringify(v).length);return v;}
  if(!v||typeof v!=='object')throw Error('Invalid report value');
  if(Object.hasOwn(v,REF)){
   const n=v[REF];if(Object.keys(v).length!==1||!Number.isInteger(n)||n<0||n>=packet.dict.length)throw Error('Invalid report reference');
   add(sizes[n]);const x=packet.dict[n];return Array.isArray(x)?x.slice():x;
  }
  if(Array.isArray(v)){add(2+Math.max(0,v.length-1));return v.map(x=>decode(x,d+1));}
  const pairs=Object.entries(v);add(2+Math.max(0,pairs.length-1));
  return Object.fromEntries(pairs.map(([k,x])=>{add(bytes(JSON.stringify(k))+1);return [k,decode(x,d+1)];}));
 }
 const report=decode(packet.data,0);
 if(total!==packet.expandedBytes)throw Error('Report expanded size mismatch');
 return report;
}

return unpackReport(packet);
}
// Lossless v2 transport uses the browser's built-in bounded gzip decoder.
// The nested packet still uses the original exact dictionary validation.
async function decodeDeliveredReport(packet){
 if(packet?.format!=='kq-report-gzip-v1')return decodeDistributedWire(packet);
 const limit=28*1024*1024;
 if(Object.keys(packet).length!==3||!Number.isSafeInteger(packet.expandedBytes)||packet.expandedBytes<1||packet.expandedBytes>limit||
    typeof packet.data!=='string'||packet.data.length>9934464||packet.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(packet.data))throw Error('Invalid compressed report packet.');
 const compressed=Uint8Array.from(atob(packet.data),c=>c.charCodeAt(0));
 const reader=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const chunks=[];let total=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.length;if(total>packet.expandedBytes||total>limit){await reader.cancel();throw Error('Expanded report exceeds limit.');}chunks.push(value);}}finally{reader.releaseLock();}
 if(total!==packet.expandedBytes)throw Error('Compressed report size mismatch.');
 const bytes=new Uint8Array(total);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}
 return decodeDistributedWire(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
}
async function verifyDistributedSelection(report,file,station){
 if(!station||!file||!/\.epw$/i.test(file.name))return;
 const raw=new Uint8Array(await file.arrayBuffer());
 const enc=raw[0]===255&&raw[1]===254?'utf-16le':raw[0]===254&&raw[1]===255?'utf-16be':'utf-8';
 const epw=new TextDecoder(enc,{fatal:true}).decode(raw).replace(/^\uFEFF/,'').trimStart();
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(epw))),x=>x.toString(16).padStart(2,'0')).join('');
 const header=epw.split(/\r?\n/,1)[0].split(','),coords=report.dashboard?.station;
 if(header.length!==10||header[0].trim().toUpperCase()!=='LOCATION'||(station.station&&String(header[5]).trim()!==String(station.station).trim())||!header[6].trim()||!header[7].trim()||!Number.isFinite(Number(header[6]))||!Number.isFinite(Number(header[7]))||report.dashboard?.climateFutureSlice?.epw_sha256!==digest||report.reportSource!==file.name||
    !coords||!Number.isFinite(coords.lat)||!Number.isFinite(coords.lon)||
    Math.abs(coords.lat-Number(header[6]))>1e-6||Math.abs(coords.lon-Number(header[7]))>1e-6)throw Error('Report does not match the selected EPW. Results withheld.');
}
async function pollDistributedReport(id,n,uid,signal,progress){
 if(!/^[a-f0-9]{32}$/.test(id||''))throw Error('Report job identifier unavailable.');
 const current=()=>!signal.aborted&&n===epoch&&getAuth()?.uid===uid;
 const deadline=Date.now()+1800000;
 let delay=5000;
 while(current()&&Date.now()<deadline){
  await new Promise(resolve=>setTimeout(resolve,delay));
  if(!current())throw new DOMException('Analysis canceled','AbortError');
  let response;
  try{
   const token=await getAuth().getIdToken();
   if(!current())throw new DOMException('Analysis canceled','AbortError');
   const u=new URL('/v1/climate-future-job',endpoint);u.searchParams.set('id',id);u.searchParams.set('format','refs-v1');u.searchParams.set('transport','gzip-v1');
   response=await fetch(u,{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(50000)])});
  }catch(e){if(!current())throw e;status('Reconnecting to report service…');if(progress)progressView(progress,75,'science','Reconnecting to report service','','Connection retry');delay=Math.min(15000,delay+1000);continue;}
  if(response.status===401||response.status===403)throw Error('Sign-in authorization expired.');
  if(!response.ok){delay=Math.min(15000,delay+1000);continue;}
  let result;try{result=await response.json();}catch{continue;}
  if(!current())throw new DOMException('Analysis canceled','AbortError');
  if(result.status==='ready'){
   const report=await decodeDeliveredReport(result.report);
   if(report?.originalWorkspace?.version!==1||!report.dashboard||typeof report.full!=='string')throw Error('Completed report is invalid.');
   return report;
  }
  if(result.status==='unavailable')throw Error('Report unavailable: '+String(result.reason||'calculation could not be completed')+'.');
  if(result.status==='pending'){
   const waiting=result.phase==='queued';
   status(waiting?'Waiting for your calculation…':'Calculating engineering report…');
   if(progress)progressView(progress,waiting?55:75,'science',waiting?'Waiting for your calculation':'Analyzing engineering and climate data','',waiting?'Queued':'Server calculation in progress',waiting?result:null);
  }
  delay=Math.min(15000,delay+1000);
 }
 if(!current())throw new DOMException('Analysis canceled','AbortError');
 throw Error('Report preparation exceeded the allowed time.');
}
async function analyze({quiet=false,stayOnAtlas=false}={}){const user=getAuth();if(!selectedFile||!user)return;controller?.abort();const own=new AbortController(),n=++epoch,uid=user.uid;controller=own;status(quiet?'Updating selected weather parameter…':'Analyzing selected weather…');if(activeTab==='weather-atlas')$('atlas-status').textContent='Weather received. Analyzing '+selectedFile.name+'…';if(!quiet)$('loading').style.display='flex';$('downloadPDFReport').disabled=true;const progress=quiet?null:beginLoadingProgress();try{const editionKey=unitEditionKey(),editionUnit=unit;const options={units:unit,airflow:'1000',heat:'21',cool:'24',rh:'50',...requestSettings(),...(selectedStation?{selectedStation}:{}),workspace:{...selection,tab:activeTab==='weather-atlas'?'climate':activeTab}};await selectedFile.slice(0,256).arrayBuffer();if(own.signal.aborted||n!==epoch||getAuth()?.uid!==uid)return;if(progress)progressView(progress,15,'weather','Validating weather data','Checking selected file metadata and authenticating the analysis request. Full EPW validation takes place on the server.','Request validation');const token=await user.getIdToken();if(own.signal.aborted||n!==epoch||getAuth()?.uid!==uid)return;if(progress){progress.requestStart=performance.now();progressView(progress,25,'science','Analyzing weather','Uploading weather data; the engine validates hourly records and computes the initial engineering study. Exact server completion is not reported.','Server analysis · awaiting response');}const response=await submitWeatherAnalysis(selectedFile,options,token,own.signal,publicWeather&&!!selectedStation&&!options.projectSite&&!quiet);if(n!==epoch||own.signal.aborted||getAuth()?.uid!==uid)return;if(response.ok&&progress)progressView(progress,50,'science','Preparing engineering results','Reading the engine response before checking Climate Future.','Initial analysis received');let data=await response.json();if(!response.ok)throw Error(data.message||'Private analysis HTTP '+response.status);if(n!==epoch||own.signal.aborted||getAuth()?.uid!==uid)return;if(response.status===202&&data.reportJob?.distributed){data=await pollDistributedReport(data.reportJob.id,n,uid,own.signal,progress);if(n!==epoch||own.signal.aborted||getAuth()?.uid!==uid)return;await verifyDistributedSelection(data,selectedFile,selectedStation);if(n!==epoch||own.signal.aborted||getAuth()?.uid!==uid)return;}if(data.climateFutureJob){status('Preparing Climate Future projections and resilience analysis…');if(activeTab==='weather-atlas')$('atlas-status').textContent='Preparing Climate Future projections and resilience analysis…';if(progress)progressView(progress,55,'science','Preparing Climate Future','Awaiting the selected-location CMIP6 and ERA5 retrieval, climate-zone migration and outage resilience calculations.','Climate Future · server progress not reported');await pollClimateFuture(data,n,uid,own.signal,progress);if(n!==epoch||own.signal.aborted||getAuth()?.uid!==uid)return;}if(progress)progressView(progress,90,'render','Preparing dashboard and report','Applying the completed results to your dashboard and PDF.','Results received');apply(data);rememberUnitEdition(data,editionKey,editionUnit);if(data.dashboard?.climateFutureStatus?.status==='unavailable')status('Weather study ready; Climate Future projections unavailable.');if(activeTab==='weather-atlas'){if(stayOnAtlas)$('atlas-status').textContent=data.dashboard?.climateFutureStatus?.status==='unavailable'?'Weather study ready; Climate Future projections unavailable.':'Weather study ready. Download the climate report or view the analysis.';else switchTab('climate');}if(progress)progressView(progress,100,'render','Analysis complete',data.dashboard?.climateFutureStatus?.status==='unavailable'?'Your study is ready with Climate Future marked unavailable.':'Your study is ready in the workspace.','Complete');}catch(e){if(n===epoch){const message=e.name==='AbortError'?'Analysis canceled.':e.message;status(message);if(quiet&&study?.originalWorkspace){const dto=study.originalWorkspace;selection.parameter=dto.selection.parameter;selection.series=dto.selection.series;$('parameterSelect').value=selection.parameter;syncParameterControls();for(const [id,key] of [['downloadSelectedCSV','selected'],['downloadBinCSV','bins']])if($(id))$(id).disabled=!dto.exports?.[key];}if(activeTab==='weather-atlas')$('atlas-status').textContent=message;else if(activeTab==='windrose'&&$('windrose-chart')&&study)showWindUnavailable($('windrose-chart'),study,'The requested period could not be analyzed: '+message);}}finally{if(n===epoch){endLoadingProgress();controller=null;$('loading').style.display='none';}}}
function invalidatePreviousStudy(){
 unitEditions.clear();study=null;for(const c of charts.values())c.destroy();charts.clear();frame?.remove();frame=null;
 stopPDFProgress();setPDFProgress(0,'',false);
 for(const [id,html] of originalPanels)if($(id))replaceWorkspacePanel($(id),html);
 if($('weatherFileInfo'))$('weatherFileInfo').textContent='Weather File: Awaiting verified analysis';
 for(const id of ['downloadSelectedCSV','downloadAllCSV','downloadBinCSV','downloadEngineeringCSV','downloadPDFReport','parameterSelect','histogramParameterSelect','viewClimateResults'])if($(id)){$(id).disabled=true;if(id.startsWith('download')&&id!=='downloadPDFReport')$(id).onclick=null;}
}
function choose(file,station=null,isPublic=false,stayOnAtlas=false){if(!file||!file.size||file.size>30*1024*1024||!/\.(epw|zip)$/i.test(file.name)){status('Select a nonempty EPW or ZIP, up to 30 MiB.');return;}epoch++;controller?.abort();invalidatePreviousStudy();selectedStation=station;selectedFile=file;publicWeather=isPublic;settings={};status(file.name+' selected.');if(stayOnAtlas&&activeTab!=='weather-atlas')switchTab('weather-atlas');void analyze({stayOnAtlas});}
async function loadSample(){
 const user=getAuth(),n=++epoch,uid=user?.uid,requestedUnit=unit;if(!uid)return;try{
 const r=await fetch('../'+sample);if(!r.ok)throw Error('Sample unavailable');const file=new File([await r.blob()],sample,{type:'application/octet-stream'});
 if(n!==epoch||getAuth()?.uid!==uid)return;if(selectedFile?.name!==sample||!publicWeather)unitEditions.clear();selectedStation=null;selectedFile=file;publicWeather=true;
 const m=await fetch('original-sample/manifest.json').then(x=>{if(!x.ok)throw Error('Reference results unavailable');return x.json();});
 const item=m.units[requestedUnit];if(!item||!Array.isArray(item.chunks)||item.chunks.length>200)throw Error('Reference results invalid');
 const chunks=await Promise.all(item.chunks.map(name=>{if(!/^(SI|IP)-\d+\.b64$/.test(name))throw Error('Invalid reference path');return fetch('original-sample/'+name).then(x=>{if(!x.ok)throw Error('Reference results unavailable');return x.text();});}));const raw=Uint8Array.from(atob(chunks.join('')),c=>c.charCodeAt(0));const bytes=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==item.sha256)throw Error('Reference results failed integrity check');
 if(n!==epoch||getAuth()?.uid!==uid||selectedFile!==file||unit!==requestedUnit)return;
 const data=JSON.parse(new TextDecoder().decode(bytes));Object.assign(selection,data.originalWorkspace.selection);apply(data);rememberUnitEdition(data,unitEditionKey(),requestedUnit);switchTab('climate');status('Vancouver Harbour · original private-engine reference study. No analysis allowance used.');
 }catch(e){if(n===epoch){switchTab('weather-atlas');status('Vancouver reference study unavailable: '+e.message+'. Select a weather station or upload an EPW.');}}
}
window.kqAtlasBenchmark=()=>{const q=study?.dashboard?.station,b=window.KQReportMaps?.reportBenchmark(study,q);return b?{station:q,benchmarking:b}:null;};
window.kqBeginAtlasLoad=()=>++epoch;
window.kqCancelAtlasLoad=()=>{epoch++;controller?.abort();controller=null;};
window.kqAcceptAtlasWeather=(file,name,request,provenance)=>{if(request!==epoch)return;choose(file,provenance?.selectedStation||null,!provenance?.localImport);};window.kqAtlasSample=loadSample;
const originalPanels=new Map();
window.kqReleaseSession=()=>{unitEditions.clear();endLoadingProgress();epoch++;controller?.abort();controller=null;selectedFile=null;selectedStation=null;publicWeather=false;study=null;stopPDFProgress();setPDFProgress(0,'',false);settings={};for(const c of charts.values())c.destroy();charts.clear();frame?.remove();frame=null;window.KQAtlas?.close();for(const [id,html] of originalPanels)if($(id))replaceWorkspacePanel($(id),html);if($('weatherFileInfo'))$('weatherFileInfo').textContent='Weather File: Not Loaded';if($('fileInput'))$('fileInput').value='';if($('epw-paste-text'))$('epw-paste-text').value='';status('');for(const id of ['downloadSelectedCSV','downloadAllCSV','downloadBinCSV','downloadEngineeringCSV','downloadPDFReport']){if($(id)){$(id).disabled=true;if(id!=='downloadPDFReport')$(id).onclick=null;}}$('loading').style.display='none';$('parameterSelect').disabled=true;$('histogramParameterSelect').disabled=true;$('viewClimateResults').disabled=true;switchTab('weather-atlas');};
window.addEventListener('kq-theme-change',()=>{if(study?.originalWorkspace)draw();});
document.addEventListener('DOMContentLoaded',()=>{document.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&b.textContent.trim()==='View complete engineering evidence'){switchTab('advanced');$('advanced').scrollIntoView({block:'start',behavior:'smooth'});status('Complete engineering evidence opened.');}});for(const id of ['verified-summary','timeseries','histogram','psychro','climate','hdd-cdd','advanced','water','daylighting','heatmaps','windrose'])if($(id))originalPanels.set(id,initialPanelHTML($(id)));for(const t of document.querySelectorAll('.tabs .tab'))t.onclick=()=>switchTab(t.dataset.tab);$('fileInput').onchange=()=>{const file=$('fileInput').files[0];if(file)choose(file,null,false,true);$('fileInput').value='';};const drop=$('weather-drop');drop.ondragover=e=>{e.preventDefault();drop.classList.add('is-dragging');if(e.dataTransfer)e.dataTransfer.dropEffect='copy';};drop.ondragleave=e=>{if(!drop.contains(e.relatedTarget))drop.classList.remove('is-dragging');};drop.ondrop=e=>{e.preventDefault();drop.classList.remove('is-dragging');const files=e.dataTransfer?.files;if(files?.length!==1){status('Drop one EPW or single-station ZIP at a time.');return;}choose(files[0],null,false,true);};$('epw-paste-run').onclick=()=>choose(new File([$('epw-paste-text').value],'pasted-weather.epw'),null,false,true);$('viewClimateResults').onclick=()=>switchTab('climate');$('parameterSelect').onchange=()=>{selection.parameter=$('parameterSelect').value;syncParameterControls();changeSeriesView();};$('histogramParameterSelect').onchange=()=>{$('parameterSelect').value=$('histogramParameterSelect').value;$('parameterSelect').onchange();};$('kq-cancel-analysis').onclick=()=>{if(!controller)return;endLoadingProgress();controller.abort();status('Analysis canceled.');if(activeTab==='weather-atlas')$('atlas-status').textContent='Analysis canceled.';$('loading').style.display='none';};$('downloadAllCSV').onclick=()=>{const data=study?.originalWorkspace?.exports?.all;if(data)downloadCSVFile(data.content,data.filename);};$('downloadPDFReport').onclick=()=>{
 if(!study||controller||$('downloadPDFReport').disabled)return;
 const snapshot=study,kind=$('pdfReportType')?.value||'brief',report=snapshot[kind],btn=$('downloadPDFReport');
 if(typeof report!=='string'||!report){status('Selected report unavailable. Reanalyze the weather file.');return;}
 btn.disabled=true;const wantPhoto=Boolean($('pdfCoverPhoto')?.checked),uid=getAuth()?.uid,ctl=new AbortController(),job=startPDFProgress(snapshot,wantPhoto);
 frame?.remove();frame=document.createElement('iframe');const pdfFrame=frame;
 pdfFrame.sandbox='allow-same-origin allow-modals';pdfFrame.title='Climate report print preview';pdfFrame.style.cssText='position:fixed;width:800px;height:1050px;left:-10000px;top:0;border:0;pointer-events:none';
 const active=()=>frame===pdfFrame&&study===snapshot&&getAuth()?.uid===uid&&!ctl.signal.aborted;
 let loadTimer=setTimeout(()=>{if(!active())return;ctl.abort();stopPDFProgress();setPDFProgress(0,'Report preview did not load. Try again.');btn.disabled=false;pdfFrame.remove();frame=null;},10000);
 pdfFrame.onload=async()=>{
 clearTimeout(loadTimer);pdfFrame.onload=null;if(!active())return;
 try{
 const hasMaps=Boolean(window.KQReportMaps?.normalizeLocation(pdfFrame.contentDocument,snapshot));
 const deadline=performance.now()+PDF_PHOTO_WAIT;
 const [n,cover]=await Promise.all([boundedReportMaps(pdfFrame,snapshot,hasMaps),window.KQReportCover?.prepare(pdfFrame,snapshot,{photo:wantPhoto,signal:ctl.signal,active:()=>active()&&performance.now()<deadline,waitMs:wantPhoto?PDF_PHOTO_WAIT:0})]);
 if(!active())return;stopPDFProgress();setPDFProgress(95,'Finalizing report…');
 const message=wantPhoto&&!cover?.photo?'Report ready without photograph. '+(cover?.state==='render_failed'?'Selected photograph could not render in the print preview. ':cover?.state==='unavailable'?'No qualifying photograph across available providers. ':'Photo search did not finish within the preparation limit. ')+(window.KQReportCover?.photoDiagnostic(snapshot)||''): 'Report ready'+(cover?.photo?' with verified cover photograph.':'.');
 setPDFProgress(100,message);status(message);
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 if(active())printWeatherReport(pdfFrame,snapshot);
 }catch(e){if(active()){stopPDFProgress();setPDFProgress(0,'Report export failed. Try again.');status('Report export failed: '+e.message);}}
 finally{ctl.abort();if(pdfProgress===job)stopPDFProgress();if(frame===pdfFrame&&study===snapshot)btn.disabled=false;}
 };
 pdfFrame.srcdoc=reportPhotoPolicy(report,wantPhoto);document.body.append(pdfFrame);
 };try{unit=localStorage.getItem('epw-units')==='SI'?'SI':'IP';}catch{}$('siButton').classList.toggle('active',unit==='SI');$('imperialButton').classList.toggle('active',unit==='IP');let tries=0;const attach=()=>{if(!window.firebaseAuth){if(++tries<30)setTimeout(attach,200);return;}window.firebaseAuth.onAuthStateChanged(user=>{if(user&&user.uid!==lastUid){lastUid=user.uid;void loadSample();}else if(!user){lastUid=null;window.kqReleaseSession();}});};attach();});
