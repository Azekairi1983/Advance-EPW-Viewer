/* Generated manifest; validate against original files before publishing. */
/* Same-origin, explicitly credited CC0 originals are intentionally bundled. */
(function(root){
'use strict';
const manifest = {
  "schema_version": 1,
  "coverage": "reviewed seed entries only; not a complete EPW catalogue",
  "images": [
    {
      "id": "nemuro-station-jp",
      "station_ids": [
        "474200"
      ],
      "country": "jp",
      "region": "Hokkaido",
      "city": "Nemuro",
      "lat": 43.326926,
      "lon": 145.582731,
      "title": "Nemuro railway station building, Hokkaido, Japan",
      "asset": "nemuro-hokkaido-cc0.jpg",
      "width": 2530,
      "height": 1686,
      "sha256": "e8ac717c505811187563631f9e4ee44a2f5b11f5f7d082e208d90397009c1217",
      "source_url": "https://commons.wikimedia.org/wiki/File:JRH_Nemuro-STA.jpg",
      "attribution_text": "MaedaAkihiko",
      "license": "CC0 1.0",
      "license_url": "https://creativecommons.org/publicdomain/zero/1.0/"
    },
    {
      "id": "smithton-tas-au",
      "station_ids": [
        "959560"
      ],
      "country": "au",
      "region": "Tasmania",
      "city": "Smithton",
      "lat": -40.840384,
      "lon": 145.126014,
      "title": "Emmett Street buildings, Smithton, Tasmania, Australia",
      "asset": "smithton-tas-cc0.jpg",
      "width": 4008,
      "height": 3008,
      "sha256": "0f7df37aaa9772eef2dbf46d0b2ff8c2a4bd0471a2a278f33f51ab25e525fe0f",
      "source_url": "https://commons.wikimedia.org/wiki/File:Emmett_Street,_Smithton_20190722-023.jpg",
      "attribution_text": "Gary Houston",
      "license": "CC0 1.0",
      "license_url": "https://creativecommons.org/publicdomain/zero/1.0/"
    }
  ]
};
const KM=6371.0088,RADIUS_KM=25,CELL=2*Math.sin(RADIUS_KM/(2*KM));
const norm=x=>String(x||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function point(lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;const a=lat*Math.PI/180,b=lon*Math.PI/180;return [Math.cos(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)];}
function distance(a,b){return 2*KM*Math.asin(Math.min(1,Math.hypot(...a.map((x,i)=>x-b[i]))/2));}
function cell(p){return p.map(x=>Math.floor(x/CELL));}
function key(p){return p.join(':');}
function validEntry(p){
 const nonempty=v=>typeof v==='string'&&v.trim().length>0;
 const safeURL=(v,host)=>{if(!nonempty(v))return false;try{const u=new URL(v);return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password&&u.pathname.startsWith('/wiki/File:');}catch{return false;}};
 return Boolean(p&&nonempty(p.id)&&nonempty(p.country)&&/^[a-z]{2}$/.test(p.country)&&nonempty(p.region)&&nonempty(p.city)&&nonempty(p.title)&&point(p.lat,p.lon)&&Array.isArray(p.station_ids)&&p.station_ids.every(x=>typeof x==='string'&&/^\d{6}$/.test(x))&&nonempty(p.asset)&&/^[a-z0-9-]+\.jpg$/.test(p.asset)&&Number.isInteger(p.width)&&Number.isInteger(p.height)&&Math.min(p.width,p.height)>=720&&Math.max(p.width,p.height)>=1200&&p.width/p.height>=0.5&&p.width/p.height<=3&&nonempty(p.sha256)&&/^[a-f0-9]{64}$/.test(p.sha256)&&nonempty(p.attribution_text)&&p.license==='CC0 1.0'&&safeURL(p.source_url,'commons.wikimedia.org')&&p.license_url==='https://creativecommons.org/publicdomain/zero/1.0/');
}
function buildIndex(records){
 const byStation=new Map(),byCell=new Map(),entries=records.filter(validEntry);
 for(const p of entries){for(const id of p.station_ids){const k=p.country+':'+id;if(byStation.has(k))throw Error('Duplicate station mapping '+k);byStation.set(k,p);}
 const k=key(cell(point(p.lat,p.lon)));if(!byCell.has(k))byCell.set(k,[]);byCell.get(k).push(p);}
 return {byStation,byCell,entries};
}
const index=buildIndex(manifest.images);
function lookup(station,code,locality,source){
 const q=point(station?.lat,station?.lon);if(!q||!code||!locality)return [];
 const stationId=String(source||'').match(/\.(\d{6})(?:_|\.)/)?.[1]||'';
 const sameRegion=p=>p.country===code&&norm(p.region)===norm(locality.region);
 const known=index.byStation.get(code+':'+stationId),candidates=[];
 const add=(p,explicit=false)=>{if(!p||!sameRegion(p)||candidates.some(c=>c.id===p.id))return;
  const km=distance(q,point(p.lat,p.lon)),city=norm(p.city)===norm(locality.city);
  // 25 km generic neighborhood. A separately reviewed exact-station regional
  // mapping may extend to 50 km, and is always labeled regional, never local.
  if(km>(explicit?50:RADIUS_KM))return;
  candidates.push({...p,scope:city?'city':km<=10?'local':'region',distanceKm:km});
 };
 add(known,true);const [x,y,z]=cell(q);
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++)for(const p of index.byCell.get(key([x+a,y+b,z+c]))||[])add(p);
 return candidates.sort((a,b)=>({city:0,local:1,region:2}[a.scope]-{city:0,local:1,region:2}[b.scope])||a.distanceKm-b.distanceKm);
}
const api={manifest,validEntry,buildIndex,lookup,point,distance,RADIUS_KM};
if(typeof module==='object'&&module.exports)module.exports=api;else root.KQCoverIndex=api;
})(typeof window!=='undefined'?window:globalThis);
