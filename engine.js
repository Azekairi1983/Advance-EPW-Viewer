(function (root, factory) {
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.KlimaEngine = engine;
})(globalThis, function () {
  const fields = {
    dryBulbTemp: [6, -70, 70], dewPointTemp: [7, -70, 70], relativeHumidity: [8, 0, 100],
    atmosphericPressure: [9, 31000, 120000], globalHorizontalRadiation: [13, 0, 9998],
    directNormalRadiation: [14, 0, 9998], diffuseHorizontalRadiation: [15, 0, 9998],
    windDirection: [20, 0, 360], windSpeed: [21, 0, 40],
    liquidPrecipitationDepth: [33, 0, 998], liquidPrecipitationQuantity: [34, 0, 98]
  };
  const supplementaryFields={globalIlluminance:[16,0,999899],directIlluminance:[17,0,999899],diffuseIlluminance:[18,0,999899],totalSkyCover:[22,0,10],opaqueSkyCover:[23,0,10],extraterrestrialHorizontal:[10,0,9998],extraterrestrialDirectNormal:[11,0,9998],horizontalInfrared:[12,0,9998],zenithLuminance:[19,0,9998],visibility:[24,0,9998],ceilingHeight:[25,0,77776],precipitableWater:[28,0,998],snowDepth:[30,0,998],daysSinceSnow:[31,0,98],albedo:[32,0,1]};
  function parse(content) {
    const lines = content.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
    const header = lines[0]?.split(',');
    if (header?.[0].toUpperCase() !== 'LOCATION' || header.length < 10) throw Error('Invalid EPW LOCATION header.');
    const rows = lines.slice(8).map(line => line.split(','));
    if (![8760, 8784].includes(rows.length)) throw Error('Expected a complete hourly EPW year (8760 or 8784 records).');
    const calendar = [31, rows.length === 8784 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const missing = {};
    const data = [];
    let index = 0;
    for (let month = 1; month <= 12; month++) for (let day = 1; day <= calendar[month - 1]; day++) for (let hour = 1; hour <= 24; hour++) {
      const row = rows[index++];
      if (row.length < 35 || +row[1] !== month || +row[2] !== day || +row[3] !== hour || row[4].trim()==='' || !Number.isInteger(+row[4]) || +row[4]<0 || +row[4]>60) throw Error(`Invalid or out-of-order hourly record ${index}.`);
      const record = { month, day, hour, year: /^\d{4}$/.test(row[0]) ? Number(row[0]) : null };
      for (const [key, [column, min, max]] of Object.entries(fields)) {
        const v = row[column].trim() === '' ? NaN : Number(row[column]);
        record[key] = Number.isFinite(v) && v >= min && v <= max ? v : null;
        if (record[key] === null) missing[key] = (missing[key] || 0) + 1;
      }
      for(const [key,[column,min,max]] of Object.entries(supplementaryFields)){const value=row[column].trim()===''?NaN:Number(row[column]);record[key]=Number.isFinite(value)&&value>=min&&value<=max?value:null;}
      data.push(record);
    }
    const quality={windMonths:[],windAudit:[],snowSuspect:false,flags:[],constantFields:[],screening:{windMinimumCoverage:.95,windZeroShare:.995,snowPositiveHours:720,snowToFreezeRatio:10,visibilityReviewKm:100,visibilityWithholdKm:200,precipitableWaterReviewMM:80,elevationGapM:150},supplementalReview:{}};
    const flag=(key,reason)=>{quality.flags.push({key,reason});};
    const quarantine=(r,key)=>{if(r[key]!==null){missing[key]=(missing[key]||0)+1;r[key]=null;}};
    for(const r of data){if(Number.isFinite(r.dewPointTemp)&&Number.isFinite(r.dryBulbTemp)&&r.dewPointTemp>r.dryBulbTemp+.5){quarantine(r,'dewPointTemp');quarantine(r,'relativeHumidity');flag('dewPointTemp','Dew point above dry bulb by >0.5°C; paired moisture excluded.');}}
    for(const key of [...Object.keys(fields),...Object.keys(supplementaryFields)]){const v=data.map(r=>r[key]).filter(Number.isFinite);if(v.length&&v.every(x=>x===v[0]))quality.constantFields.push({key,value:v[0],n:v.length});}
    for(const [key,code] of [['visibility',777.7],['daysSinceSnow',88]]){const c=quality.constantFields.find(v=>v.key===key&&v.value===code&&v.n===data.length);if(c){flag(key,'Suspected constant placeholder '+code);for(const r of data)quarantine(r,key);}}
    // EPW dictionary: visibility km (9999 missing), precipitable water mm (999 missing), snow depth cm (999 missing).
    // Review limits are conservative screening rules, not hard physical maxima.
    for(const [key,limit,unit,exclude] of [['visibility',quality.screening.visibilityReviewKm,'km',true],['precipitableWater',quality.screening.precipitableWaterReviewMM,'mm',false]]){
      const col=supplementaryFields[key][0],raw=rows.map(x=>x[col].trim()===''?null:Number(x[col])).filter(v=>Number.isFinite(v)&&v>=0&&v<=supplementaryFields[key][2]);
      const sorted=raw.slice().sort((a,b)=>a-b),suspect=raw.filter(v=>v>limit),n=suspect.length;
      quality.supplementalReview[key]={rawN:raw.length,rawMean:mean(raw),rawP95:quantile(sorted,.95),rawMax:sorted.length?sorted.at(-1):null,reviewLimit:limit,unit,reviewN:n,excludedN:0};
      if(n){const audit=quality.supplementalReview[key];
       if(exclude){for(const r of data)if(Number.isFinite(r[key])&&r[key]>quality.screening.visibilityWithholdKm){quarantine(r,key);audit.excludedN++;}}
       flag(key,n+' / '+raw.length+' source observations exceed the '+limit+' '+unit+' review threshold; raw P95 '+audit.rawP95.toFixed(2)+' '+unit+', raw maximum '+audit.rawMax+' '+unit+'. '+(exclude?audit.excludedN+' observations above '+quality.screening.visibilityWithholdKm+' km withheld from validated statistics; other flagged values retained. Verify provider coding and units.':'Raw observations retained as provisional; verify independent column-water observations and source units. Not rainfall or a design input.'));
      }
    }
    quality.flags=quality.flags.filter((v,i,a)=>a.findIndex(x=>x.key===v.key&&x.reason===v.reason)===i);
    for(let m=1;m<=12;m++){
      const group=data.filter(r=>r.month===m),valid=group.filter(r=>Number.isFinite(r.windSpeed)),zero=valid.filter(r=>r.windSpeed===0).length;
      const raw=rows.filter(r=>+r[1]===m).map(r=>r[21].trim()),blank=raw.filter(v=>v==='').length,sentinel=raw.filter(v=>v!==''&&Number(v)===999).length,invalid=group.length-valid.length-blank-sentinel;
      const withheld=valid.length>=quality.screening.windMinimumCoverage*group.length&&zero/valid.length>=quality.screening.windZeroShare;
      const audit={month:m,hours:group.length,valid:valid.length,zero,nonzero:valid.length-zero,blank,sentinel,invalid,withheld};quality.windAudit.push(audit);
      if(withheld){
        quality.windMonths.push(audit);
        for(const r of group){r.windQuarantined=true;for(const k of ['windSpeed','windDirection']){if(r[k]!==null)missing[k]=(missing[k]||0)+1;r[k]=null;}}
      }
    }
    const snow=data.filter(r=>Number.isFinite(r.snowDepth)),positive=snow.filter(r=>r.snowDepth>0).length,freezing=data.filter(r=>Number.isFinite(r.dryBulbTemp)&&r.dryBulbTemp<0).length,completeT=data.every(r=>Number.isFinite(r.dryBulbTemp));
    const peakSnow=snow.length?snow.reduce((a,b)=>b.snowDepth>a.snowDepth?b:a):null;quality.supplementalReview.snowDepth={rawN:snow.length,rawMax:peakSnow?.snowDepth??null,unit:'cm',peak:peakSnow?{month:peakSnow.month,day:peakSnow.day,hour:peakSnow.hour,year:peakSnow.year}:null};
    if(peakSnow?.snowDepth>0)flag('snowDepth','Maximum recorded ground snow depth '+peakSnow.snowDepth+' cm at month '+peakSnow.month+', day '+peakSnow.day+', HE '+peakSnow.hour+' (source year '+(peakSnow.year??'not stated')+'). Ground snow depth is not fresh snowfall or structural snow load; confirm source observations before design.');
    if(completeT&&positive>=quality.screening.snowPositiveHours&&positive>quality.screening.snowToFreezeRatio*Math.max(1,freezing)){quality.snowSuspect=true;quality.snowRaw={positive,freezing,valid:snow.length};for(const r of data)quarantine(r,'snowDepth');}
    const coordinate=i=>header[i].trim()&&Number.isFinite(Number(header[i]))?Number(header[i]):null;
    return { location: { city: header[1], state: header[2], country: header[3], latitude:coordinate(6),longitude:coordinate(7),timezone:coordinate(8), elevation:coordinate(9), source:header[4], station:header[5] }, data, missing,quality, designHeader:lines[1]||'', comments:lines.slice(5,7) };
  }
  const sum = values => values.reduce((a,b) => a+b,0);
  const values = (rows,key) => rows.map(r=>r[key]).filter(Number.isFinite);
  const mean = v => v.length ? sum(v)/v.length : null;
  const completeSum = (rows,key) => { const v=values(rows,key); return v.length === rows.length ? sum(v) : null; };
  function quantile(sorted,p) {
    if (!sorted.length) return null;
    const rank=(sorted.length-1)*p, lo=Math.floor(rank), hi=Math.ceil(rank);
    return sorted[lo]+(sorted[hi]-sorted[lo])*(rank-lo);
  }
  function distribution(rows,key) {
    const sorted=values(rows,key).sort((a,b)=>a-b);
    const q=p=>quantile(sorted,p);
    return {samples:sorted.length,min:q(0),p02:q(.02),p25:q(.25),median:q(.5),p75:q(.75),p98:q(.98),max:q(1)};
  }
  function pairedStatistics(pairs){
    const valid=pairs.filter(p=>p.every(Number.isFinite));const n=valid.length;if(n<2)return {n,r:null,slope:null,intercept:null,rSquared:null,rmse:null};
    const mx=mean(valid.map(p=>p[0])),my=mean(valid.map(p=>p[1]));let xx=0,yy=0,xy=0;
    for(const [x,y] of valid){xx+=(x-mx)**2;yy+=(y-my)**2;xy+=(x-mx)*(y-my);}
    if(xx===0||yy===0)return {n,r:null,slope:null,intercept:null,rSquared:null,rmse:null};
    const slope=xy/xx,intercept=my-slope*mx,r=Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));return {n,r,slope,intercept,rSquared:r*r,rmse:Math.sqrt(mean(valid.map(([x,y])=>(y-(slope*x+intercept))**2)))};
  }
  function weatherStatistics(rows){
    if(rows.some(r=>r.windQuarantined))rows=rows.map(r=>({...r,windSpeed:null,windDirection:null}));
    const keys=['dryBulbTemp','dewPointTemp','relativeHumidity','globalHorizontalRadiation','windSpeed'];const distributions={};const anomaly={};
    for(const key of keys){const sorted=values(rows,key).sort((a,b)=>a-b);const avg=mean(sorted),std=sorted.length?Math.sqrt(mean(sorted.map(v=>(v-avg)**2))):null;const groups=new Map();for(const row of rows){const group=`${row.month}/${row.hour}`;if(!groups.has(group))groups.set(group,[]);if(Number.isFinite(row[key]))groups.get(group).push(row[key]);}const averages=new Map([...groups].map(([k,v])=>[k,mean(v)]));anomaly[key]=rows.map(row=>Number.isFinite(row[key])?row[key]-averages.get(`${row.month}/${row.hour}`):null);const q=p=>quantile(sorted,p);distributions[key]={n:sorted.length,mean:avg,std,p01:q(.01),p25:q(.25),median:q(.5),p75:q(.75),p99:q(.99),iqr:sorted.length?q(.75)-q(.25):null,lag1:pairedStatistics(rows.slice(1).map((r,i)=>[rows[i][key],r[key]])).r};}
    const relationships=[];for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){const x=keys[i],y=keys[j],raw=pairedStatistics(rows.map(r=>[r[x],r[y]])),adjusted=pairedStatistics(rows.map((_,k)=>[anomaly[x][k],anomaly[y][k]]));relationships.push({x,y,...raw,adjustedR:adjusted.r,adjustedN:adjusted.n});}
    return {distributions,relationships};
  }
  function windFrequency(rows) {
    const bounds=[.5,2,4,6,8,12], counts=Array.from({length:bounds.length},()=>Array(16).fill(0));
    let calm=0,missing=0;
    if(rows.some(r=>r.windQuarantined))return {bounds,counts,percentages:counts.map(row=>row.map(()=>null)),valid:0,missing:rows.length,calm:0,calmPercent:null,withheld:true};
    for(const row of rows) {
      const {windSpeed:s,windDirection:d}=row;
      if(!Number.isFinite(s)){missing++;continue;}
      if(s<bounds[0]){calm++;continue;}
      if(!Number.isFinite(d)){missing++;continue;}
      let b=bounds.findIndex((v,i)=>i>0&&s<v)-1;if(b<0)b=bounds.length-1;
      counts[b][Math.round(d/22.5)%16]++;
    }
    const valid=rows.length-missing;
    const percentages=counts.map(bin=>bin.map(n=>valid?100*n/valid:null));
    return {bounds,counts,percentages,valid,missing,calm,calmPercent:valid?100*calm/valid:null};
  }
  function climateIntelligence(rows){
    const months=Array.from({length:12},(_,i)=>rows.filter(r=>r.month===i+1));
    const temperature=values(rows,'dryBulbTemp');
    const dayGroups=new Map();for(const r of rows){const key=`${r.month}/${r.day}`;if(!dayGroups.has(key))dayGroups.set(key,[]);dayGroups.get(key).push(r);}
    const daily=[...dayGroups].map(([date,d])=>({date,mean:values(d,'dryBulbTemp').length===24?mean(values(d,'dryBulbTemp')):null,min:values(d,'dryBulbTemp').length===24?Math.min(...values(d,'dryBulbTemp')):null,max:values(d,'dryBulbTemp').length===24?Math.max(...values(d,'dryBulbTemp')):null}));
    const complete=daily.every(d=>d.mean!==null);
    const dailyMeans=daily.map(d=>d.mean);
    const validDaily=dailyMeans.filter(Number.isFinite).sort((a,b)=>a-b);
    const p95=quantile(validDaily,.95),p05=quantile(validDaily,.05);
    function spells(predicate){const result=[];let group=[];const flush=()=>{if(group.length>=3)result.push({start:group[0].date,end:group.at(-1).date,days:group.length});group=[];};for(const d of daily){if(d.mean!==null&&predicate(d.mean))group.push(d);else flush();}flush();return result;}
    const coverage={temperature:temperature.length,humidity:values(rows,'relativeHumidity').length,sky:values(rows,'totalSkyCover').length,illuminance:values(rows,'globalIlluminance').length};
    const comfortEligible=rows.filter(r=>Number.isFinite(r.dryBulbTemp)&&Number.isFinite(r.relativeHumidity));
    const hours=(predicate)=>comfortEligible.filter(predicate).length;
    const sky=months.map(m=>({samples:values(m,'totalSkyCover').length,totalCoverPercent:mean(values(m,'totalSkyCover').map(v=>v*10)),opaqueCoverPercent:mean(values(m,'opaqueSkyCover').map(v=>v*10))}));
    const daylight=months.map(m=>{const sample=m.filter(r=>Number.isFinite(r.globalIlluminance));return {samples:sample.length,meanLux:mean(sample.map(r=>r.globalIlluminance)),hoursAbove10000Lux:sample.filter(r=>r.globalIlluminance>=10000).length};});
    const monthlyRisk=months.map(m=>{const t=values(m,'dryBulbTemp'),pairs=m.filter(r=>Number.isFinite(r.dryBulbTemp)&&Number.isFinite(r.relativeHumidity)),solarPairs=m.filter(r=>Number.isFinite(r.dryBulbTemp)&&Number.isFinite(r.globalHorizontalRadiation));return {hours:m.length,tempSamples:t.length,pairedSamples:pairs.length,solarSamples:solarPairs.length,heatHours:t.filter(v=>v>35).length,frostHours:t.filter(v=>v<0).length,hotHumidHours:pairs.filter(r=>r.dryBulbTemp>=28&&r.relativeHumidity>=70).length,hotSunnyHours:solarPairs.filter(r=>r.dryBulbTemp>=28&&r.globalHorizontalRadiation>=600).length,heatingDegreeHours:t.length===m.length?sum(t.map(v=>Math.max(0,18.3333333333-v))):null,coolingDegreeHours:t.length===m.length?sum(t.map(v=>Math.max(0,v-18.3333333333))):null};});
    const evidence={hours:rows.length,coverage,dailyMeans,extremeDays:{summer:complete?daily.filter(d=>d.max>25).length:null,tropicalNights:complete?daily.filter(d=>d.min>=20).length:null,frost:complete?daily.filter(d=>d.min<0).length:null},heatSpells:complete?spells(v=>v>p95):null,coldSpells:complete?spells(v=>v<p05):null,dailyMeanP95:complete?p95:null,dailyMeanP05:complete?p05:null,comfort:{eligible:comfortEligible.length,mild:hours(r=>r.dryBulbTemp>=18&&r.dryBulbTemp<=28&&r.relativeHumidity>=30&&r.relativeHumidity<=70),hot:hours(r=>r.dryBulbTemp>28),cold:hours(r=>r.dryBulbTemp<18),humid:hours(r=>r.relativeHumidity>70),other:hours(r=>r.dryBulbTemp>=18&&r.dryBulbTemp<=28&&(r.relativeHumidity<30||r.relativeHumidity>70)),missing:rows.length-comfortEligible.length},sky,daylight,monthlyRisk};
    return evidence;
  }
  function coincidentConditions(rows){
    const complete=values(rows,'dryBulbTemp').length===rows.length;if(!complete)return null;
    const sorted=values(rows,'dryBulbTemp').sort((a,b)=>a-b);
    return [['Heating 99.6%',.004,false],['Heating 99%',.01,false],['Cooling 2%',.98,true],['Cooling 1%',.99,true],['Cooling 0.4%',.996,true]].map(([label,p,upper])=>{const threshold=quantile(sorted,p),selected=rows.filter(r=>upper?r.dryBulbTemp>=threshold:r.dryBulbTemp<=threshold);const metric=key=>{const v=key==='windSpeed'&&selected.some(r=>r.windQuarantined)?[]:values(selected,key);return {value:mean(v),n:v.length};};const ratios=selected.map(r=>humidityRatio(r.dryBulbTemp,r.relativeHumidity,r.atmosphericPressure)).filter(Number.isFinite);return {label,threshold,samples:selected.length,meanDryBulb:metric('dryBulbTemp'),meanDewPoint:metric('dewPointTemp'),meanRH:metric('relativeHumidity'),meanWind:metric('windSpeed'),meanGHI:metric('globalHorizontalRadiation'),meanHumidityRatio:{value:mean(ratios),n:ratios.length},meanWetBulb:sampleMetric(selected.map(wetBulb)),windCohort:windFrequency(selected)};});
  }
  function sensitivity(dailyMeans,delta=0,base=18.3333333333){if(!Number.isFinite(delta)||!Number.isFinite(base)||dailyMeans.some(v=>!Number.isFinite(v)))return null;return {hdd:sum(dailyMeans.map(v=>Math.max(0,base-v-delta))),cdd:sum(dailyMeans.map(v=>Math.max(0,v+delta-base)))};}
  function envelopeScreening(temperatureDuration,u,heatingBase=18,coolingBase=24){if(![u,heatingBase,coolingBase].every(Number.isFinite)||u<0||heatingBase>coolingBase||temperatureDuration.some(v=>!Number.isFinite(v)))return null;return {heatingKWhM2:u*sum(temperatureDuration.map(t=>Math.max(0,heatingBase-t)))/1000,coolingKWhM2:u*sum(temperatureDuration.map(t=>Math.max(0,t-coolingBase)))/1000};}
  // NOAA approximate solar geometry, local standard time and hourly interval midpoint.
  function solarPosition(day,hour,latitude,longitude,timezone,days=365){
    const rad=Math.PI/180,g=2*Math.PI/days*(day-1+(hour-12)/24),lat=latitude*rad;
    const e=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
    const dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
    const h=((hour*60+e+4*longitude-60*timezone)/4-180)*rad;
    const z=Math.acos(Math.max(-1,Math.min(1,Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(h))));
    const az=(Math.atan2(Math.sin(h),Math.cos(h)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))/rad+180+360)%360;
    return {altitude:90-z/rad,azimuth:az};
  }
  function tiltedEnergy(ghi,dni,dhi,altitude,azimuth,tilt,surfaceAzimuth,albedo=.2){
    if(![ghi,dni,dhi,altitude,azimuth,tilt,surfaceAzimuth,albedo].every(Number.isFinite)||ghi<0||dni<0||dhi<0||tilt<0||tilt>180||albedo<0||albedo>1)return null;
    const rad=Math.PI/180,b=tilt*rad,a=altitude*rad;
    const cosine=Math.sin(a)*Math.cos(b)+Math.cos(a)*Math.sin(b)*Math.cos((azimuth-surfaceAzimuth)*rad);
    return (altitude>0?dni*Math.max(0,cosine):0)+dhi*(1+Math.cos(b))/2+albedo*ghi*(1-Math.cos(b))/2;
  }
  function solarGeometry(rows,location){
    const {latitude,longitude,timezone}=location;if(![latitude,longitude,timezone].every(Number.isFinite)||Math.abs(latitude)>90||Math.abs(longitude)>180||Math.abs(timezone)>14)return null;
    const days=rows.length/24,monthly=Array.from({length:12},()=>({samples:0,values:[0,0,0,0]})),paths=[];let day=0;
    const dates=new Set(['3/20','6/21','9/22','12/21']);let currentPath=null;
    for(const r of rows){if(r.hour===1){day++;currentPath=dates.has(`${r.month}/${r.day}`)?{date:`${r.month}/${r.day}`,hour:[],altitude:[],azimuth:[]}:null;if(currentPath)paths.push(currentPath);}
      const pos=solarPosition(day,r.hour-.5,latitude,longitude,timezone,days);
      if(currentPath&&pos.altitude>0){currentPath.hour.push(r.hour-.5);currentPath.altitude.push(pos.altitude);currentPath.azimuth.push(pos.azimuth);}
      const m=monthly[r.month-1];if([r.globalHorizontalRadiation,r.directNormalRadiation,r.diffuseHorizontalRadiation].every(Number.isFinite)){m.samples++;[0,90,180,270].forEach((az,i)=>m.values[i]+=tiltedEnergy(r.globalHorizontalRadiation,r.directNormalRadiation,r.diffuseHorizontalRadiation,pos.altitude,pos.azimuth,90,az)/1000);}}
    return {paths,orientation:['North','East','South','West'],monthly:monthly.map((m,i)=>({samples:m.samples,kwh:m.samples===rows.filter(r=>r.month===i+1).length?m.values:null})),albedo:.2};
  }
  function chartData(rows) {
    const months=Array.from({length:12},(_,i)=>rows.filter(r=>r.month===i+1));
    const temperatures=values(rows,'dryBulbTemp').sort((a,b)=>a-b);
    const design=temperatures.length===rows.length?Object.fromEntries([.004,.01,.02,.98,.99,.996].map(p=>[String(p),quantile(temperatures,p)])):null;
    const fields=['dryBulbTemp','relativeHumidity','globalHorizontalRadiation','windSpeed'];
    const heatmaps={};
    const labels=rows.filter(r=>r.hour===1).map(r=>`${String(r.month).padStart(2,'0')}-${String(r.day).padStart(2,'0')}`);
    for(const key of fields){const d=distribution(rows,key);heatmaps[key]={z:Array.from({length:24},(_,i)=>rows.filter(r=>r.hour===i+1).map(r=>r[key])),low:d.p02,high:d.p98};}
    const psychrometric=rows.map(r=>({temperature:r.dryBulbTemp,humidityRatio:humidityRatio(r.dryBulbTemp,r.relativeHumidity,r.atmosphericPressure)})).filter(r=>r.humidityRatio!==null);
    const validTemperatures=rows.filter(r=>Number.isFinite(r.dryBulbTemp));
    const peak=validTemperatures.length?{coldest:validTemperatures.reduce((a,b)=>a.dryBulbTemp<=b.dryBulbTemp?a:b),hottest:validTemperatures.reduce((a,b)=>a.dryBulbTemp>=b.dryBulbTemp?a:b)}:null;
    return {design,labels,heatmaps,peak,temperatureDuration:temperatures.slice().reverse(),psychrometric,temperatureDistributions:months.map(r=>distribution(r,'dryBulbTemp')),
      diurnal:months.map(month=>Array.from({length:24},(_,i)=>mean(values(month.filter(r=>r.hour===i+1),'dryBulbTemp')))),
      monthlySolar:months.map(month=>['globalHorizontalRadiation','directNormalRadiation','diffuseHorizontalRadiation'].map(key=>{const n=completeSum(month,key);return n===null?null:n/1000;})),
      wind:[windFrequency(rows),...months.map(windFrequency)]};
  }
  // Separate recorded depth from verified hourly accumulation. Zero duration is not one hour.
  function rainAudit(rows){
    const valid=rows.filter(r=>finite(r.liquidPrecipitationDepth)),positive=valid.filter(r=>r.liquidPrecipitationDepth>0);
    const durationUnknown=positive.filter(r=>r.liquidPrecipitationQuantity===0||!finite(r.liquidPrecipitationQuantity)).length;
    const nonHourly=positive.filter(r=>finite(r.liquidPrecipitationQuantity)&&r.liquidPrecipitationQuantity!==0&&r.liquidPrecipitationQuantity!==1).length;
    const complete=valid.length===rows.length,raw=complete?sum(values(rows,'liquidPrecipitationDepth')):null;
    const verified=complete&&durationUnknown===0&&nonHourly===0;
    return {valid:valid.length,positive:positive.length,durationUnknown,nonHourly,raw,verified,provisional:complete&&positive.length>0&&nonHourly===0&&!verified};
  }
  function summarize(rows, base = 18.3333333333) {
    const t = values(rows,'dryBulbTemp');
    const days = new Map();
    for (const r of rows) { const key = `${r.month}-${r.day}`; if (!days.has(key)) days.set(key,[]); days.get(key).push(r); }
    const daily = [...days.values()].filter(d=>d.length===24 && values(d,'dryBulbTemp').length===24);
    const dailyMeans = daily.map(d=>mean(values(d,'dryBulbTemp')));
    const solar = completeSum(rows,'globalHorizontalRadiation');
    const rainInfo=rainAudit(rows),rain=rainInfo.verified;
    return { hours: rows.length, temperatureSamples: t.length, completeDays: daily.length,
      meanTemperatureC: mean(t), minimumTemperatureC: t.length ? Math.min(...t) : null, maximumTemperatureC: t.length ? Math.max(...t) : null,
      meanHumidityPercent: mean(values(rows,'relativeHumidity')), meanWindMS: rows.some(r=>r.windQuarantined)?null:mean(values(rows,'windSpeed')),
      solarKWhM2: solar===null ? null : solar/1000,
      hddC: daily.length===days.size ? sum(dailyMeans.map(t=>Math.max(0,base-t))) : null,
      cddC: daily.length===days.size ? sum(dailyMeans.map(t=>Math.max(0,t-base))) : null,
      hotDays: daily.length===days.size ? daily.filter(d=>d.some(r=>r.dryBulbTemp>35)).length : null,
      frostDays: daily.length===days.size ? daily.filter(d=>d.some(r=>r.dryBulbTemp<0)).length : null,
      precipitationMM: rain ? rainInfo.raw : null, precipitationRawMM:rainInfo.raw, precipitationAudit:rainInfo,
      wetDays: rain ? [...days.values()].filter(d=>d.some(r=>r.liquidPrecipitationDepth>0)).length : null };
  }
  function supplementalStudy(rows) {
    const keys=['atmosphericPressure','extraterrestrialHorizontal','extraterrestrialDirectNormal','horizontalInfrared','globalIlluminance','directIlluminance','diffuseIlluminance','zenithLuminance','totalSkyCover','opaqueSkyCover','visibility','ceilingHeight','precipitableWater','snowDepth','daysSinceSnow','albedo'];
    const fields=Object.fromEntries(keys.map(key=>{const sorted=values(rows,key).sort((a,b)=>a-b);return [key,{n:sorted.length,mean:mean(sorted),p05:quantile(sorted,.05),median:quantile(sorted,.5),p95:quantile(sorted,.95),max:quantile(sorted,1)}];}));
    for(const [key,code] of [['visibility',777.7],['daysSinceSnow',88]]){const f=fields[key];if(f.n===rows.length&&Math.abs(f.mean-code)<1e-6&&f.p05===f.p95){f.suspectedPlaceholder=true;f.rawN=f.n;f.rawValue=code;f.n=0;for(const k of ['mean','p05','median','p95','max'])f[k]=null;}}
    const dew=rows.filter(r=>Number.isFinite(r.dryBulbTemp)&&Number.isFinite(r.dewPointTemp)&&r.dewPointTemp<=r.dryBulbTemp+.5);
    const mild=rows.some(r=>r.windQuarantined)?[]:rows.filter(r=>Number.isFinite(r.dryBulbTemp)&&Number.isFinite(r.relativeHumidity)&&Number.isFinite(r.windSpeed));
    const pairs=rows.filter(r=>Number.isFinite(r.dryBulbTemp)&&Number.isFinite(r.relativeHumidity)&&Number.isFinite(r.atmosphericPressure));
    const enthalpy=pairs.map(r=>{const w=humidityRatio(r.dryBulbTemp,r.relativeHumidity,r.atmosphericPressure);return w===null?null:1.006*r.dryBulbTemp+w/1000*(2501+1.86*r.dryBulbTemp);}).filter(Number.isFinite).sort((a,b)=>a-b);
    return {fields,dewPointSpread:{n:dew.length,within2C:dew.filter(r=>r.dryBulbTemp-r.dewPointTemp<=2).length},ventilationScreen:{n:mild.length,hours:mild.length?mild.filter(r=>r.dryBulbTemp>=18&&r.dryBulbTemp<=26&&r.relativeHumidity>=30&&r.relativeHumidity<=70&&r.windSpeed>=.5&&r.windSpeed<=6).length:null},enthalpy:{n:enthalpy.length,p05:quantile(enthalpy,.05),median:quantile(enthalpy,.5),p95:quantile(enthalpy,.95)}};
  }
  const finite=Number.isFinite;
  function sampleMetric(v){const a=v.filter(finite);return {value:mean(a),n:a.length};}
  // ASHRAE Fundamentals 2017 Ch. 1 eqs. 5, 6, 12, 33, 35; SI, thermodynamic wet bulb.
  function saturationPa(t){
    const k=t+273.15;
    return Math.exp(t<=.01?-5674.5359/k+6.3925247-.009677843*k+.00000062215701*k*k+2.0747825e-9*k**3-9.484024e-13*k**4+4.1635019*Math.log(k):-5800.2206/k+1.3914993-.048640239*k+.000041764768*k*k-1.4452093e-8*k**3+6.5459673*Math.log(k));
  }
  function wetBulb(r){
    const t=r.dryBulbTemp,rh=r.relativeHumidity,p=r.atmosphericPressure;
    if(![t,rh,p].every(finite)||t<-100||t>100||rh<0||rh>100||p<=0)return null;
    const vapor=rh/100*saturationPa(t);
    if(vapor>=p||saturationPa(t)>=p)return null;
    const w=.621945*vapor/(p-vapor);
    const at=b=>{const s=saturationPa(b),ws=.621945*s/(p-s);return b>=0?((2501-2.326*b)*ws-1.006*(t-b))/(2501+1.86*t-4.186*b):((2830-.24*b)*ws-1.006*(t-b))/(2830+1.86*t-2.1*b);};
    let lo=-100,hi=t;for(let j=0;j<45;j++){const mid=(lo+hi)/2;if(at(mid)>w)hi=mid;else lo=mid;}return (lo+hi)/2;
  }
  // One calendar-day night-purge screen; temperature-only and moisture-qualified counts remain distinct.
  function nightCooling(samples,p){
    const days=new Map();for(const x of samples){const k=x.month+'/'+x.day;if(!days.has(k))days.set(k,[]);days.get(k).push(x);}
    let dryHours=0,moistHours=0,dryDays=0,moistDays=0,validDays=0,moistureDays=0,nightHours=0,moistureHours=0;
    for(const a of days.values()){
      if(a.length!==24||!a.every(x=>finite(x.t)))continue;
      validDays++;
      const night=a.filter(x=>x.hour<=6||x.hour>=22),valid=night.filter(x=>finite(x.dp)&&finite(x.h));
      nightHours+=night.length;moistureHours+=valid.length;
      if(valid.length===night.length)moistureDays++;
      if(Math.max(...a.map(x=>x.t))<=p.nightWarmC)continue;
      const dry=night.filter(x=>x.t>=p.nightCoolingMinC&&x.t<=p.nightCoolingMaxC);
      const moist=dry.filter(x=>finite(x.dp)&&finite(x.h)&&x.dp<=p.ventMaxDewC&&x.h<=p.economizerMaxEnthalpy);
      dryHours+=dry.length;moistHours+=moist.length;if(dry.length)dryDays++;if(moist.length)moistDays++;
    }
    const complete=validDays===days.size,moistComplete=complete&&moistureDays===days.size;
    return {dryHours:complete?dryHours:null,dryDays:complete?dryDays:null,moistHours:moistComplete?moistHours:null,moistDays:moistComplete?moistDays:null,validDays,moistureDays,totalDays:days.size,nightHours,moistureHours};
  }
  function windChill(t,s){if(![t,s].every(finite)||t>0||s<0)return null;const v=s*3.6;if(v<5)return t+(-1.59+.1345*t)*v/5;return 13.12+.6215*t-11.37*v**.16+.3965*t*v**.16;}
  function zones(h18,c10,hAshrae=h18){
    if(!finite(h18))return {ashrae:null,necb:null};
    const ashrae=!finite(hAshrae)?null:hAshrae>7000?'8':hAshrae>5000?'7':hAshrae>4000?'6':!finite(c10)?null:c10>6000?'0':c10>5000?'1':c10>3500?'2':hAshrae>3000?'5':hAshrae>2000?'4':'3';
    const necb=h18>=7000?'8':h18>=6000?'7B':h18>=5000?'7A':h18>=4000?'6':h18>=3000?'5':'4';
    return {ashrae,necb};
  }
  const DEFAULT_LIMITS={hrvFrostC:-5,heatPumpBackupC:-15,economizerMinC:5,economizerMaxC:18,economizerMaxEnthalpy:45,nightCoolingMinC:12,nightCoolingMaxC:20,nightWarmC:26,pvEfficiency:.15,indoorHeatC:21,indoorCoolC:24,indoorRH:50,heatRecoveryEfficiency:.7,towerApproachC:3,hxApproachC:2,chwsC:7,chwrC:13,evapEfficiency:.7,indirectEvapEfficiency:.65,evapMaxSupplyDewC:16,evapMaxSupplyW:12,evapMinimumHours:24,indirectMinDropC:2,ventMinC:18,ventMaxC:26,ventMaxDewC:16,ventMinWind:.5,ventMaxWind:6,envelopeU:.3,windowU:1.6,insideFilmR:.13,windowSHGC:.35,roofCollectionEfficiency:.8};
  // EnergyPlus Engineering Reference: direct adiabatic saturation (constant WB),
  // indirect sensible exchange at unchanged primary humidity ratio. Outdoor air
  // is the secondary inlet assumption; no return-air or wet-coil performance claimed.
  function evaporativeOutlet(r,eff,indirect=false){
    if(![r.t,r.wb,r.w,r.p,eff].every(finite)||r.p<=0||r.w<0||r.wb<0||r.wb>r.t+1e-7||eff<0||eff>1)return null;
    const t=r.t-eff*Math.max(0,r.t-r.wb),wi=r.w/1000,sw=saturationPa(r.wb);
    if(sw>=r.p)return null;
    const ws=.621945*sw/(r.p-sw);
    // Invert the ASHRAE liquid-water thermodynamic WB relation at leaving DB.
    const at=db=>((2501-2.326*r.wb)*ws-1.006*(db-r.wb))/(2501+1.86*db-4.186*r.wb);
    // Use the WB-consistent moisture increment to preserve the engine's existing inlet W.
    const w=indirect?wi:wi+Math.max(0,at(t)-at(r.t));
    const vapor=r.p*w/(.621945+w),sat=saturationPa(t);
    if(!finite(w)||w<0||vapor>sat*1.005)return null;
    // A small consistency tolerance accommodates existing inlet humidity-ratio approximation.
    const boundedW=Math.min(w,.621945*sat/(r.p-sat)),vp=r.p*boundedW/(.621945+boundedW);
    let lo=-100,hi=t;for(let j=0;j<40;j++){const mid=(lo+hi)/2;if(saturationPa(mid)>vp)hi=mid;else lo=mid;}
    return {t,w:boundedW*1000,dp:vp>0?(lo+hi)/2:-100,addedW:(boundedW-wi)*1000,drop:r.t-t};
  }
  function evaporativeScreen(samples,p,indirect=false){
    const efficiency=indirect?p.indirectEvapEfficiency:p.evapEfficiency;
    if(![efficiency,p.evapMaxSupplyDewC,p.evapMaxSupplyW,p.evapMinimumHours,p.indirectMinDropC,p.indoorCoolC].every(finite)||efficiency<0||efficiency>1||p.evapMaxSupplyW<0||p.evapMinimumHours<1||p.indirectMinDropC<0)throw Error('Invalid evaporative screening limits.');
    const result={n:0,eligible:0,temperatureOnly:0,humidityRejected:0,dewRejected:0,ratioRejected:0,passed:0,precool:0,precoolMoist:0,missing:0,freezingExcluded:0,leaving:{t:null,w:null,dp:null},addedWaterGPerKg:null};let sumT=0,sumW=0,sumDP=0,sumWater=0;
    for(const r of samples){
      if(![r.t,r.wb,r.w,r.p].every(finite)){result.missing++;continue;}
      if(r.wb<0){result.n++;result.freezingExcluded++;continue;}
      const x=evaporativeOutlet(r,efficiency,indirect);if(!x){result.missing++;continue;}
      result.n++;
      if(r.t<=p.indoorCoolC)continue;result.eligible++;
      const dew=x.dp<=p.evapMaxSupplyDewC,ratio=x.w<=p.evapMaxSupplyW,moist=dew&&ratio;
      if(indirect&&x.drop>=p.indirectMinDropC){result.precool++;if(moist)result.precoolMoist++;}
      if(x.t>p.indoorCoolC)continue;result.temperatureOnly++;
      if(!dew)result.dewRejected++;if(!ratio)result.ratioRejected++;
      if(!moist){result.humidityRejected++;continue;}
      result.passed++;sumT+=x.t;sumW+=x.w;sumDP+=x.dp;sumWater+=Math.max(0,x.addedW);
    }
    const complete=result.missing===0,qualified=complete?result.passed:null;
    return {...result,hours:qualified,temperatureOnly:complete?result.temperatureOnly:null,humidityRejected:complete?result.humidityRejected:null,dewRejected:complete?result.dewRejected:null,ratioRejected:complete?result.ratioRejected:null,precool:complete?result.precool:null,precoolMoist:complete?result.precoolMoist:null,leaving:complete&&result.passed?{t:sumT/result.passed,w:sumW/result.passed,dp:sumDP/result.passed}:result.leaving,addedWaterGPerKg:complete&&result.passed?sumWater/result.passed:null,status:!complete?'Unavailable — incomplete psychrometric coverage':qualified>=p.evapMinimumHours?'Conditional opportunity':!indirect&&result.humidityRejected>0?'Not suitable: adds moisture under selected limits':indirect?'Insufficient standalone cooling; check pre-cooling separately':'Insufficient qualified cooling hours'};
  }
  function economizerScreen(samples,p){
    const a=samples.filter(r=>finite(r.t)&&finite(r.h)),below=a.filter(r=>r.t<p.economizerMinC).length,above=a.filter(r=>r.t>p.economizerMaxC).length,inside=a.filter(r=>r.t>=p.economizerMinC&&r.t<=p.economizerMaxC),enthalpyRejected=inside.filter(r=>r.h>p.economizerMaxEnthalpy).length;
    return {n:a.length,hours:a.length?inside.length-enthalpyRejected:null,below,above,enthalpyRejected,enthalpyAbove:a.filter(r=>r.h>p.economizerMaxEnthalpy).length,missing:samples.length-a.length};
  }
  function systemExposure(samples,limits={}){
    const p={...DEFAULT_LIMITS,...limits},metric=(eligible,predicate)=>{const a=samples.filter(eligible);return {n:a.length,hours:a.length?a.filter(predicate).length:null};};
    const temp=r=>finite(r.t);
    return {limits:p,frost:metric(temp,r=>r.t<p.hrvFrostC),backup:metric(temp,r=>r.t<p.heatPumpBackupC),economizer:economizerScreen(samples,p),night:metric(r=>temp(r)&&(r.hour<=6||r.hour>=22),r=>r.t>=p.nightCoolingMinC&&r.t<=p.nightCoolingMaxC),nightScreen:nightCooling(samples,p)};
  }
  function exposureStudy(rows,dailyMeans){
    const t=values(rows,'dryBulbTemp'),n=t.length,complete=n===rows.length;
    let longest=0,run=0,crossings=0,adjacent=0,prev=null;
    for(const row of rows){const x=row.dryBulbTemp;if(finite(x)&&x<0){run++;longest=Math.max(longest,run);}else run=0;if(finite(prev)&&finite(x)){adjacent++;if((prev<0)!==(x<0))crossings++;}prev=x;}
    const daily=Array.from({length:rows.length/24},(_,i)=>rows.slice(i*24,i*24+24).map(r=>r.dryBulbTemp)).filter(d=>d.every(finite)),swing=daily.map(d=>Math.max(...d)-Math.min(...d));
    const h18=sensitivity(dailyMeans,0,18)?.hdd??null,hAshrae=sensitivity(dailyMeans,0)?.hdd??null,c10=sensitivity(dailyMeans,0,10)?.cdd??null,shift=sensitivity(dailyMeans,2),shift18=sensitivity(dailyMeans,2,18);
    const coldThreshold=complete?quantile([...t].sort((a,b)=>a-b),.01):null,cold=finite(coldThreshold)?rows.filter(r=>r.dryBulbTemp<=coldThreshold):[],wind=windFrequency(cold);
    const samples=rows.map(r=>{const w=humidityRatio(r.dryBulbTemp,r.relativeHumidity,r.atmosphericPressure);return {t:r.dryBulbTemp,h:finite(w)?1.006*r.dryBulbTemp+w/1000*(2501+1.86*r.dryBulbTemp):null,hour:r.hour,month:r.month,day:r.day,w,p:r.atmosphericPressure,dp:r.dewPointTemp,wb:wetBulb(r),wind:r.windSpeed,dir:r.windDirection,windQuarantined:!!r.windQuarantined,snow:r.snowDepth,ghi:r.globalHorizontalRadiation};});
    const bins=Array.from({length:24},()=>Array.from({length:12},()=>[]));for(const row of rows)if(finite(row.dryBulbTemp))bins[row.hour-1][row.month-1].push(row.dryBulbTemp);const monthHour=bins.map(hours=>hours.map(sampleMetric));
    const snow=Array.from({length:12},(_,i)=>{const a=values(rows.filter(r=>r.month===i+1),'snowDepth');return {n:a.length,mean:mean(a),max:a.length?Math.max(...a):null,snowHours:a.length?a.filter(v=>v>0).length:null};});
    const solar=completeSum(rows,'globalHorizontalRadiation');
    return {n,complete,thresholds:[0,-15,-25,-30].map(c=>({c,hours:n?t.filter(v=>v<c).length:null,n})),longestColdRun:n?longest:null,freezeThawDays:daily.length?daily.filter(d=>Math.min(...d)<0&&Math.max(...d)>=0).length:null,completeDays:daily.length,crossings,adjacent,meanDailySwing:mean(swing),h18,hAshrae,c10,zones:zones(h18,c10,hAshrae),shift,shiftZones:zones(shift18?.hdd??null,sensitivity(dailyMeans,2,10)?.cdd??null,shift?.hdd??null),coldThreshold,coldWind:{n:cold.length,speed:sampleMetric(cold.some(r=>r.windQuarantined)?[]:values(cold,'windSpeed')),frequency:wind,chill:sampleMetric(cold.some(r=>r.windQuarantined)?[]:cold.map(r=>windChill(r.dryBulbTemp,r.windSpeed)))},snow,monthHour,samples,solarResource:solar===null?null:solar/1000,solarRegression:pairedStatistics(rows.map(r=>[r.globalHorizontalRadiation,r.dryBulbTemp]))};
  }
  // Normalized outdoor-air analysis: fixed 1 kg/s dry-air flow, no building load assumed.
  // One shared hourly kernel: normalized thermal power per kg/s dry air.
  // Humidity ratio is g/kg, temperatures are Celsius, pressure is Pa.
  function outdoorAirComponents(r,p){
    if(!r||![r.t,r.w,r.p,p.indoorHeatC,p.indoorCoolC,p.indoorRH].every(finite)||r.w<0||r.p<=0||p.indoorHeatC>p.indoorCoolC||p.indoorRH<0||p.indoorRH>100)return null;
    const wh=humidityRatio(p.indoorHeatC,p.indoorRH,r.p),wc=humidityRatio(p.indoorCoolC,p.indoorRH,r.p);
    if(![wh,wc].every(finite))return null;
    const cp=1.006+1.86*r.w/1000;
    const heating=Math.max(0,p.indoorHeatC-r.t)*cp,cooling=Math.max(0,r.t-p.indoorCoolC)*cp,latent=Math.max(0,r.w-wc)*2.501;
    return {heating,cooling,latent,humidification:Math.max(0,wh-r.w)*3.6,combinedCooling:cooling+latent};
  }
  function operationsStudy(samples,limits={}){
    const p={...DEFAULT_LIMITS,...limits},N=samples.length,metric=(valid,test)=>{const a=samples.filter(valid);return {n:a.length,hours:a.length?a.filter(test).length:null};};
    const monthly=Array.from({length:12},()=>({n:0,sensibleHeat:0,sensibleCool:0,latent:0,humidification:0,recovery:0}));
    const total={n:0,sensibleHeat:0,sensibleCool:0,latent:0,humidification:0,recovery:0,peakHeat:null,peakCool:null,peakLatent:null};const coolingRecords=[];
    for(const r of samples){const q=outdoorAirComponents(r,p);if(!q)continue;const {heating,cooling,latent,humidification}=q,recovery=heating*p.heatRecoveryEfficiency;
      const m=monthly[r.month-1];for(const x of [total,m]){x.n++;x.sensibleHeat+=heating;x.sensibleCool+=cooling;x.latent+=latent;x.humidification+=humidification;x.recovery+=recovery;}
      coolingRecords.push({index:coolingRecords.length,month:r.month,day:r.day,hour:r.hour,t:r.t,dp:r.dp,w:r.w,combined:q.combinedCooling});
      total.peakHeat=Math.max(total.peakHeat??0,heating);total.peakCool=Math.max(total.peakCool??0,cooling);total.peakLatent=Math.max(total.peakLatent??0,latent);
    }
    const complete=total.n===N;
    const ranked=[...coolingRecords].sort((a,b)=>b.combined-a.combined),first=ranked[0],second=ranked[1],gap=first&&second&&first.combined>0?100*(first.combined-second.combined)/first.combined:null;
    const prev=first&&coolingRecords[first.index-1],next=first&&coolingRecords[first.index+1];const peakAudit=complete&&first?{peak:first,withoutPeak:second??null,gapPercent:gap,neighborDewJumpC:[prev,next].filter(x=>x&&finite(x.dp)&&finite(first.dp)).map(x=>Math.abs(x.dp-first.dp)),review:gap>=10||[prev,next].some(x=>x&&finite(x.dp)&&finite(first.dp)&&Math.abs(x.dp-first.dp)>=5)}:null;
    // Candidate conditions are exclusive for full versus partial waterside cooling.
    const wb=r=>finite(r.wb),t=r=>finite(r.t),air=r=>[r.t,r.dp,r.wind].every(finite),approach=p.towerApproachC+p.hxApproachC;
    const liquidTower=r=>wb(r)&&t(r)&&r.t>=0&&r.wb>=0;
    const towerFull=metric(liquidTower,r=>r.wb+approach<=p.chwsC),towerPartial=metric(liquidTower,r=>r.wb+approach>p.chwsC&&r.wb+approach<p.chwrC),towerNone=metric(liquidTower,r=>r.wb+approach>=p.chwrC);
    const evap=evaporativeScreen(samples,p),indirectEvap=evaporativeScreen(samples,p,true);
    const ventilation=samples.some(r=>r.windQuarantined)?{n:0,hours:null}:metric(air,r=>r.t>=p.ventMinC&&r.t<=p.ventMaxC&&r.dp<=p.ventMaxDewC&&r.wind>=p.ventMinWind&&r.wind<=p.ventMaxWind);
    const humid=metric(r=>[r.w,r.p].every(finite),r=>r.w>humidityRatio(p.indoorCoolC,p.indoorRH,r.p));
    const dry=metric(r=>[r.w,r.p].every(finite),r=>r.w<humidityRatio(p.indoorHeatC,p.indoorRH,r.p));
    const run=(valid,test)=>{let max=0,len=0,events=0,n=0;for(const r of samples){if(valid(r)){n++;if(test(r)){if(!len)events++;len++;max=Math.max(max,len);}else len=0;}else len=0;}return {n,events:n?events:null,max:n?max:null};};
    return {limits:p,n:total.n,annual:complete?total:null,peakAudit,peaks:total.n?{heat:total.peakHeat,cool:total.peakCool,latent:total.peakLatent}:null,monthly:monthly.map((m,i)=>m.n===samples.filter(r=>r.month===i+1).length?m:{n:m.n,sensibleHeat:null,sensibleCool:null,latent:null,humidification:null,recovery:null}),towerFull,towerPartial,towerNone,evap,indirectEvap,ventilation,humid,dry,backupRun:run(t,r=>r.t<p.heatPumpBackupC),frostRun:run(t,r=>r.t<p.hrvFrostC)};
  }
  function persistenceStudy(rows){
    const get=r=>r.dryBulbTemp,groups=new Map();for(const r of rows){if(!finite(get(r)))continue;const key=r.month+'/'+r.hour;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(get(r));}
    const av=new Map([...groups].map(([k,a])=>[k,mean(a)])),anomaly=rows.map(r=>finite(get(r))?get(r)-av.get(r.month+'/'+r.hour):null);
    const lags=[1,6,12,24,48,72,168].map(lag=>{const pairs=anomaly.slice(lag).map((v,i)=>[anomaly[i],v]);const q=pairedStatistics(pairs);return {lag,n:q.n,r:q.r};});
    const spell=(test)=>{let runs=[],start=null,prev=false,boundary=true;for(let i=0;i<rows.length;i++){const t=get(rows[i]);if(finite(t)&&test(t)){if(start===null){start=i;boundary=i===0||!finite(get(rows[i-1]));}prev=true;}else{if(prev){runs.push({hours:i-start,censored:boundary||!finite(t),start:start});}start=null;prev=false;}}if(start!==null)runs.push({hours:rows.length-start,censored:true,start});const complete=runs.filter(x=>!x.censored).map(x=>x.hours).sort((a,b)=>a-b),max=runs.length?runs.reduce((a,b)=>a.hours>=b.hours?a:b):null;return {n:runs.length,complete:complete.length,p90:quantile(complete,.9),max:max?.hours??0,start:max?{month:rows[max.start].month,day:rows[max.start].day,hour:rows[max.start].hour}:null};};
    const transition=(threshold)=>{let n=0,both=0;for(let i=1;i<rows.length;i++){const a=get(rows[i-1]),b=get(rows[i]);if(finite(a)&&finite(b)&&a<threshold){n++;if(b<threshold)both++;}}return {n,p:n?100*both/n:null};};
    return {lags,cold:spell(t=>t<0),hot:spell(t=>t>28),freezeTransition:transition(0)};
  }
  function solarOptions(rows,location,vertical=false){
    const {latitude,longitude,timezone}=location;if(![latitude,longitude,timezone].every(finite)||Math.abs(latitude)>90||Math.abs(longitude)>180||Math.abs(timezone)>14)return null;
    const equator=latitude>=0?180:0,options=(vertical?[{name:'North vertical',tilt:90,az:0},{name:'East vertical',tilt:90,az:90},{name:'South vertical',tilt:90,az:180},{name:'West vertical',tilt:90,az:270}]:[{name:'Horizontal',tilt:0,az:equator},{name:'Equator-facing 30°',tilt:30,az:equator},{name:'Latitude tilt',tilt:Math.abs(latitude),az:equator},{name:'East 30°',tilt:30,az:90},{name:'West 30°',tilt:30,az:270},{name:'Pole-facing 30°',tilt:30,az:(equator+180)%360}]).map(o=>({...o,n:0,total:0,cold:0,hot:0,coldN:0,hotN:0,tempN:0}));
    let day=0;for(const r of rows){if(r.hour===1)day++;if(![r.globalHorizontalRadiation,r.directNormalRadiation,r.diffuseHorizontalRadiation].every(finite))continue;
      const pos=solarPosition(day,r.hour-.5,latitude,longitude,timezone,rows.length/24);
      for(const o of options){const v=o.tilt===0?r.globalHorizontalRadiation/1000:tiltedEnergy(r.globalHorizontalRadiation,r.directNormalRadiation,r.diffuseHorizontalRadiation,pos.altitude,pos.azimuth,o.tilt,o.az,.2)/1000;if(!finite(v))continue;o.n++;o.total+=v;if(finite(r.dryBulbTemp)){o.tempN++;if(r.dryBulbTemp<18.3333333333){o.cold+=v;o.coldN++;}if(r.dryBulbTemp>24){o.hot+=v;o.hotN++;}}}
    }
    return options.map(o=>({...o,total:o.n===rows.length?o.total:null,cold:o.n===rows.length&&o.tempN===rows.length?o.cold:null,hot:o.n===rows.length&&o.tempN===rows.length?o.hot:null}));
  }
  function predesignStudy(rows,location){
    const daily=Array.from({length:rows.length/24},(_,i)=>rows.slice(i*24,i*24+24));
    const temperatures=values(rows,'dryBulbTemp'),validDays=daily.filter(d=>d.every(r=>finite(r.dryBulbTemp)));
    const freezeIndex=validDays.length===daily.length?sum(validDays.map(d=>Math.max(0,-mean(values(d,'dryBulbTemp'))))):null;
    const rainInfo=rainAudit(rows),rainValid=rainInfo.verified&&rainInfo.positive>0;
    const occupied=rows.filter(r=>r.hour>=9&&r.hour<=18),lux=occupied.filter(r=>finite(r.globalIlluminance)),snow=rows.filter(r=>finite(r.snowDepth));
    const nightDays=daily.filter(d=>d.every(r=>finite(r.dryBulbTemp)));
    const nightCandidates=nightDays.filter(d=>Math.max(...d.map(r=>r.dryBulbTemp))>26&&d.some(r=>(r.hour<=6||r.hour>=22)&&r.dryBulbTemp>=12&&r.dryBulbTemp<=20)).length;
    const rainPairs=rainValid&&!rows.some(r=>r.windQuarantined)?rows.filter(r=>r.liquidPrecipitationDepth>0&&finite(r.windSpeed)&&finite(r.windDirection)):[];
    const dir=Array(16).fill(0);for(const r of rainPairs)dir[Math.round(r.windDirection/22.5)%16]+=r.liquidPrecipitationDepth*r.windSpeed;
    
    const designSamples=rows.map(r=>({t:r.dryBulbTemp,dp:r.dewPointTemp,p:r.atmosphericPressure,w:humidityRatio(r.dryBulbTemp,r.relativeHumidity,r.atmosphericPressure),month:r.month,hour:r.hour}));
    return {freezeIndex,temperatureN:temperatures.length,completeDays:validDays.length,rain:rainValid?rainInfo.raw:null,rainAudit:rainInfo,rainHours:rainValid?rows.filter(r=>r.liquidPrecipitationDepth>0).length:null,rainWind:{n:rainPairs.length,weights:dir},snowHours:snow.length?snow.filter(r=>r.snowDepth>0).length:null,snowN:snow.length,brightHours:lux.length?lux.filter(r=>r.globalIlluminance>=10000).length:null,brightN:lux.length,nightCandidates:nightDays.length?nightCandidates:null,nightN:nightDays.length,samples:designSamples};
  }
  function envelopePredesign(data,limits={}){
    const p={...DEFAULT_LIMITS,...limits},a=data.samples,n=a.filter(r=>finite(r.t)).length,complete=n===a.length;
    const surface=(u)=>{let heat=0,cool=0,peak=0,cond=0,valid=0,min=null;
      for(const r of a){if(!finite(r.t))continue;
        const q=u*Math.max(0,p.indoorHeatC-r.t);heat+=q/1000;cool+=u*Math.max(0,r.t-p.indoorCoolC)/1000;peak=Math.max(peak,q);
        const ts=p.indoorHeatC-u*p.insideFilmR*(p.indoorHeatC-r.t);
        const rh=p.indoorRH/100,alpha=Math.log(rh)+17.67*p.indoorHeatC/(p.indoorHeatC+243.5),dp=243.5*alpha/(17.67-alpha);
        if(finite(ts)&&finite(dp)&&rh>0&&u*p.insideFilmR<=1){valid++;min=min===null?ts:Math.min(min,ts);if(ts<dp)cond++;}
      }return {heat:complete?heat:null,cool:complete?cool:null,peak:n?peak:null,cond:valid?cond:null,n:valid,min};};
    let condensate=0,moistN=0;for(const r of a){if(![r.w,r.p].every(finite))continue;const wc=humidityRatio(p.indoorCoolC,p.indoorRH,r.p);if(!finite(wc))continue;moistN++;condensate+=Math.max(0,r.w-wc)*3.6;}
    return {wall:surface(p.envelopeU),window:surface(p.windowU),n,condensate:moistN===a.length?condensate:null,moistN,roofYield:finite(data.rain)?data.rain*p.roofCollectionEfficiency:null,roofYieldProvisional:data.rainAudit?.provisional?data.rainAudit.raw*p.roofCollectionEfficiency:null};
  }
