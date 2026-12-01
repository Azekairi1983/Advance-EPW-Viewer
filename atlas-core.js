/* Original station catalogue parser. Only provider metadata, never weather archives. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KQAtlasCore=api;})(globalThis,function(){
'use strict';
const host='https://climate.onebuilding.org',MAX=50000;
function decode(s){return String(s||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi,m=>{const t=m.slice(1,-1);if(t[0]==='#'){const n=t[1].toLowerCase()==='x'?parseInt(t.slice(2),16):parseInt(t.slice(1),10);return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';}return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[t]||m;});}
function plain(s){return decode(s).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();}
function catalogNames(html){const names=new Set();for(const m of String(html).matchAll(/href\s*=\s*["']([^"']+\.kml)["']/gi)){try{const u=new URL(decode(m[1]),host+'/sources/');if(u.origin===host&&/^\/sources\/[A-Za-z0-9_.-]+_EPW_Processing_locations\.kml$/i.test(u.pathname)&&!u.pathname.includes('..'))names.add(u.pathname.split('/').pop());}catch{}}return [...names];}
function archivePath(link){try{const u=new URL(decode(link),host+'/sources/');if(u.origin!==host||u.username||u.password||u.search||u.hash||!/^\/WMO_Region_[1-7]_[A-Za-z0-9_]+\/(?:[A-Za-z0-9_.%+() -]+\/)*[A-Za-z0-9_.%+() -]+\.zip$/i.test(u.pathname))return null;const p=decodeURIComponent(u.pathname);if(p.split('/').some(x=>x==='.'||x==='..')||/[\\?#%\x00-\x1f]/.test(p)||p.split('/').length!==u.pathname.split('/').length)return null;return u.pathname;}catch{return null;}}
function parseKML(xml){
 const out=[];for(const m of String(xml).matchAll(/<Placemark(?:\s[^>]*)?>([\s\S]*?)<\/Placemark>/gi)){
  const body=m[1],name=plain(body.match(/<name(?:\s[^>]*)?>([\s\S]*?)<\/name>/i)?.[1]).slice(0,250),point=body.match(/<Point(?:\s[^>]*)?>([\s\S]*?)<\/Point>/i)?.[1],coords=point?.match(/<coordinates(?:\s[^>]*)?>([\s\S]*?)<\/coordinates>/i)?.[1]?.trim().split(/\s+/)[0].split(',').map(Number);
  if(!name||!coords||coords.length<2||!coords.slice(0,2).every(Number.isFinite)||Math.abs(coords[0])>180||Math.abs(coords[1])>90)continue;
  const paths=new Set();for(const link of decode(body).matchAll(/href\s*=\s*["']([^"']+\.zip)["']/gi)){const p=archivePath(link[1]);if(p)paths.add(p);}
  if(!paths.size)continue;
  for(const path of paths){const file=decodeURIComponent(path.split('/').pop()),station=file.match(/\.(\d{6}|[A-Z]{3}\d{3})(?:_|\.|$)/i)?.[1]||'',country=file.match(/^([A-Z]{3})_/)?.[1]||'',period=file.match(/(?:19|20)\d\d-(?:19|20)\d\d/)?.[0]||'Provider dataset';out.push({name,lon:coords[0],lat:coords[1],station,country,period,file,path});if(out.length>MAX)throw Error('Catalogue exceeds safe entry limit');}
 }
 return out;
}
function key(row){return [row.station||row.name,row.lat.toFixed(4),row.lon.toFixed(4)].join('|');}
function merge(rows){const map=new Map();let n=0;for(const r of rows){const k=key(r);let s=map.get(k);if(!s){s={id:k,name:r.name,lat:r.lat,lon:r.lon,country:r.country,station:r.station,variants:[]};map.set(k,s);}if(!s.variants.some(x=>x.path===r.path)){s.variants.push({file:r.file,period:r.period,path:r.path});n++;}if(n>150000||map.size>MAX)throw Error('Atlas exceeds memory safety limit');}return [...map.values()];}
function search(stations,q,limit=40){const tokens=String(q).toLowerCase().trim().split(/\s+/).filter(Boolean);if(!tokens.length)return [];const out=[];for(const s of stations){const hay=(s.name+' '+s.country+' '+s.station+' '+s.variants[0]?.file).toLowerCase().replace(/[._]/g,' ');if(tokens.every(t=>hay.includes(t))){out.push({id:s.id,name:s.name,country:s.country,station:s.station,lat:s.lat,lon:s.lon});if(out.length>=limit)break;}}return out;}
function features(stations){return {type:'FeatureCollection',features:stations.map(s=>({type:'Feature',geometry:{type:'Point',coordinates:[s.lon,s.lat]},properties:{id:s.id}}))};}
function nearest(stations,lat,lon,limit=8){if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return [];const rad=Math.PI/180;return stations.map(s=>{const a=Math.sin((s.lat-lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(s.lat*rad)*Math.sin((s.lon-lon)*rad/2)**2;return {id:s.id,name:s.name,country:s.country,station:s.station,lat:s.lat,lon:s.lon,distance:6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,a))))};}).sort((a,b)=>a.distance-b.distance).slice(0,limit);}
return {catalogNames,archivePath,parseKML,merge,search,features,nearest};
});
