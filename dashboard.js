window.klimaUploadId=0;
const scriptLoads=new Map();
function loadScriptOnce(src) {
  if(scriptLoads.has(src))return scriptLoads.get(src);
  const promise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=src;const timer=setTimeout(()=>{script.remove();reject(Error('Chart library timed out. Please retry.'));},30000);script.onload=()=>{clearTimeout(timer);resolve();};script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error('Could not load chart library. Please retry.'));};document.head.append(script);});
  scriptLoads.set(src,promise);promise.catch(()=>scriptLoads.delete(src));return promise;
}
function loadPlotly(){return typeof Plotly!=='undefined'?Promise.resolve():loadScriptOnce('https://cdn.plot.ly/plotly-2.18.0.min.js');}
async function loadLegacyLibraries(){await Promise.all([loadPlotly(),loadScriptOnce('https://cdn.jsdelivr.net/npm/chart.js@4.4.9')]);await loadScriptOnce('https://cdn.jsdelivr.net/npm/chartjs-adapter-date-fns@2.0.0');await loadScriptOnce('https://cdn.jsdelivr.net/npm/chartjs-plugin-zoom@2.0.0');}
function analyzeOffThread(content){
  if(typeof Worker==='undefined')return Promise.resolve().then(()=>KlimaEngine.analyze(content));
  return new Promise((resolve,reject)=>{let worker;try{worker=new Worker('analysis-worker.js?v=2.2');}catch(error){reject(error);return;}worker.onmessage=event=>{worker.terminate();if(event.data.error)reject(Error(event.data.error));else resolve(event.data.result);};worker.onerror=event=>{worker.terminate();reject(Error(event.message||'Worker failed'));};worker.postMessage(content);}).catch(()=>KlimaEngine.analyze(content));
}
async function renderVerifiedSummary(content,request=window.klimaUploadId) {
  const panel = document.getElementById('verified-summary');
  if(typeof Plotly!=='undefined')for(const chart of panel.querySelectorAll('.js-plotly-plot'))Plotly.purge(chart);
  panel.replaceChildren();
  const add = (parent,tag,value) => {const e=document.createElement(tag);e.textContent=value;parent.append(e);return e;};
  add(panel,'h2','Analyzing EPW weather file…');
  let result=await analyzeOffThread(content), mode='Private browser analysis';
  if(['localhost','127.0.0.1'].includes(location.hostname)) {
    try {const response=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'text/plain'},body:content});if(response.ok){result=await response.json();mode='Local backend analysis';}} catch {}
  }
  if(request!==window.klimaUploadId)return result;
  panel.replaceChildren();add(panel,'h2','Climate intelligence · Annual overview');
  add(panel,'p',`${result.location.city}, ${result.location.state} · ${result.annual.hours.toLocaleString()} hours · ${mode}`);
  const fmt=v=>v===null?'Unavailable':v.toLocaleString(undefined,{maximumFractionDigits:1});
  const metrics=[['Mean temperature',result.annual.meanTemperatureC,'°C'],['Annual solar energy',result.annual.solarKWhM2,'kWh/m²'],['Heating degree days',result.annual.hddC,'°C·day'],['Cooling degree days',result.annual.cddC,'°C·day'],['Recorded wet days',result.annual.wetDays,'days'],['Recorded precipitation',result.annual.precipitationMM,'mm']];
  const grid=add(panel,'div','');grid.className='verified-grid';
  for(const [label,value,unit] of metrics){const card=add(grid,'article','');add(card,'small',label);add(card,'strong',`${fmt(value)} ${value===null?'':unit}`);}
  // Immediate lightweight monthly chart; no external plotting library required.
  const preview=add(panel,'div','');preview.style.cssText='background:#f4f8fa;border-radius:10px;padding:12px;margin:12px 0';add(preview,'h3','Monthly temperature trend (°C)');
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 640 180');svg.setAttribute('role','img');svg.setAttribute('aria-label','Monthly mean temperature in degrees Celsius');svg.style.cssText='display:block;width:100%;max-height:220px';preview.append(svg);
  const samples=result.monthly.map(m=>m.meanTemperatureC),valid=samples.filter(Number.isFinite);
  if(valid.length){const lo=Math.floor(Math.min(...valid)/5)*5-5,hi=Math.ceil(Math.max(...valid)/5)*5+5;const y=v=>145-(v-lo)/(hi-lo)*110;const x=i=>45+i*51;const make=(tag,attrs,label)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(label!==undefined)e.textContent=label;svg.append(e);return e;};for(let i=0;i<=4;i++){const t=lo+(hi-lo)*i/4;make('line',{x1:45,x2:606,y1:y(t),y2:y(t),stroke:'#cbd5e1'});make('text',{x:5,y:y(t)+4,'font-size':11,fill:'#475569'},t.toFixed(1));}for(let i=0;i<12;i++){make('text',{x:x(i),y:166,'text-anchor':'middle','font-size':11,fill:'#475569'},['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][i]);if(Number.isFinite(samples[i])){if(i>0&&Number.isFinite(samples[i-1]))make('line',{x1:x(i-1),y1:y(samples[i-1]),x2:x(i),y2:y(samples[i]),stroke:'#087a82','stroke-width':3});const dot=make('circle',{cx:x(i),cy:y(samples[i]),r:4,fill:'#087a82'});const title=document.createElementNS(ns,'title');title.textContent=`${samples[i].toFixed(1)} °C`;dot.append(title);}}}else add(preview,'p','No valid temperature values.');
  const problems=Object.entries(result.missing).map(([k,v])=>`${k}: ${v}`);
  add(panel,'p',problems.length?`Missing or invalid records — ${problems.join('; ')}. Totals requiring complete coverage are withheld.`:'Core hourly fields pass range and calendar checks.');
  for(const warning of result.warnings||[])add(panel,'p',`Data quality: ${warning}`);
  add(panel,'p','Degree-day base: 18.33°C (65°F). Screening metrics, not certified design conditions. Rain totals require hourly accumulation; temperature averages use available samples.');
  const wrap=add(panel,'details','');add(wrap,'summary','Monthly data table');wrap.style.overflowX='auto';const table=add(wrap,'table','');const header=table.insertRow();
  for(const label of ['Month','Hours','Mean °C','Solar kWh/m²','HDD °C·day','CDD °C·day','Wet days'])add(header,'th',label);
  for(const row of result.monthly){const tr=table.insertRow();for(const v of [row.month,row.hours,row.meanTemperatureC,row.solarKWhM2,row.hddC,row.cddC,row.wetDays])add(tr,'td',fmt(v));}
  renderIntelligence(panel,result,add);
  renderClimateCharts(panel,result,add);
  return result;
}

function renderIntelligence(panel,result,add){
  const d=result.intelligence;if(!d)return;
  const box=add(panel,'section','');box.className='insight-panel';add(box,'h2','Climate intelligence briefing');add(box,'p','Evidence-derived observations · Deterministic calculations · Advisory screening, not design certification');
  const fmt=(v,digits=1)=>v===null?'Unavailable':Number(v).toLocaleString(undefined,{maximumFractionDigits:digits});
  const a=result.annual;
  const insights=[];
  if(a.hddC!==null&&a.cddC!==null){const ratio=a.hddC+a.cddC?100*a.hddC/(a.hddC+a.cddC):null;insights.push(`Thermal demand indicator: ${fmt(a.hddC,0)} heating and ${fmt(a.cddC,0)} cooling degree-days at 18.33°C.${ratio===null?' Neither exceeds the selected base.':` Heating represents ${fmt(ratio,0)}% of combined degree-days; this is not an energy consumption forecast.`}`);}
  if(d.comfort.eligible){insights.push(`Outdoor screening: ${fmt(100*d.comfort.mild/d.comfort.eligible)}% of valid hours satisfy 18–28°C and 30–70% RH. ${fmt(d.comfort.hot,0)} hours exceed 28°C; ${fmt(d.comfort.humid,0)} hours exceed 70% RH. These are exposure indicators, not UTCI, SET, or ASHRAE 55 comfort compliance.`);}
  if(d.extremeDays.summer!==null){insights.push(`Recorded extremes: ${d.extremeDays.summer} days above 25°C, ${d.extremeDays.tropicalNights} nights with daily minimum ≥20°C and ${d.extremeDays.frost} frost days. ${d.heatSpells.length} warm spells and ${d.coldSpells.length} cold spells of at least three days relative to this file's 95th/5th daily mean percentiles.`);}
  const sun=result.charts.monthlySolar.map(v=>v[0]);if(sun.every(Number.isFinite)){const max=sun.indexOf(Math.max(...sun));insights.push(`Solar resource: monthly global horizontal energy peaks in ${new Date(2020,max,1).toLocaleString('en',{month:'long'})} at ${fmt(sun[max])} kWh/m². Confirm surface orientation, shading and system performance separately.`);}
  const wind=result.charts.wind[0];if(wind.valid){const dirs=Array.from({length:16},(_,i)=>wind.counts.reduce((s,c)=>s+c[i],0)),i=dirs.indexOf(Math.max(...dirs));insights.push(`Wind exposure: ${fmt(wind.calmPercent)}% calm hours.${dirs[i]>0?` Most frequent directional sector: ${['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'][i]} (${fmt(100*dirs[i]/wind.valid)}% of valid hours).`:''} Assess site obstructions before using for natural ventilation.`);}
  if(!insights.length)insights.push('Insufficient usable observations for an evidence-based climate briefing.');
  const list=add(box,'ul','');for(const item of insights)add(list,'li',item);
  add(box,'p',`Coverage: temperature ${fmt(100*d.coverage.temperature/d.hours)}%, humidity ${fmt(100*d.coverage.humidity/d.hours)}%, sky cover ${fmt(100*d.coverage.sky/d.hours)}%, illuminance ${fmt(100*d.coverage.illuminance/d.hours)}%. Missing observations are excluded, not replaced with zero.`);
  const scenario=add(box,'details','');add(scenario,'summary','Climate sensitivity & envelope screening');add(scenario,'p','User-defined uniform temperature shift, not a climate-model projection. Degree-days use complete daily means; envelope estimates use hourly steady conduction only.');
  const controls=add(scenario,'div','');const number=(parent,label,value,min,max,step)=>{const l=add(parent,'label',label+' '),i=add(l,'input','');i.type='number';i.value=value;i.min=min;i.max=max;i.step=step;return i;};
  const delta=number(controls,'Temperature shift (°C)',2,-10,15,.5),u=number(controls,'U-value (W/m²·K)',.3,0,10,.05),heat=number(controls,'Heating base (°C)',18,-20,40,.5),cool=number(controls,'Cooling base (°C)',24,-20,50,.5),out=add(scenario,'p','');
  const calculate=()=>{if([delta,u,heat,cool].some(i=>i.value===''||!i.checkValidity())){out.textContent='Enter valid scenario inputs.';return;}const s=KlimaEngine.sensitivity(d.dailyMeans,Number(delta.value));const e=a.temperatureSamples===a.hours?KlimaEngine.envelopeScreening(result.charts.temperatureDuration.map(t=>t+Number(delta.value)),Number(u.value),Number(heat.value),Number(cool.value)):null;out.textContent=`Shifted HDD/CDD: ${s?`${fmt(s.hdd,0)} / ${fmt(s.cdd,0)} °C·day`:'Unavailable (incomplete temperature coverage)'}. Envelope conduction proxy: ${e?`${fmt(e.heatingKWhM2)} heating / ${fmt(e.coolingKWhM2)} cooling kWh/m²`:'Unavailable or invalid setpoints'}. Excludes solar gains, ventilation, latent loads, thermal storage and equipment efficiency.`;};
  for(const input of [delta,u,heat,cool])input.addEventListener('input',calculate);calculate();
  const compare=add(box,'details','');add(compare,'summary','Compare two EPW climate locations');add(compare,'p','Select a second weather file to compare annual and monthly conditions. Files stay in your browser.');const file=add(compare,'input','');file.type='file';file.accept='.epw';file.setAttribute('aria-label','Compare with EPW weather file');const report=add(compare,'div','');
  let comparisonRequest=0;file.addEventListener('change',async()=>{const selected=file.files[0];if(!selected)return;const request=++comparisonRequest;report.textContent='Reading comparison file…';try{const content=await readEpwFile(selected),other=await analyzeOffThread(content);if(request!==comparisonRequest||!report.isConnected)return;report.replaceChildren();add(report,'h3',`${result.location.city} versus ${other.location.city}`);const table=add(report,'table','');const head=table.insertRow();for(const t of ['Metric',result.location.city,other.location.city,'Difference B − A'])add(head,'th',t);for(const [label,key] of [['Mean temperature (°C)','meanTemperatureC'],['Solar energy (kWh/m²)','solarKWhM2'],['HDD (°C·day)','hddC'],['CDD (°C·day)','cddC'],['Mean wind (m/s)','meanWindMS'],['Mean RH (%)','meanHumidityPercent']]){const row=table.insertRow();const x=a[key],y=other.annual[key];for(const v of [label,fmt(x),fmt(y),Number.isFinite(x)&&Number.isFinite(y)?fmt(y-x):'Unavailable'])add(row,'td',v);}add(report,'p','Monthly temperature difference (B − A, °C)');const monthly=add(report,'table','');const mhead=monthly.insertRow();for(const t of ['Month','A','B','Δ°C'])add(mhead,'th',t);for(let i=0;i<12;i++){const row=monthly.insertRow(),x=result.monthly[i].meanTemperatureC,y=other.monthly[i].meanTemperatureC;for(const v of [i+1,fmt(x),fmt(y),Number.isFinite(x)&&Number.isFinite(y)?fmt(y-x):'Unavailable'])add(row,'td',v);}add(report,'p',`File periods: ${a.hours} versus ${other.annual.hours} hours. Totals may differ due to year length; temperature means use valid samples.`);}catch(error){if(request===comparisonRequest)report.textContent=error.message;}finally{if(request===comparisonRequest)file.value='';}});
}

function renderClimateCharts(panel,result,add) {
  const chartData=result.charts;
  if(!chartData)return;
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const compass=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  add(panel,'h2','Climate analytics');
  add(panel,'p','EPW empirical design screening — percentiles are calculated from this file, not multi-year ASHRAE design conditions.');
  const grid=add(panel,'div','');grid.className='verified-grid';
  const design=chartData.design;
  for(const [label,p] of [['Heating 99.6%','0.004'],['Heating 99%','0.01'],['Cooling 2%','0.98'],['Cooling 1%','0.99'],['Cooling 0.4%','0.996']]) {
    const card=add(grid,'article','');add(card,'small',label);add(card,'strong',design?`${design[p].toFixed(1)} °C / ${(design[p]*1.8+32).toFixed(1)} °F`:'Unavailable');
  }
  if(chartData.peak){const stamp=r=>`${months[r.month-1]} ${r.day}, EPW hour ${r.hour} · ${r.dryBulbTemp.toFixed(1)} °C`;add(panel,'p',`Observed extremes: coldest ${stamp(chartData.peak.coldest)}; hottest ${stamp(chartData.peak.hottest)}${result.annual.temperatureSamples<result.annual.hours?' (valid samples only)':''}.`);}
  const launch=add(panel,'button','Explore interactive climate charts');
  launch.addEventListener('click',async()=>{launch.disabled=true;launch.textContent='Loading chart library…';try{await loadPlotly();if(!launch.isConnected)return;launch.remove();buildInteractiveCharts(panel,result,add);}catch(error){launch.disabled=false;launch.textContent='Retry interactive climate charts';}});
  add(panel,'p','Charts load only when requested, keeping the overview fast.');
}

function buildInteractiveCharts(panel,result,add){
  const chartData=result.charts;
  const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const compass=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  const controls=add(panel,'div','');controls.style.cssText='display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin:12px 0';
  const dropdown=(label,entries)=>{const field=add(controls,'label',label+' '),select=add(field,'select','');for(const [v,t] of entries){const option=add(select,'option',t);option.value=v;}return select;};
  const view=dropdown('Chart view',[['heat','Hourly heatmap'],['temp','Temperature distributions'],['solar','Solar energy'],['wind','Wind rose'],['extra','Duration, psychrometrics & degree days'],['sky','Sky cover & daylight'],...(result.solarGeometry?[['orientation','Sun path & façade solar']]:[])]);
  const units=dropdown('Chart units',[['SI','SI'],['IP','Imperial']]);
  const parameter=dropdown('Heatmap',[['dryBulbTemp','Temperature'],['relativeHumidity','Relative humidity'],['globalHorizontalRadiation','Solar'],['windSpeed','Wind speed']]);
  const range=dropdown('Heatmap color range',[['robust','2nd–98th percentile'],['full','Full range']]);
  const period=dropdown('Wind period',[['0','Annual'],...months.map((m,i)=>[String(i+1),m])]);
  const figure=add(panel,'div','');figure.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:12px';
  const makePlot=()=>{const e=add(figure,'div','');e.style.cssText='min-width:0;min-height:350px;border:1px solid #e2e8f0;border-radius:8px';return e;};
  const heat=makePlot();heat.style.gridColumn='1 / -1';const box=makePlot(),diurnal=makePlot(),solar=makePlot(),wind=makePlot(),duration=makePlot(),psy=makePlot(),degree=makePlot(),skyPlot=makePlot(),daylightPlot=makePlot(),sunPath=makePlot(),facade=makePlot();
  const windNote=add(panel,'p','');
  const config={responsive:true,displaylogo:false,toImageButtonOptions:{format:'svg'}};
  const layout=(title,y)=>({title:{text:title,font:{size:15}},font:{family:'system-ui',size:11},height:355,margin:{l:60,r:25,t:45,b:55},paper_bgcolor:'#fff',plot_bgcolor:'#fff',yaxis:{title:y,gridcolor:'#e2e8f0'},xaxis:{gridcolor:'#e2e8f0'},legend:{orientation:'h',y:-.23}});
  const convert=(v,kind)=>v===null?null:units.value==='SI'?v:kind==='temperature'?v*1.8+32:kind==='solar'?v*.316998:kind==='wind'?v*2.236936:v;
  const tempUnit=()=>units.value==='SI'?'°C':'°F';
  function drawHeat(){const p=parameter.value,h=chartData.heatmaps[p],kind=p==='dryBulbTemp'?'temperature':p==='globalHorizontalRadiation'?'solar':p==='windSpeed'?'wind':'humidity';const unit=kind==='temperature'?tempUnit():kind==='solar'?(units.value==='SI'?'Wh/m²':'Btu/ft²'):kind==='wind'?(units.value==='SI'?'m/s':'mph'):'%';const z=h.z.map(row=>row.map(v=>convert(v,kind)));const trace={type:'heatmap',x:chartData.labels,y:Array.from({length:24},(_,i)=>i+1),z,colorscale:kind==='temperature'?'RdBu':'Viridis',reversescale:kind==='temperature',connectgaps:false,colorbar:{title:unit},hovertemplate:'Date %{x}<br>EPW hour %{y}<br>%{z:.1f} '+unit+'<extra></extra>'};if(range.value==='robust'&&h.low!==null&&h.high>h.low){trace.zmin=convert(h.low,kind);trace.zmax=convert(h.high,kind);}const l=layout('Hourly climate heatmap','EPW hour (1–24)');l.xaxis={title:'Month / day',tickmode:'array',tickvals:months.map((_,i)=>`${String(i+1).padStart(2,'0')}-01`),ticktext:months};Plotly.react(heat,[trace],l,config);}
  function drawTemperature(){const d=chartData.temperatureDistributions;Plotly.react(box,[{type:'box',x:months,q1:d.map(v=>convert(v.p25,'temperature')),median:d.map(v=>convert(v.median,'temperature')),q3:d.map(v=>convert(v.p75,'temperature')),lowerfence:d.map(v=>convert(v.p02,'temperature')),upperfence:d.map(v=>convert(v.p98,'temperature')),name:'P2–P98 whiskers',marker:{color:'#0b7285'}}],layout('Monthly temperature distribution',tempUnit()),config);Plotly.react(diurnal,months.map((m,i)=>({type:'scatter',mode:'lines',name:m,x:Array.from({length:24},(_,h)=>h+1),y:chartData.diurnal[i].map(v=>convert(v,'temperature'))})),layout('Monthly mean diurnal profiles',tempUnit()),config);}
  function drawSolar(){Plotly.react(solar,['Global horizontal','Direct normal','Diffuse horizontal'].map((name,i)=>({type:'bar',name,x:months,y:chartData.monthlySolar.map(v=>convert(v[i],'solar'))})),{...layout('Monthly solar energy',units.value==='SI'?'kWh/m²':'kBtu/ft²'),barmode:'group'},config);}
  function drawWind(){const stats=chartData.wind[Number(period.value)],theta=compass.map((_,i)=>i*22.5),speedUnit=units.value==='SI'?'m/s':'mph';const label=v=>convert(v,'wind').toFixed(1);const traces=stats.percentages.map((r,i)=>({type:'barpolar',r,theta,width:theta.map(()=>22.5),name:i===stats.bounds.length-1?`≥${label(stats.bounds[i])} ${speedUnit}`:`${label(stats.bounds[i])}–${label(stats.bounds[i+1])} ${speedUnit}`,hovertemplate:'%{r:.2f}%<extra>%{fullData.name}</extra>'}));const l=layout('Wind rose · share of valid hours','');l.barmode='stack';l.polar={angularaxis:{direction:'clockwise',rotation:90,tickmode:'array',tickvals:theta,ticktext:compass},radialaxis:{ticksuffix:'%',rangemode:'tozero'}};Plotly.react(wind,traces,l,config);windNote.textContent=`Wind period: ${period.options[period.selectedIndex].text}. Calm (<0.5 m/s): ${stats.calmPercent===null?'unavailable':stats.calmPercent.toFixed(1)+'%'}. Valid hours ${stats.valid.toLocaleString()}; excluded ${stats.missing.toLocaleString()}. Calm hours are not plotted as a direction.`;}
  function drawExtra(){const t=chartData.temperatureDuration;const d=layout('Temperature duration curve',tempUnit());d.xaxis={title:'Ranked valid hourly samples'};Plotly.react(duration,[{type:'scatter',mode:'lines',x:t.map((_,i)=>i+1),y:t.map(v=>convert(v,'temperature')),line:{color:'#b44d35'}}],d,config);const ps=chartData.psychrometric;const l=layout('Psychrometric distribution (station pressure)','g water/kg dry air');l.xaxis={title:`Dry bulb (${tempUnit()})`};Plotly.react(psy,[{type:'scattergl',mode:'markers',x:ps.map(r=>convert(r.temperature,'temperature')),y:ps.map(r=>r.humidityRatio),marker:{size:3,opacity:.25,color:'#087a91'}}],l,config);const k=units.value==='SI'?1:1.8;Plotly.react(degree,[{type:'bar',name:'HDD',x:months,y:result.monthly.map(r=>r.hddC===null?null:r.hddC*k),marker:{color:'#457bcd'}},{type:'bar',name:'CDD',x:months,y:result.monthly.map(r=>r.cddC===null?null:r.cddC*k),marker:{color:'#d16b3f'}}],{...layout('Monthly degree days · base 65°F / 18.33°C',units.value==='SI'?'°C·day':'°F·day'),barmode:'group'},config);}
  function drawSky(){const data=result.intelligence;Plotly.react(skyPlot,[{type:'bar',name:'Total sky cover',x:months,y:data.sky.map(v=>v.totalCoverPercent)},{type:'bar',name:'Opaque sky cover',x:months,y:data.sky.map(v=>v.opaqueCoverPercent)}],{...layout('Monthly sky cover · valid samples','% cover'),barmode:'group'},config);Plotly.react(daylightPlot,[{type:'bar',name:'Outdoor illuminance ≥10,000 lux',x:months,y:data.daylight.map(v=>v.samples?v.hoursAbove10000Lux:null)}],layout('Measured bright outdoor hours · not indoor daylight','Hours'),config);}
  function drawOrientation(){const g=result.solarGeometry;if(!g)return;const l=layout('Seasonal sun path · geometric approximation','Solar altitude (°)');l.xaxis={title:'Local standard time (hours)',range:[0,24]};Plotly.react(sunPath,g.paths.map(p=>({type:'scatter',mode:'lines+markers',x:p.hour,y:p.altitude,customdata:p.azimuth,name:p.date,hovertemplate:'Altitude %{y:.1f}°<br>Azimuth %{customdata:.1f}°<extra>%{fullData.name}</extra>'})),l,config);Plotly.react(facade,g.orientation.map((name,i)=>({type:'bar',name,x:months,y:g.monthly.map(m=>m.kwh?convert(m.kwh[i],'solar'):null)})),{...layout('Vertical façade solar · isotropic sky, albedo 0.2',units.value==='SI'?'kWh/m²':'kBtu/ft²'),barmode:'group'},config);}
  const groups={heat:[heat],temp:[box,diurnal],solar:[solar],wind:[wind],extra:[duration,psy,degree],sky:[skyPlot,daylightPlot],orientation:[sunPath,facade]};
  const draw={heat:drawHeat,temp:drawTemperature,solar:drawSolar,wind:drawWind,extra:drawExtra,sky:drawSky,orientation:drawOrientation};
  function activate(){for(const [key,plots] of Object.entries(groups))for(const plot of plots){if(key!==view.value){if(plot.data)Plotly.purge(plot);plot.style.display='none';}else plot.style.display='block';}windNote.style.display=view.value==='wind'?'block':'none';parameter.parentElement.hidden=view.value!=='heat';range.parentElement.hidden=view.value!=='heat';period.parentElement.hidden=view.value!=='wind';draw[view.value]();}
  view.addEventListener('change',activate);units.addEventListener('change',()=>draw[view.value]());parameter.addEventListener('change',drawHeat);range.addEventListener('change',drawHeat);period.addEventListener('change',drawWind);
  activate();
  add(panel,'p','Heatmap colors optionally clip at the 2nd and 98th percentiles; hover values remain unchanged. The box plot uses percentile whiskers rather than conventional Tukey fences. Solar components use different receiving planes and are not additive. Vertical façade estimates use approximate midpoint geometry and isotropic diffuse radiation; no obstructions, shading, or anisotropic sky model.');
}