function fullFieldAudit(rows){
 const N=rows.length, keys=[...Object.keys(fields),...Object.keys(supplementaryFields)];
 return keys.map(key=>{
  const v=values(rows,key).sort((a,b)=>a-b),n=v.length,constant=n>0&&v[0]===v.at(-1),monthly=Array.from({length:12},(_,i)=>rows.filter(r=>r.month===i+1&&Number.isFinite(r[key])).length);
  if(key==='windDirection'){const moving=rows.filter(r=>Number.isFinite(r.windDirection)&&Number.isFinite(r.windSpeed)&&r.windSpeed>=.5),x=mean(moving.map(r=>Math.cos(r.windDirection*Math.PI/180))),y=mean(moving.map(r=>Math.sin(r.windDirection*Math.PI/180))),R=moving.length?Math.hypot(x,y):null;return {key,n,missing:N-n,constant,monthly,circular:true,mean:R>1e-6?(Math.atan2(y,x)*180/Math.PI+360)%360:null,resultant:R,movingN:moving.length};}
  const med=quantile(v,.5),mad=n?quantile(v.map(x=>Math.abs(x-med)).sort((a,b)=>a-b),.5):null,iqr=n?quantile(v,.75)-quantile(v,.25):null,high=mad>0?v.filter(x=>Math.abs(x-med)/(1.4826*mad)>4.5).length:null,cor=key==='dryBulbTemp'?{r:null,n}:pairedStatistics(rows.map(r=>[r.dryBulbTemp,r[key]]));
  return {key,n,missing:N-n,constant,monthly,mean:mean(v),median:med,p05:quantile(v,.05),p95:quantile(v,.95),mad,iqr,robustFlags:high,temperatureR:cor.r,pairedN:cor.n};
 });
}
  function analyze(content) {
    const {location,data,missing,quality,designHeader,comments} = parse(content);
    const fieldLabel={visibility:'Visibility',daysSinceSnow:'Days since last snowfall',dewPointTemp:'Dew point',relativeHumidity:'Relative humidity'};const warnings=quality.flags.map(q=>(fieldLabel[q.key]||q.key)+': '+q.reason);
    for(const q of quality.windMonths)warnings.push('Wind month '+q.month+': '+q.zero+' of '+q.valid+' raw valid speeds are exactly zero; '+q.nonzero+' nonzero. Suspected source anomaly (≥99.5% exact zero, ≥95% coverage); wind results for affected periods withheld pending station verification.');
    if(quality.snowSuspect)warnings.push('Snow depth withheld: '+quality.snowRaw.positive+' positive-depth hours versus '+quality.snowRaw.freezing+' freezing-air hours. Screening anomaly, not proof of invalid snow; verify station snow observations.');
    // Advisory pressure-altitude consistency check, not an elevation correction.
    const stationPressure=data.map(r=>r.atmosphericPressure).filter(Number.isFinite).sort((a,b)=>a-b);
    if(stationPressure.length&&Number.isFinite(location.elevation)){
      const median=quantile(stationPressure,.5),implied=(1-Math.pow(median/101325,1/5.25588))/2.25577e-5,gap=Math.abs(implied-location.elevation);
      quality.elevationPressureReview={medianPressurePa:median,headerElevationM:location.elevation,standardAtmosphereAltitudeM:implied,gapM:gap,reviewLimitM:quality.screening.elevationGapM,review:gap>quality.screening.elevationGapM};
      if(quality.elevationPressureReview.review)warnings.push('Station elevation and pressure disagree: header elevation '+Math.round(location.elevation)+' m; median pressure '+(median/1000).toFixed(1)+' kPa corresponds to approximately '+Math.round(implied)+' m under the standard atmosphere. Weather variability can affect this comparison. Verify station metadata and pressure; values retained.');
    }
    const dewAboveDry=data.filter(r=>r.dewPointTemp!==null&&r.dryBulbTemp!==null&&r.dewPointTemp>r.dryBulbTemp+.5).length;
    if(dewAboveDry)warnings.push(`${dewAboveDry} hours have dew point more than 0.5°C above dry bulb; inspect source observations.`);
    const rainInfo=rainAudit(data);if(rainInfo.provisional)warnings.push('Recorded precipitation depth sum '+rainInfo.raw.toFixed(1)+' mm; '+rainInfo.durationUnknown+' positive records have unknown accumulation duration. Provisional only; intensity, event timing and wind-driven rainfall withheld.');
    if(data.every(r=>r.liquidPrecipitationDepth===0))warnings.push('All precipitation depths are recorded as zero; this may indicate unavailable precipitation observations, not a dry climate.');
    const intelligence=climateIntelligence(data),supplemental=supplementalStudy(data);for(const flag of quality.flags){const c=quality.constantFields.find(x=>x.key===flag.key);if(c&&supplemental.fields[c.key]&&/placeholder/i.test(flag.reason||flag.message||JSON.stringify(flag))){Object.assign(supplemental.fields[c.key],{suspectedPlaceholder:true,rawValue:c.value,rawN:c.n});}}for(const [k,v] of Object.entries(supplemental.fields))if(v.suspectedPlaceholder&&!quality.flags.some(q=>q.key===k))warnings.push((fieldLabel[k]||k)+': constant '+v.rawValue+' in '+v.rawN+' records; suspected placeholder. Verify provider source data.');
    return { version: '1.9.1', location, missing, quality, designHeader, comments, warnings, annual: summarize(data), monthly: Array.from({length:12},(_,i)=>({month:i+1,...summarize(data.filter(r=>r.month===i+1))})), charts:chartData(data), intelligence, solarGeometry:solarGeometry(data,location),statistics:weatherStatistics(data),fieldAudit:fullFieldAudit(data),coincident:coincidentConditions(data), supplemental, persistence:persistenceStudy(data), predesign:predesignStudy(data,location), solarOptions:solarOptions(data,location),verticalSolarOptions:solarOptions(data,location,true), exposure:exposureStudy(data,intelligence.dailyMeans) };
  }
  // Steady-state cooling tower water/solids balance. Heat rejection and fraction
  // transferred by evaporation must be supplied; no EPW-only plant sizing.
  function towerWaterBalance(rejectedKWh,evaporativeFraction,cycles,driftL=0,latentKJkg=2450){
    if(![rejectedKWh,evaporativeFraction,cycles,driftL,latentKJkg].every(finite)||rejectedKWh<0||evaporativeFraction<0||evaporativeFraction>1||cycles<=1||driftL<0||latentKJkg<=0)return null;
    const evaporation=rejectedKWh*3600*evaporativeFraction/latentKJkg; // water density ~1 kg/L
    const blowdown=Math.max(0,evaporation/(cycles-1)-driftL),makeup=evaporation+blowdown+driftL;
    return {evaporation,drift:driftL,blowdown,makeup,achievedCycles:blowdown+driftL>0?makeup/(blowdown+driftL):null,cyclesLimitedByDrift:driftL>evaporation/(cycles-1)};
  }
  function humidityRatio(tempC, rh, pressurePa) {
    if (![tempC,rh,pressurePa].every(Number.isFinite) || pressurePa<=0 || rh<0 || rh>100) return null;
    const vapor = rh/100 * 611.2*Math.exp(17.67*tempC/(tempC+243.5));
    return vapor<pressurePa ? 621.945*vapor/(pressurePa-vapor) : null;
  }
  return {parse, analyze, humidityRatio, quantile, windFrequency, sensitivity, envelopeScreening,solarPosition,tiltedEnergy,pairedStatistics,zones,windChill,wetBulb,evaporativeOutlet,evaporativeScreen,economizerScreen,systemExposure,operationsStudy,outdoorAirComponents,persistenceStudy,solarOptions,envelopePredesign,towerWaterBalance,DEFAULT_LIMITS};
});
