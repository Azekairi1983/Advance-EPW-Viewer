/* Build small metadata-only index from the ten published TMYx maps.
 * The provider invites downloading these KML maps for geographic display.
 * No EPW archive, KML, proprietary table or source code is republished.
 * Run manually or as a one-off maintainer build, not on every page visit. */
const fs=require('node:fs'),C=require('../atlas-core');
const base='https://climate.onebuilding.org/sources/';
const names=['Region1_Africa','Region2_Asia','Region2_Region6_Russia','Region3_South_America','Region4_USA','Region4_Canada','Region4_NA_CA_Caribbean','Region5_Southwest_Pacific','Region6_Europe','Region7_Antarctica'].map(x=>x+'_TMYx_EPW_Processing_locations.kml');
(async()=>{const rows=[],catalogues=[];
 for(const name of names){
  const res=await fetch(base+name,{signal:AbortSignal.timeout(60000),redirect:'error'});if(!res.ok)throw Error(name+' HTTP '+res.status);
  const reader=res.body.getReader();let bytes=0;const chunks=[];try{for(;;){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>32*1024*1024)throw Error('Catalogue too large');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
  const xml=Buffer.concat(chunks).toString('utf8'),records=C.parseKML(xml);const placemarks=(xml.match(/<Placemark(?:\s[^>]*)?>/gi)||[]).length;
  if(!records.length||!placemarks)throw Error(name+' no recognized station links; inspect source format');
  catalogues.push({name,placemarks,records:records.length});console.log(name,placemarks,records.length);
  for(const row of records)rows.push(row);
 }
 const stations=C.merge(rows),counts=C.regionCounts(stations);if(stations.length<15000||counts.slice(1).some(n=>!n))throw Error('Incomplete worldwide TMYx station coverage: '+JSON.stringify(counts));
 const snapshot={version:1,generatedAt:new Date().toISOString(),source:base+'default.html',catalogues,stations:C.toSnapshot(stations)};
 const serialized=JSON.stringify(snapshot);if(Buffer.byteLength(serialized)>24*1024*1024)throw Error('Index too large');
 const roundtrip=C.fromSnapshot(snapshot);if(roundtrip.length!==stations.length)throw Error('Index round-trip mismatch');
 fs.mkdirSync('atlas-data',{recursive:true});fs.writeFileSync('atlas-data/stations.json',serialized+'\n');
 console.log('Station locations:',stations.length,'by region:',counts,'archive links:',stations.reduce((n,s)=>n+s.variants.length,0),'bytes:',Buffer.byteLength(serialized));
})().catch(e=>{console.error(e);process.exitCode=1;});
