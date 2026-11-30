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
      const record = { month, day, hour };
      for (const [key, [column, min, max]] of Object.entries(fields)) {
        const v = row[column].trim() === '' ? NaN : Number(row[column]);
        record[key] = Number.isFinite(v) && v >= min && v <= max ? v : null;
        if (record[key] === null) missing[key] = (missing[key] || 0) + 1;
      }
      data.push(record);
    }
    return { location: { city: header[1], state: header[2], country: header[3] }, data, missing };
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
  function windFrequency(rows) {
    const bounds=[.5,2,4,6,8,12], counts=Array.from({length:bounds.length},()=>Array(16).fill(0));
    let calm=0,missing=0;
    for(const row of rows) {
      const {windSpeed:s,windDirection:d}=row;
      if(!Number.isFinite(s)){missing++;continue;}
      if(s<bounds[0]){calm++;continue;}
      if(!Number.isFinite(d)){missing++;continue;}
      let b=bounds.findIndex((v,i)=>i>0&&s<v)-1;if(b<0)b=bounds.length-1;
      counts[b][Math.round(d/22.5)%16]++;
    }
    const valid=rows.length-missing;
    const percentages=counts.map(bin=>bin.map(n=>valid?100*n/valid:0));
    return {bounds,counts,percentages,valid,missing,calm,calmPercent:valid?100*calm/valid:null};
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
  function summarize(rows, base = 18.3333333333) {
    const t = values(rows,'dryBulbTemp');
    const days = new Map();
    for (const r of rows) { const key = `${r.month}-${r.day}`; if (!days.has(key)) days.set(key,[]); days.get(key).push(r); }
    const daily = [...days.values()].filter(d=>d.length===24 && values(d,'dryBulbTemp').length===24);
    const dailyMeans = daily.map(d=>mean(values(d,'dryBulbTemp')));
    const solar = completeSum(rows,'globalHorizontalRadiation');
    const rain = rows.every(r=>r.liquidPrecipitationDepth!==null && (r.liquidPrecipitationDepth===0 || r.liquidPrecipitationQuantity===1));
    return { hours: rows.length, temperatureSamples: t.length, completeDays: daily.length,
      meanTemperatureC: mean(t), minimumTemperatureC: t.length ? Math.min(...t) : null, maximumTemperatureC: t.length ? Math.max(...t) : null,
      meanHumidityPercent: mean(values(rows,'relativeHumidity')), meanWindMS: mean(values(rows,'windSpeed')),
      solarKWhM2: solar===null ? null : solar/1000,
      hddC: daily.length===days.size ? sum(dailyMeans.map(t=>Math.max(0,base-t))) : null,
      cddC: daily.length===days.size ? sum(dailyMeans.map(t=>Math.max(0,t-base))) : null,
      hotDays: daily.length===days.size ? daily.filter(d=>d.some(r=>r.dryBulbTemp>35)).length : null,
      frostDays: daily.length===days.size ? daily.filter(d=>d.some(r=>r.dryBulbTemp<0)).length : null,
      precipitationMM: rain ? sum(values(rows,'liquidPrecipitationDepth')) : null,
      wetDays: rain ? [...days.values()].filter(d=>d.some(r=>r.liquidPrecipitationDepth>0)).length : null };
  }
  function analyze(content) {
    const {location,data,missing} = parse(content);
    const warnings=[];
    const dewAboveDry=data.filter(r=>r.dewPointTemp!==null&&r.dryBulbTemp!==null&&r.dewPointTemp>r.dryBulbTemp+.5).length;
    if(dewAboveDry)warnings.push(`${dewAboveDry} hours have dew point more than 0.5°C above dry bulb; inspect source observations.`);
    if(data.every(r=>r.liquidPrecipitationDepth===0))warnings.push('All precipitation depths are recorded as zero; this may indicate unavailable precipitation observations, not a dry climate.');
    return { version: '1.1.0', location, missing, warnings, annual: summarize(data), monthly: Array.from({length:12},(_,i)=>({month:i+1,...summarize(data.filter(r=>r.month===i+1))})), charts:chartData(data) };
  }
  function humidityRatio(tempC, rh, pressurePa) {
    if (![tempC,rh,pressurePa].every(Number.isFinite) || pressurePa<=0 || rh<0 || rh>100) return null;
    const vapor = rh/100 * 611.2*Math.exp(17.67*tempC/(tempC+243.5));
    return vapor<pressurePa ? 621.945*vapor/(pressurePa-vapor) : null;
  }
  return {parse, analyze, humidityRatio, quantile, windFrequency};
});
