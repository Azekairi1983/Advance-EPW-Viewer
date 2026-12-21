/* Print-only report presentation. No engineering calculations or private API credentials. */
(function(root){
'use strict';
const codes='ABWAW AFGAF AGOAO AIAAI ALAAX ALBAL ANDAD AREAE ARGAR ARMAM ASMAS ATAAQ ATFTF ATGAG AUSAU AUTAT AZEAZ BDIBI BELBE BENBJ BESBQ BFABF BGDBD BGRBG BHRBH BHSBS BIHBA BLMBL BLRBY BLZBZ BMUBM BOLBO BRABR BRBBB BRNBN BTNBT BVTBV BWABW CAFCF CANCA CCKCC CHECH CHLCL CHNCN CIVCI CMRCM CODCD COGCG COKCK COLCO COMKM CPVCV CRICR CUBCU CUWCW CXRCX CYMKY CYPCY CZECZ DEUDE DJIDJ DMADM DNKDK DOMDO DZADZ ECUEC EGYEG ERIER ESHEH ESPES ESTEE ETHET FINFI FJIFJ FLKFK FRAFR FROFO FSMFM GABGA GBRGB GEOGE GGYGG GHAGH GIBGI GINGN GLPGP GMBGM GNBGW GNQGQ GRCGR GRDGD GRLGL GTMGT GUFGF GUMGU GUYGY HKGHK HMDHM HNDHN HRVHR HTIHT HUNHU IDNID IMNIM INDIN IOTIO IRLIE IRNIR IRQIQ ISLIS ISRIL ITAIT JAMJM JEYJE JORJO JPNJP KAZKZ KENKE KGZKG KHMKH KIRKI KNAKN KORKR KWTKW LAOLA LBNLB LBRLR LBYLY LCALC LIELI LKALK LSOLS LTULT LUXLU LVALV MACMO MAFMF MARMA MCOMC MDAMD MDGMG MDVMV MEXMX MHLMH MKDMK MLIML MLTMT MMRMM MNEME MNGMN MNPMP MOZMZ MRTMR MSRMS MTQMQ MUSMU MWIMW MYSMY MYTYT NAMNA NCLNC NERNE NFKNF NGANG NICNI NIUNU NLDNL NORNO NPLNP NRUNR NZLNZ OMNOM PAKPK PANPA PCNPN PERPE PHLPH PLWPW PNGPG POLPL PRIPR PRKKP PRTPT PRYPY PSEPS PYFPF QATQA REURE ROURO RUSRU RWARW SAUSA SDNSD SENSN SGPSG SGSGS SHNSH SJMSJ SLBSB SLESL SLVSV SMRSM SOMSO SPMPM SRBRS SSDSS STPST SURSR SVKSK SVNSI SWESE SWZSZ SXMSX SYCSC SYRSY TCATC TCDTD TGOTG THATH TJKTJ TKLTK TKMTM TLSTL TONTO TTOTT TUNTN TURTR TUVTV TWNTW TZATZ UGAUG UKRUA UMIUM URYUY USAUS UZBUZ VATVA VCTVC VENVE VGBVG VIRVI VNMVN VUTVU WLFWF WSMWS YEMYE ZAFZA ZMBZM ZWEZW'.split(' ');
const countries=new Map(codes.map(x=>[x.slice(0,3),x.slice(3).toLowerCase()]));
const validCodes=new Set(countries.values());
const names=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'});
function countryCode(location,source){
 const token=String(location||'').split(',').pop().trim().toUpperCase();
 const prefix=String(source||'').match(/^([A-Z]{3})_/i)?.[1]?.toUpperCase();
 const byLocation=countries.get(token)||(validCodes.has(token.toLowerCase())?token.toLowerCase():[...validCodes].find(x=>names.of(x.toUpperCase())?.toUpperCase()===token));
 const bySource=countries.get(prefix);
 return byLocation&&bySource&&byLocation!==bySource?null:byLocation||bySource||null;
}
function node(d,tag,cls,txt){const e=d.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e;}
function text(html){return new DOMParser().parseFromString(String(html||''),'text/html').body.textContent.trim().replace(/\s+/g,' ');}
function allowedLicense(s){return /^(?:CC BY(?:-SA)? \d(?:\.\d)?|CC0(?: 1\.0)?|Public domain|PDM(?: 1\.0)?)$/i.test(s||'');}
function urlAt(raw,host){try{const u=new URL(raw);return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password?u.href:null;}catch{return null;}}
function wikiImageUrl(url){return urlAt(url,'thumb.wikimedia.org')||urlAt(url,'upload.wikimedia.org');}
async function timed(fn,ms){const ctl=new AbortController();let timer;try{return await Promise.race([Promise.resolve().then(()=>fn(ctl.signal)).catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>{ctl.abort();resolve(null);},ms);})]);}finally{clearTimeout(timer);}}
async function imageData(url,signal){if(!url)return null;const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});if(!r.ok)return null;const b=await r.blob();if(!/^image\/(?:jpeg|png|webp)$/.test(b.type)||b.size>8*1024*1024)return null;return await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result);rd.onerror=reject;rd.readAsDataURL(b);});}
async function localPhoto(station,code,locality){
 const {lat,lon}=station||{};if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 return timed(async signal=>{
  // Approximate weather station position only; no filename, account, or EPW content is transmitted.
  const query=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'geosearch',ggsprimary:'all',ggsnamespace:'6',ggscoord:lat.toFixed(2)+'|'+lon.toFixed(2),ggsradius:'10000',ggslimit:'50',prop:'imageinfo|coordinates',iiprop:'url|mime|size|extmetadata',iiurlwidth:'1920',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|Restrictions|ImageDescription|Categories'});
  const res=await fetch('https://commons.wikimedia.org/w/api.php?'+query,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)return null;
  const payload=await res.json(),candidates=[];
  for(const p of Object.values(payload.query?.pages||{})){
   const i=p.imageinfo?.[0],m=i?.extmetadata||{},title=String(p.title||'').replace(/^File:/,'').replace(/_/g,' ');
   const description=text(m.ImageDescription?.value).slice(0,700),label=title+' '+description;
   const license=text(m.LicenseShortName?.value),artist=text(m.Artist?.value);
   if(!i||!/^image\/(?:jpeg|png|webp)$/.test(i.mime)||!usablePhotoSize(i.width,i.height)||!allowedLicense(license)||!artist||artist.length>200||m.Restrictions?.value||!p.coordinates?.length)continue;
   // The coordinates (checked below, at most 10 km) are the location evidence here,
   // so the text need not name the country. It must still show a building subject.
   if(!nearbyBuildingEvidence(label,text(m.Categories?.value)))continue;
   const urls=[...new Set([wikiImageUrl(i.thumburl),wikiImageUrl(i.url)].filter(Boolean))],source=urlAt(i.descriptionurl,'commons.wikimedia.org');
   const licenseUrl=urlAt(m.LicenseUrl?.value,'creativecommons.org');
   if(!urls.length||!source||(/^CC /i.test(license)&&!licenseUrl))continue;
   const q=p.coordinates[0];if(!Number.isFinite(q.lat)||!Number.isFinite(q.lon))continue;
   const rad=Math.PI/180,dl=(q.lat-lat)*rad,dn=(q.lon-lon)*rad;
   if(Math.abs(q.lat)>90||Math.abs(q.lon)>180)continue;
   const hv=Math.sin(dl/2)**2+Math.cos(lat*rad)*Math.cos(q.lat*rad)*Math.sin(dn/2)**2;
   const delta=12742*Math.asin(Math.sqrt(Math.max(0,Math.min(1,hv))));if(delta>10)continue;
   const score=(/\b(skyline|cityscape|architecture|building|tower|skyscraper)\b/i.test(title)?5:0)+Math.min(i.width/2000,2)-delta/10;
   candidates.push({title,artist,license,licenseUrl,source,urls,score,distanceKm:delta,geography:photoGeography(code,locality)});
  }
  candidates.sort((a,b)=>b.score-a.score);
  for(const p of candidates.slice(0,5))for(const url of p.urls){if(signal.aborted)return null;try{const data=await hdImage(url,signal);if(data)return {...p,data};}catch{if(signal.aborted)return null;}}
  return null;
 },8000);
}
// Curated national landmark article titles are lookup candidates, not pre-approved images.
// Every dynamic candidate must resolve to a Commons file with an acceptable licence.
const landmarks={
 ad:'Casa de la Vall',ae:'Burj Khalifa',af:'Darul Aman Palace',ag:"St. John's Cathedral (Antigua and Barbuda)",al:'Skanderbeg Square',am:'Republic Square, Yerevan',ao:'Fortress of São Miguel',ar:'Palacio Barolo',at:'Schönbrunn Palace',au:'Sydney Opera House',az:'Palace of the Shirvanshahs',
 ba:'Gazi Husrev-beg Mosque',bb:'Parliament Buildings (Barbados)',bd:'Jatiya Sangsad Bhaban',be:'Grand-Place',bf:'Ouagadougou Cathedral',bg:'Alexander Nevsky Cathedral, Sofia',bh:'Bahrain World Trade Center',bi:'Regina Mundi Cathedral, Bujumbura',bj:'Royal Palaces of Abomey',bn:'Omar Ali Saifuddien Mosque',bo:'Palacio Quemado',br:'National Congress of Brazil',bs:'Government House, Bahamas',bt:'Tashichho Dzong',bw:'Three Dikgosi Monument',by:'National Library of Belarus',bz:'Government House, Belize',
 ca:'Centre Block',cd:'Palace of the Nation (Kinshasa)',cf:'Notre-Dame of Bangui Cathedral',cg:'Basilica of Sainte-Anne-du-Congo',ch:'Federal Palace of Switzerland',ci:'Basilica of Our Lady of Peace',cl:'La Moneda Palace',cm:'Reunification Monument',cn:'Forbidden City',co:'National Capitol of Colombia',cr:'National Theatre of Costa Rica',cu:'El Capitolio',cv:'Nossa Senhora da Graça church (Praia)',cy:'Kyrenia Castle',cz:'Prague Castle',
 de:'Reichstag building',dj:'Hamoudi Mosque',dk:'Christiansborg Palace',dm:'Roseau Cathedral',do:'Alcázar de Colón',dz:'Notre-Dame d’Afrique',ec:'Basílica del Voto Nacional',ee:'Toompea Castle',eg:'Great Pyramid of Giza',er:'Cinema Impero',es:'Royal Palace of Madrid',et:'Holy Trinity Cathedral (Addis Ababa)',fi:'Helsinki Cathedral',fj:'Government Buildings, Suva',fr:'Palace of Versailles',ga:'Presidential Palace (Libreville)',gb:'Palace of Westminster',ge:'Holy Trinity Cathedral of Tbilisi',gh:'Kwame Nkrumah Mausoleum',gm:'Arch 22',gn:'Grand Mosque of Conakry',gr:'Parthenon',gt:'National Palace (Guatemala)',gy:'St. George’s Cathedral, Georgetown',
 hk:'Bank of China Tower (Hong Kong)',hn:'Basilica of Our Lady of Suyapa',hr:'Diocletian’s Palace',ht:'Citadelle Laferrière',hu:'Hungarian Parliament Building',id:'National Monument (Indonesia)',ie:'Custom House',il:'Shrine of the Book',in:'Taj Mahal',iq:'Al-Ukhaidir Fortress',ir:'Azadi Tower',is:'Hallgrímskirkja',it:'Colosseum',jm:'Devon House',jo:'Petra',jp:'Himeji Castle',
 ke:'Kenyatta International Convention Centre',kg:'Burana Tower',kh:'Angkor Wat',ki:'Parliament of Kiribati',kn:'Brimstone Hill Fortress National Park',kp:'Juche Tower',kr:'Gyeongbokgung',kw:'Kuwait Towers',kz:'Bayterek',la:'Pha That Luang',lb:'Baalbek',lc:'Cathedral Basilica of the Immaculate Conception, Castries',li:'Vaduz Castle',lk:'Sigiriya',lr:'Providence Baptist Church',ls:'Thaba Bosiu',lt:'Trakai Island Castle',lu:'Grand Ducal Palace, Luxembourg',lv:'House of the Blackheads (Riga)',ly:'Red Castle Museum',
 ma:'Hassan II Mosque',mc:'Prince’s Palace of Monaco',md:'Triumphal Arch, Chișinău',me:'Ostrog Monastery',mg:'Rova of Antananarivo',mk:'Church of St. John at Kaneo',ml:'Great Mosque of Djenné',mm:'Shwedagon Pagoda',mn:'Gandantegchinlen Monastery',mo:'Ruins of Saint Paul’s',mr:'Chinguetti Mosque',mt:'St. John’s Co-Cathedral',mu:'Aapravasi Ghat',mv:'Malé Friday Mosque',mx:'Palacio de Bellas Artes',my:'Petronas Towers',mz:'Maputo Railway Station',
 na:'Christuskirche, Windhoek',ne:'Grand Mosque of Niamey',ng:'Abuja National Mosque',ni:'Cathedral of León, Nicaragua',nl:'Rijksmuseum',no:'Oslo Opera House',np:'Swayambhunath',nz:'Beehive (New Zealand)',om:'Sultan Qaboos Grand Mosque',pa:'Panama Canal Administration Building',pe:'Machu Picchu',pg:'National Parliament House, Papua New Guinea',ph:'Manila Cathedral',pk:'Faisal Mosque',pl:'Wawel Castle',pt:'Belém Tower',py:'Palacio de los López',qa:'Museum of Islamic Art, Doha',ro:'Palace of the Parliament',rs:'Church of Saint Sava',ru:'Saint Basil’s Cathedral',rw:'Kigali Convention Centre',
 sa:'Kingdom Centre',sb:'National Parliament of Solomon Islands',sc:'Victoria Clocktower',sd:'Pyramids of Meroë',se:'Stockholm City Hall',sg:'Marina Bay Sands',si:'Ljubljana Castle',sk:'Bratislava Castle',sl:'St. George’s Cathedral, Freetown',sm:'Guaita',sn:'African Renaissance Monument',so:'Arba’a Rukun Mosque',sr:'Saint Peter and Paul Cathedral, Paramaribo',ss:'All Saints Cathedral, Juba',st:'Fort São Sebastião',sv:'National Palace (El Salvador)',sy:'Umayyad Mosque',sz:'Lobamba',
 td:'Grand Mosque of N’Djamena',tg:'Independence Monument (Togo)',th:'Grand Palace',tj:'Palace of Nations (Dushanbe)',tl:'Cristo Rei of Dili',tm:'Independence Monument (Turkmenistan)',tn:'Great Mosque of Kairouan',to:'Royal Palace, Tonga',tr:'Hagia Sophia',tt:'Red House (Trinidad and Tobago)',tw:'Taipei 101',tz:'House of Wonders',ua:'Saint Sophia Cathedral, Kyiv',ug:'Kasubi Tombs',us:'United States Capitol',uy:'Palacio Salvo',uz:'Registan',va:'St. Peter’s Basilica',vc:'Fort Charlotte, Saint Vincent',ve:'National Pantheon of Venezuela',vn:'Imperial City of Huế',vu:'Parliament of Vanuatu',ws:'Immaculate Conception Cathedral, Apia',ye:'Old City of Sana’a',za:'Union Buildings',zm:'Lusaka National Museum',zw:'Great Zimbabwe',
 pr:'Castillo San Felipe del Morro',gu:'Dulce Nombre de Maria Cathedral Basilica',vi:'Fort Christian',bm:'Royal Naval Dockyard, Bermuda',ky:'Pedro St. James',aw:'Fort Zoutman',cw:'Fort Amsterdam (Curaçao)',fo:'Kirkjubøargarður',gi:'Moorish Castle',gl:'Church of Our Saviour, Nuuk',je:'Mont Orgueil',gg:'Castle Cornet',im:'Castle Rushen',re:'Notre-Dame-des-Laves',mq:'Saint Louis Cathedral, Fort-de-France',gp:'Fort Delgrès',gf:'Fort Cépérou',pf:'Notre Dame Cathedral, Papeete',nc:'Nouméa Cathedral',as:'Jean P. Haydon Museum',mp:'Our Lady of Mount Carmel Cathedral, Chalan Kanoa'
};
// Source-page candidates only. Actual photographer and licence are read from Commons.
const reviewed={
 davao:{country:'ph',scope:'city',title:'Davao City skyline, Philippines',file:'Davao Bajada-Claveria skyline Shrine Hills (Davao City; 04-19-2024).jpg'},
 surabaya:{country:'id',scope:'city',title:'Heroes Monument, Surabaya, Indonesia',file:'Surabaya - Heroes Monument, or Tugu Pahlawan.jpg'},
 es:{country:'es',scope:'national',title:'Royal Palace of Madrid, Spain',file:'Royal Palace of Madrid, facade principal 01.JPG'},
 us:{country:'us',scope:'national',title:'United States Capitol, Washington, D.C.',file:'United States Capitol - west front.jpg'},
 id:{country:'id',scope:'national',title:'National Monument, Jakarta, Indonesia',file:'Monumen Nasional, Jakarta, Indonesia.jpg'}
};
// Pexels photo pages and their actual image download links were checked manually.
// This is a small bootstrap catalog, not a substitute for dynamic worldwide search.
const directPhotos={
 surabaya:{title:'Historic architecture, Surabaya, Indonesia',artist:'arif wijaya',source:'https://www.pexels.com/photo/colonial-architecture-in-surabaya-indonesia-37786629/',url:'https://images.pexels.com/photos/37786629/pexels-photo-37786629.jpeg?cs=srgb&fm=jpg&w=1920',scope:'city'},
 es:{title:'Royal Palace of Madrid, Spain',artist:'Jorge Urosa',source:'https://www.pexels.com/photo/royal-palace-of-madrid-5596147/',url:'https://images.pexels.com/photos/5596147/pexels-photo-5596147.jpeg?cs=srgb&fm=jpg&w=1920',scope:'national'},
 us:{title:'United States Capitol, Washington, D.C.',artist:'Optical Chemist',source:'https://www.pexels.com/photo/united-states-capitol-building-in-washington-dc-33347798/',url:'https://images.pexels.com/photos/33347798/pexels-photo-33347798.jpeg?cs=srgb&fm=jpg&w=1920',scope:'national'},
 id:{title:'Selamat Datang Monument and skyline, Jakarta, Indonesia',artist:'Jeffry Surianto',source:'https://www.pexels.com/photo/jakarta-cityscape-with-iconic-landmark-34786065/',url:'https://images.pexels.com/photos/34786065/pexels-photo-34786065.jpeg?cs=srgb&fm=jpg&w=1920',scope:'national'}
};
// Reviewed original image links with explicit attribution and license, no persistent image copy.
const verifiedCommons={
 ye:[
 {title:"Old Sana'a architecture, Yemen",artist:"stepnout",source:"https://commons.wikimedia.org/wiki/File:Old_Sana%27a_skyline.jpg",url:"https://upload.wikimedia.org/wikipedia/commons/4/44/Old_Sana%27a_skyline.jpg",provider:"Wikimedia Commons",license:"CC BY 2.0",licenseUrl:"https://creativecommons.org/licenses/by/2.0/"},
 {title:"Old City of Sana'a skyline, Yemen",artist:"Matt May",source:"https://commons.wikimedia.org/wiki/File:Old_City_Sana%27a_skyline.jpg",url:"https://upload.wikimedia.org/wikipedia/commons/6/60/Old_City_Sana%27a_skyline.jpg",provider:"Wikimedia Commons",license:"CC BY 2.0",licenseUrl:"https://creativecommons.org/licenses/by/2.0/"}
 ]
};
function verifiedCommonsCandidates(code,location){
 const city=code==='ye'&&/\bsan(?:a[.'’\s]?a|aa)\b/i.test(String(location||'').replace(/\./g,' '));
 return (verifiedCommons[code]||[]).map(p=>({...p,scope:city?'city':'national'}));
}
function verifiedDirect(code,location){let p;if(code==='id'&&/\bsurabaya\b/i.test(location||''))p=directPhotos.surabaya;else if(code==='es'&&/\bmadrid\b/i.test(location||''))p={...directPhotos.es,scope:'city'};else p=directPhotos[code];return p?{...p,provider:'Pexels',license:'Pexels License',licenseUrl:'https://www.pexels.com/legal-pages/license/'}:null;}
async function directPhoto(p){if(!p||!buildingPhotoEvidence(p.title))return null;const url=urlAt(p.url,'images.pexels.com')||wikiImageUrl(p.url);if(!url)return null;
 const data=await timed(signal=>hdImage(url,signal),4500);return data?{...p,data}:null;
}
function reviewedLandmark(code,location){const s=String(location||'');if(code==='ph'&&/\bdavao\b/i.test(s))return reviewed.davao;if(code==='id'&&/\bsurabaya\b/i.test(s))return reviewed.surabaya;if(code==='es'&&/\bmadrid\b/i.test(s))return {...reviewed.es,scope:'city'};return reviewed[code]||null;}
async function jsonAPI(host,params,signal){const query=new URLSearchParams({action:'query',format:'json',origin:'*',...params});const res=await fetch('https://'+host+'/w/api.php?'+query,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)return null;return res.json();}
// Accept useful native-resolution portrait or landscape photos; never upscale.
function usablePhotoSize(w,h){return Number.isFinite(w)&&Number.isFinite(h)&&Math.min(w,h)>=720&&Math.max(w,h)>=1200;}
async function hdImage(url,signal){
 // Download directly to this browser only. Keep the original downloaded bytes;
 // no upscaling, server upload, localStorage, IndexedDB or persistent image cache.
 const data=await imageData(url,signal);if(!data)return null;
 const img=new Image();img.src=data;await img.decode();
 if(!usablePhotoSize(img.naturalWidth,img.naturalHeight))return null;
 return data;
}
async function photoForFile(file,p,signal){
 const info=await jsonAPI('commons.wikimedia.org',{titles:'File:'+file,redirects:'1',prop:'imageinfo',iiprop:'url|mime|size|extmetadata',iiurlwidth:'1920',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|Restrictions|ImageDescription|Categories'},signal);
 const f=Object.values(info?.query?.pages||{}).find(p=>p.imageinfo?.length),i=f?.imageinfo?.[0],m=i?.extmetadata||{};
 const license=text(m.LicenseShortName?.value),artist=text(m.Artist?.value),licenseUrl=urlAt(m.LicenseUrl?.value,'creativecommons.org');
 const source=urlAt(i?.descriptionurl,'commons.wikimedia.org');
 const evidence=[file,text(m.ImageDescription?.value),text(m.Categories?.value),p.evidence||'',p.verified?p.title:''].join(' ');
 if(!buildingPhotoEvidence(evidence)||p.place&&!photoPlaceEvidence(p.place.code,p.place.locality,evidence))return null;
 if(!i||!/^image\/(?:jpeg|png|webp)$/.test(i.mime)||!usablePhotoSize(i.width,i.height)||!allowedLicense(license)||!artist||artist.length>300||m.Restrictions?.value||!source||(/^CC /i.test(license)&&!licenseUrl))return null;
 for(const url of [...new Set([wikiImageUrl(i.thumburl),wikiImageUrl(i.url)].filter(Boolean))]){
  try{const data=await hdImage(url,signal);if(data)return {...p,data,artist,license,licenseUrl,source};}catch{if(signal.aborted)break;}
 }
 return null;
}
async function loadReviewed(p){if(!p||!buildingPhotoEvidence(p.title))return null;return timed(signal=>photoForFile(p.file,{...p,verified:true},signal),7000);}
async function nationalPhoto(code){
 if(!code)return null;
 const known=await loadReviewed(reviewed[code]);if(known)return known;
 const article=landmarks[code];const country=names.of(code.toUpperCase());if(!country)return null;
 return timed(async signal=>{
  // Prefer a free lead image; try additional landmark photos if the lead is unsuitable.
  const lead=article?await jsonAPI('en.wikipedia.org',{titles:article,redirects:'1',prop:'pageimages|pageprops',piprop:'name',pilicense:'free'},signal):null;
  const page=Object.values(lead?.query?.pages||{}).find(p=>p.pageimage&&!p.pageprops?.disambiguation&&!p.missing);
  const p={title:(page?.title||article||'Architecture')+', '+country,scope:'national',place:{code,locality:null},geography:country};
  if(page){try{const q=await photoForFile(page.pageimage,p,signal);if(q)return q;}catch{if(signal.aborted)return null;}}
  // For unambiguous named landmarks, request files explicitly mentioning both landmark and country.
  const queries=[...(article?['"'+article.replace(/"/g,'')+'" "'+country+'" filetype:bitmap']:[]), '"'+country+'" (architecture OR building OR skyline OR landmark) filetype:bitmap'];
  for(const srsearch of queries){if(signal.aborted)break;const results=await jsonAPI('commons.wikimedia.org',{list:'search',srnamespace:'6',srlimit:'8',srsearch},signal).catch(()=>null);
  for(const item of results?.query?.search||[]){
   const f=String(item.title||'').replace(/^File:/,'');
   if(!/\.(jpe?g)$/i.test(f))continue;
   const evidence=f+' '+String(item.snippet||'').replace(/<[^>]*>/g,' ');
   try{const q=await photoForFile(f,{...p,evidence,title:f.replace(/\.[^.]+$/,'').replace(/_/g,' ')},signal);if(q)return q;}catch{if(signal.aborted)break;}
  }}
  return null;
 },10000);
}
const photoDiagnostics=new WeakMap();
function photoDiagnostic(snapshot){return (photoDiagnostics.get(snapshot)||[]).join('; ');}
function photoNote(snapshot,message){if(snapshot)photoDiagnostics.set(snapshot,[...(photoDiagnostics.get(snapshot)||[]),message]);}
// Upper bound covers every sequential provider's timeout, including nested Commons lookups.
const PHOTO_SEARCH_BUDGET_MS=119000;
let pixabayRetryAfter=0;
async function pixabayPhoto(code,snapshot,locality=null){
 if(Date.now()<pixabayRetryAfter){photoNote(snapshot,'Pixabay: rate-limit cooldown');return null;}
 if(!code||!root.firebaseAuth?.currentUser){if(snapshot)photoNote(snapshot,'Pixabay sign-in unavailable');return null;}
 return timed(async signal=>{
 const token=await root.firebaseAuth.currentUser.getIdToken();
 const query=new URLSearchParams({country:code});if(locality?.city)query.set('city',locality.city);if(locality?.region)query.set('region',locality.region);
 const response=await fetch('https://klimakoiq-skin-pilot.cutiehunk17.workers.dev/v1/report-photo?'+query,{signal,credentials:'omit',headers:{Authorization:'Bearer '+token},cache:'no-store',referrerPolicy:'no-referrer'});
 if(!response.ok){if(response.status===429){const retry=Number(response.headers.get('Retry-After'));pixabayRetryAfter=Date.now()+Math.max(60000,Number.isFinite(retry)?retry*1000:0);}let reason='HTTP '+response.status;try{const j=await response.json();if(['rate_limit','provider_request_rejected','provider_error','no_matching_metadata','download_failed','service_error'].includes(j.reason))reason=j.reason;}catch{}if(snapshot)photoNote(snapshot,'Pixabay: '+reason);return null;}
 const p=await response.json();if(p.provider!=='Pixabay'||p.scope!==photoScope(locality)||!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.data||'')||p.data.length>12*1024*1024||!urlAt(p.source,'pixabay.com'))return null;
 const img=new Image();img.src=p.data;await img.decode();if(!usablePhotoSize(img.naturalWidth,img.naturalHeight)){if(snapshot)photoNote(snapshot,'Pixabay: downloaded image below print-quality minimum');return null;}
 return {...p,width:img.naturalWidth,height:img.naturalHeight,title:String(p.title||'Architecture'),scope:photoScope(locality),geography:p.geography||photoGeography(code,locality)};
 },23000);
}
let unsplashRetryAfter=0;
async function unsplashPhoto(code,snapshot,locality=null){
 if(Date.now()<unsplashRetryAfter){photoNote(snapshot,'Unsplash: rate-limit cooldown');return null;}
 if(!code||!root.firebaseAuth?.currentUser){photoNote(snapshot,'Unsplash sign-in unavailable');return null;}
 return timed(async signal=>{
  const token=await root.firebaseAuth.currentUser.getIdToken(),query=new URLSearchParams({country:code,provider:'unsplash'});
  if(locality?.city)query.set('city',locality.city);if(locality?.region)query.set('region',locality.region);
  const response=await fetch('https://klimakoiq-skin-pilot.cutiehunk17.workers.dev/v1/report-photo?'+query,{signal,credentials:'omit',headers:{Authorization:'Bearer '+token},cache:'no-store',referrerPolicy:'no-referrer'});
  if(!response.ok){if(response.status===429){const retry=Number(response.headers.get('Retry-After'));unsplashRetryAfter=Date.now()+Math.max(60000,Number.isFinite(retry)?retry*1000:0);}let reason='HTTP '+response.status;try{const j=await response.json();if(['rate_limit','provider_not_configured','provider_error','no_matching_metadata','download_tracking_failed','service_error'].includes(j.reason))reason=j.reason;}catch{}photoNote(snapshot,'Unsplash: '+reason);return null;}
  const p=await response.json(),url=urlAt(p.url,'images.unsplash.com'),source=urlAt(p.source,'unsplash.com'),artistUrl=urlAt(p.artistUrl,'unsplash.com');
  if(p.provider!=='Unsplash'||p.scope!==photoScope(locality)||!url||!new URL(url).pathname.startsWith('/photo-')||!source||!new URL(source).pathname.startsWith('/photos/')||!artistUrl||!new URL(artistUrl).pathname.startsWith('/@')||!p.artist||p.license!=='Unsplash License'||p.licenseUrl!=='https://unsplash.com/license')return null;
  // Use the provider CDN directly, keeping its tracking query parameters intact.
  const resized=new URL(url);resized.searchParams.set('w','1920');resized.searchParams.set('fit','max');
  const img=new Image();img.src=resized.href;await img.decode();if(!usablePhotoSize(img.naturalWidth,img.naturalHeight)){photoNote(snapshot,'Unsplash: downloaded image below print-quality minimum');return null;}
  return {...p,data:resized.href,source,artistUrl,width:img.naturalWidth,height:img.naturalHeight,geography:p.geography||photoGeography(code,locality)};
 },12000);
}
// A provider is invoked only after all higher-priority providers fail.
// Keep a single selected image in memory for the active study object, not persistent storage.
async function firstQualified(providers,active=()=>true){
 for(const provider of providers){if(!active())return null;try{const result=await provider();if(!active())return null;if(result)return result;}catch{/* A failed provider must not prevent the next fallback. */}}
 return null;
}
const studyPhotos=new WeakMap();
async function reuseStudyPhoto(snapshot,load){
 if(studyPhotos.has(snapshot))return studyPhotos.get(snapshot);
 const result=await load();if(result)studyPhotos.set(snapshot,result);return result;
}
const localityNorm=v=>String(v||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function photoLocality(code,location,archive=''){
 const fields=String(location||'').split(',').map(v=>v.trim()).filter(Boolean);
 if(fields.length<2)return null;
 let city=fields[0].replace(/\.(?=[A-Za-z])/g,' ').replace(/\b(?:international airport|intl airport|international|intl|airport|airfield|weather station|met station|ap|cs|ws|tmyx)\b.*$/i,'').trim();
 let region=fields.length>=3?fields[1]:'';
 const states={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
 if(code==='us')region=states[region.toUpperCase()]||region;
 // EPW station labels can retain provider subdivision abbreviations even
 // when a user imports only the ZIP/EPW and there is no catalogue directory.
 // Expand only country-specific, known aliases; never broaden to national imagery.
 const provinces={sy:{HL:'Aleppo Governorate'},au:{ACT:'Australian Capital Territory',NSW:'New South Wales',NT:'Northern Territory',QLD:'Queensland',SA:'South Australia',TAS:'Tasmania',VIC:'Victoria',WA:'Western Australia'},jp:{HK:'Hokkaido'},ca:{AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'},kz:{AKM:'Akmola',AKT:'Aktobe',ALA:'Almaty',ATY:'Atyrau',KAR:'Karaganda',KUS:'Kostanay',KZY:'Kyzylorda',MAN:'Mangystau',PAV:'Pavlodar',SEV:'North Kazakhstan',VOS:'East Kazakhstan',ZAP:'West Kazakhstan',ZHA:'Jambyl'}};
 region=provinces[code]?.[region.toUpperCase()]||region;
 // A selected catalogue archive can expand a short subdivision code from its directory name.
 if(/^[A-Z0-9]{2,4}$/i.test(region)&&archive){const folder=String(archive).split('/').find(v=>v.startsWith(region.toUpperCase()+'_'));if(folder){const expanded=folder.slice(region.length+1).replace(/_/g,' ').trim();if(expanded.length>=4&&expanded.length<=60)region=expanded;}}
 if(!city||city.length>100||region.length>60)return null;
 const dc=code==='us'&&/^(?:DC|D\.C\.|District of Columbia)$/i.test(region)&&/^washington\b/i.test(city);
 return {city,region,dc,allowNational:code!=='us'||dc};
}
// "Davao-Bangoy Intl AP" names an airport: the city is the part before the hyphen.
// Tried only after the full name, and only for labels marked as airports.
function airportCity(location,locality){
 const label=String(location||'').split(',')[0].replace(/[._]+/g,' ');
 if(!locality?.city||!/\b(?:intl|international|airport|airfield|ap)\b/i.test(label))return null;
 const city=locality.city.split('-')[0].trim();
 return city.length>=4&&city!==locality.city?{...locality,city}:null;
}
function localityMatch(locality,value){
 const hay=' '+localityNorm(value)+' ',city=localityNorm(locality?.city);
 return Boolean(city)&&hay.includes(' '+city+' ');
}
function buildingPhotoEvidence(value){const v=localityNorm(value);return /\b(building|buildings|architecture|architectural|skyline|cityscape|skyscraper|skyscrapers|palace|palaces|cathedral|mosque|church|temple|museum|hotel|library|school|hospital|office|facade|castle|house|houses|residential|apartment|apartments|townhall|city hall|parliament|opera house|railway station|train station|airport terminal|terminal building|fortress|monastery|synagogue)\b/i.test(v)&&!/\b(interior|logo|illustration|ai generated|generative ai|portrait|selfie|diagram|floor plan|rendering|3d render|aerial map|construction site|jewelry|jewellery|necklace|bracelet|earrings?|pendant|gemstone|wedding ring|diamond ring|fashion accessory|product photography|studio product|macro photography|food photography|stock illustration|infographic)\b/i.test(v);}
// Commons categories such as "Buildings in X" identify the subject when a title
// does not. Loose category words ("House sparrows") are not enough.
function nearbyBuildingEvidence(label,categories){
 return buildingPhotoEvidence(label)||/\b(?:buildings|architecture|skylines?|cityscapes?|churches|mosques|temples) (?:in|of)\b/i.test(categories||'')&&buildingPhotoEvidence(label+' '+categories);
}
function photoPlaceEvidence(code,locality,value){
 const country=names.of(code.toUpperCase()),aliases={us:['USA','U.S.A.','United States of America'],gb:['UK','Great Britain'],cz:['Czech Republic'],kr:['Republic of Korea'],ru:['Russian Federation'],tr:['Turkey'],vn:['Viet Nam'],ae:['UAE']};
 if(![country,...(aliases[code]||[])].some(v=>v&&localityMatch({city:v},value)))return false;
 if(locality?.city&&!localityMatch(locality,value))return false;
 if(locality?.region){const core=locality.region.replace(/\s+(?:province|state|county|region|oblast|prefecture|territory|department|district|municipality)$/i,'').trim();if(!localityMatch({city:locality.region},value)&&!(core.length>=4&&localityMatch({city:core},value)))return false;}
 return true;
}
const photoScope=locality=>locality?.city?'city':locality?.region?'region':'national';
const photoGeography=(code,locality)=>[locality?.city,locality?.region,names.of(code.toUpperCase())].filter(Boolean).join(', ');
async function cityCommonsPhoto(code,locality){
 if(!locality)return null;
 const country=names.of(code.toUpperCase());if(!country)return null;
 return timed(async signal=>{
 const city=String(locality.city||'').replace(/"/g,''),region=String(locality.region||'').replace(/"/g,'');
 const query=[city,region,country].filter(Boolean).map(v=>'"'+v+'"').join(' ')+' (architecture OR building OR skyline OR cityscape) filetype:bitmap';
 const result=await jsonAPI('commons.wikimedia.org',{list:'search',srnamespace:'6',srlimit:'20',srsearch:query},signal);
 for(const item of result?.query?.search||[]){
  const f=String(item.title||'').replace(/^File:/,'');
  if(!/\.(jpe?g)$/i.test(f))continue;
  const evidence=f+' '+String(item.snippet||'').replace(/<[^>]*>/g,' ');
  try{const p=await photoForFile(f,{title:f.replace(/\.[^.]+$/,'').replace(/_/g,' '),scope:photoScope(locality),geography:photoGeography(code,locality),place:{code,locality},evidence},signal);if(p)return p;}catch{if(signal.aborted)break;}
 }
 return null;
 },8000);
}
async function openversePhoto(code,locality=null){
 if(!code)return null;
 const country=names.of(code.toUpperCase());if(!country)return null;
 const landmark=landmarks[code],q=locality?[locality.city,locality.region,country,'architecture'].filter(Boolean).join(' '):(landmark||'architecture')+' '+country;
 return timed(async signal=>{
 const u=new URL('https://api.openverse.org/v1/images/');
 u.search=new URLSearchParams({q,license:'cc0,pdm,by,by-sa',category:'photograph',page_size:'20'}).toString();
 const r=await fetch(u,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return null;
 const results=(await r.json()).results||[];
 // Openverse is a discovery index: only accept Commons records whose original
 // file and current license can be checked using the existing Commons verifier.
 for(const p of results.slice(0,12)){
  const source=urlAt(p.foreign_landing_url,'commons.wikimedia.org'),evidence=[p.title,...(p.tags||[]).map(t=>t.name)].join(' ');if(!source||p.mature||!usablePhotoSize(p.width,p.height))continue;
  const match=new URL(source).pathname.match(/^\/wiki\/File:(.+)$/i);if(!match)continue;
  try{const file=decodeURIComponent(match[1]);const photo=await photoForFile(file,{title:String(p.title||file).slice(0,180),scope:photoScope(locality),geography:photoGeography(code,locality),place:{code,locality},evidence},signal);if(photo)return photo;}catch{if(signal.aborted)break;}
 }
 return null;
 },8000);
}
// Resolve against this script even when the print document is about:blank.
const coverScript=typeof document!=='undefined'&&document.currentScript?.src;
function davaoStation(code,location,source){
 return code==='ph'&&(/(?:^|[\\/])PHL_DAV_Davao-Bangoy\.Intl\.AP\.987530(?:[._]|$)/i.test(source||'')||
  /^\s*Davao[ ._-]+Bangoy\b/i.test(location||''));
}
async function davaoPhoto(){
 const file=encodeURIComponent(reviewed.davao.file.replaceAll(' ','_'));
 const credit={...reviewed.davao,provider:'Wikimedia Commons',artist:'Patrickroque01',
  license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',
  source:'https://commons.wikimedia.org/wiki/File:'+file};
 const url=coverScript?new URL('davao-987530.jpg',coverScript).href:'davao-987530.jpg';
 const data=await timed(signal=>hdImage(url,signal),5000);
 if(data)return {...credit,data};
 return directPhoto({...credit,url:'https://upload.wikimedia.org/wikipedia/commons/b/b5/'+file});
}
async function selectPhoto(station,code,location,active=()=>true,snapshot,skipUnsplash=false,source=snapshot?.reportSource){
 if(!code)return null;
 if(snapshot)photoDiagnostics.delete(snapshot);
 const candidate=verifiedDirect(code,location),review=reviewedLandmark(code,location),commons=verifiedCommonsCandidates(code,location),place=photoLocality(code,location,snapshot?.benchmarking?.reference?.archive||'');
 // City photos usually say "Aleppo, Syria". Require the governorate only on the wider pass.
 const aleppo=code==='sy'&&localityNorm(place?.city)==='aleppo'&&(
  /^(?:aleppo(?: governorate)?|halab)$/i.test(place.region)||
  (!place.region&&/(?:^|[\\/])SYR_HL_Aleppo\.Intl\.AP\.400070(?:[._]|$)/i.test(source||'')));
 const locality=aleppo?{...place,region:''}:place;
 const region=aleppo?'Aleppo Governorate':place?.region;
 const regional=region&&region.length>=4?{city:'',region}:null;
 // Runs only in place of the regional steps, so the search time budget holds.
 // A short code such as DAV is not searchable text, so it is not required.
 const airport=regional?null:airportCity(location,locality);
 const shortCity=airport?{...airport,region:''}:null;
 // Keep station selection local. The print stage labels wider fallbacks separately.
 const sources=[
 ...(davaoStation(code,location,source)?[['Davao station skyline',davaoPhoto]]:[]),
 ...commons.filter(p=>p.scope==='city').map(p=>['Wikimedia reviewed original',()=>directPhoto(p)]),
 ...(review?.scope==='city'?[['Wikimedia reviewed city',()=>loadReviewed(review)]]:[]),
 ['Wikimedia nearby',async()=>{const local=await localPhoto(station,code,locality);return local?{...local,scope:'local'}:null;}],
 ...(locality?[['Pixabay city',()=>pixabayPhoto(code,snapshot,locality)],['Unsplash city',()=>unsplashPhoto(code,snapshot,locality)],['Wikimedia city',()=>cityCommonsPhoto(code,locality)],['Openverse city',()=>openversePhoto(code,locality)]]:[]),
 ...(shortCity?[['Pixabay airport city',()=>pixabayPhoto(code,snapshot,shortCity)],['Unsplash airport city',()=>unsplashPhoto(code,snapshot,shortCity)],['Wikimedia airport city',()=>cityCommonsPhoto(code,shortCity)],['Openverse airport city',()=>openversePhoto(code,shortCity)]]:[]),
 ...(candidate?.scope==='city'?[['Pexels city',()=>directPhoto(candidate)]]:[]),
 ...(regional?[['Pixabay region',()=>pixabayPhoto(code,snapshot,regional)],['Unsplash region',()=>unsplashPhoto(code,snapshot,regional)],['Wikimedia region',()=>cityCommonsPhoto(code,regional)],['Openverse region',()=>openversePhoto(code,regional)]]:[])
 ];
 const result=await firstQualified(sources.filter(([name])=>!skipUnsplash||!name.startsWith('Unsplash')).map(([name,load])=>async()=>{
  if(!active())return null;
  photoNote(snapshot,name+' search');
  try{const photo=await boundedResult(Promise.resolve().then(load),name==='Davao station skyline'?10000:4500);if(photo){photoNote(snapshot,name+' qualified');return photo;}photoNote(snapshot,name+' no qualifying photograph');}
  catch{photoNote(snapshot,name+' unavailable');}
  return null;
 }),active);
 return result;
}

const css=[
'.kq-report-cover,.kq-report-contents{font-family:Arial,Helvetica,sans-serif;color:#153c49;box-sizing:border-box}',
'.kq-report-cover{position:relative;isolation:isolate;display:block;width:100%;max-width:8.5in;aspect-ratio:17/22;margin:0 auto;padding:0!important;border:0!important;background:#08284b;overflow:hidden;break-after:page;page-break-after:always;break-inside:avoid;page-break-inside:avoid;print-color-adjust:exact;-webkit-print-color-adjust:exact}',
'.kq-report-cover *{box-sizing:border-box}',
'.kq-cover-art{position:absolute;inset:0;display:block;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;pointer-events:none;z-index:2}',
'.kq-cover-top{position:absolute;z-index:3;top:6%;left:5.8%;right:5.6%;display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:0!important;background:transparent!important;border:0!important}',
'.kq-cover-brand-wrap{border-left:5pt solid #11a1ab;padding:0 12pt 2pt;min-width:0}',
'.kq-cover-brand{font-size:40pt;line-height:1.02;font-weight:800;letter-spacing:-1.7pt;color:#08284b;margin:0}',
'.kq-cover-tag{font-size:10pt;line-height:1.2;text-transform:uppercase;letter-spacing:1.4pt;color:#41566a;margin-top:9pt;font-weight:600}',
'.kq-cover-flag{display:block;width:54pt!important;height:34pt!important;max-width:54pt!important;max-height:34pt!important;object-fit:contain;flex:none;margin:0;border:0!important}',
'.kq-cover-hero{position:absolute;z-index:1;top:0;left:0;width:100%;height:65%;overflow:hidden;margin:0;padding:0;background:#0c4261}',
'.kq-cover-hero img{display:block;width:100%!important;height:100%!important;max-width:none!important;max-height:none!important;object-fit:cover;object-position:50% 0%;border:0!important;margin:0!important}',
'.kq-cover-hero-note{display:block;font-size:8pt;line-height:1.3;color:#c4dce9;margin-top:8pt;max-width:84%;overflow-wrap:anywhere}',
'.kq-cover-titleblock{position:absolute;z-index:3;top:65.7%;left:6.4%;right:5.8%;color:#fff;background:transparent!important;border:0!important;padding:0!important}',
'.kq-cover-kind{display:flex;align-items:center;gap:10pt;font-size:13pt;line-height:1.1;font-weight:700;letter-spacing:2pt;text-transform:uppercase;color:#f6fbff;margin:0 0 14pt}',
'.kq-cover-kind:before{content:"";display:inline-block;width:6pt;height:16pt;background:#16c6c5;flex:none}',
'.kq-cover-titleblock h1{font-size:39pt!important;font-weight:800!important;line-height:1.04!important;color:#fff!important;margin:0 0 10pt!important;letter-spacing:-1pt!important;overflow-wrap:normal;max-width:100%;padding:0!important;border:0!important;background:transparent!important}',
'.kq-cover-titleblock h1 span{display:block}',
'.kq-cover-location{font-size:22pt;font-weight:700;line-height:1.1;color:#fff;overflow-wrap:anywhere;margin:0}',
'.kq-cover-location.kq-cover-long-location{font-size:17pt}',
'.kq-cover-meta{font-size:10.5pt;line-height:1.35;color:#eef7fd;overflow-wrap:anywhere;margin-top:14pt;padding:0!important;background:transparent!important}',
'.kq-cover-meta:before{content:"";display:block;width:104pt;height:3pt;background:linear-gradient(90deg,#12c7c4,#54c6ae);margin-bottom:12pt}',
'.kq-cover-meta p{margin:3pt 0;color:inherit;font-size:inherit;line-height:inherit}',
'.kq-cover-meta .kq-cover-source{font-size:10pt;line-height:1.25}',
'.kq-cover-meta .kq-cover-source.kq-cover-long-source{font-size:8.5pt}',
'.kq-cover-no-photo .kq-cover-titleblock{top:43%}',
'.kq-cover-no-photo .kq-cover-titleblock h1{font-size:43pt!important}',
'.kq-cover-credit{font-size:7.5pt;color:#48626a;line-height:1.3;overflow-wrap:anywhere}',
'.kq-cover-credit a{color:inherit;text-decoration:underline}',
'.kq-contents-credit{margin-top:12px;padding:0;font-size:7pt;break-inside:avoid}',
'.kq-cover-study-details{font-size:8.5pt;color:#48626a;line-height:1.4;margin:0 0 15pt;overflow-wrap:anywhere}',
'.kq-cover-study-details p{margin:3pt 0}',
'.kq-report-contents{break-after:page;page-break-after:always;padding:16px 10px 12px;border-top:6px solid #0d7779}',
'.kq-report-contents h2{font-size:25pt;margin:14px 0 16px}',
'.kq-report-contents ol{list-style:none;margin:0;padding:0;}',
'.kq-report-contents li{border-bottom:1px solid #d8e4e6;padding:8px 0;break-inside:avoid;display:flex;gap:12px;align-items:baseline}',
'.kq-report-contents .kq-toc-discipline a{border-left:2px solid #087b77;padding-left:7px;font-weight:normal}',
'.kq-report-contents a{overflow-wrap:anywhere;color:#143b4c;text-decoration:none;font-size:10pt;font-weight:bold;line-height:1.25}',
'.kq-report-contents .kq-toc-dense{columns:2;column-gap:22px}',
'.kq-report-contents .kq-toc-dense li{padding:5px 0}',
'@page kqCover{size:letter;margin:0}',
'@media print{.kq-report-cover,.kq-report-contents{print-color-adjust:exact;-webkit-print-color-adjust:exact;break-inside:avoid}.kq-report-cover{page:kqCover;width:100%!important;max-width:none!important;height:10.98in!important;min-height:0!important;max-height:none!important;aspect-ratio:auto!important;margin:0!important}.kq-report-original-header{display:none!important}.kq-report-contents{page:auto;break-after:page;page-break-after:always}.kq-report-contents li{break-inside:avoid}}'
].join('\n');
// Vector-only page geometry. The photo is a real, independently selected image;
// all typography is native HTML, selectable and searchable in the PDF.
function coverArt(d,hasPhoto){
 const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('class','kq-cover-art');svg.setAttribute('viewBox','0 0 1000 1294');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
 const add=(parent,tag,attrs)=>{const n=d.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent.append(n);return n;};
 const defs=add(svg,'defs',{});const grad=(id,coords,stops)=>{const g=add(defs,'linearGradient',{id,...coords});for(const [offset,color] of stops)add(g,'stop',{offset,'stop-color':color});};
 grad('kq-paper',{x1:'0%',y1:'0%',x2:'100%',y2:'100%'},[['0%','#ffffff'],['100%','#f0f5f8']]);
 grad('kq-navy',{x1:'0%',y1:'0%',x2:'100%',y2:'100%'},[['0%','#103753'],['56%','#08294d'],['100%','#051d3d']]);
 grad('kq-teal',{x1:'0%',y1:'90%',x2:'100%',y2:'10%'},[['0%','#16afbd'],['50%','#19b6bc'],['100%','#086a9b']]);
 grad('kq-blue',{x1:'0%',y1:'100%',x2:'100%',y2:'0%'},[['0%','#06456f'],['100%','#258ccd']]);
 grad('kq-top-teal',{x1:'0%',y1:'100%',x2:'100%',y2:'0%'},[['0%','#1da9b5'],['70%','#d7eff1'],['100%','#f7fafb']]);
 const path=(d,fill)=>add(svg,'path',{d,fill});
 // With no photo the same editorial geometry becomes a clean abstract cover.
 if(!hasPhoto)path('M0 0 H1000 V1294 H0Z','url(#kq-navy)');
 path('M0 0 H793 L0 422Z','url(#kq-paper)');
 path('M0 350 L131 268 L190 280 L0 418Z','url(#kq-top-teal)');
 path('M595 0 H793 L683 79Z','#61bec2');
 path('M793 0 H1000 V305 L708 70Z','url(#kq-navy)');
 path('M0 416 L785 0 H795 L0 425Z','#fff');
 if(hasPhoto){
  // White highlight follows the image edge; teal and navy form a smooth layered wave.
  path('M0 782 C235 898 548 732 1000 594 L1000 1294 H0Z','#fff');
  path('M0 792 C244 903 605 756 1000 611 L1000 1294 H0Z','url(#kq-teal)');
  path('M0 800 C251 902 671 739 1000 703 L1000 1294 H0Z','url(#kq-navy)');
 }else{
  path('M0 510 C298 493 634 348 1000 260 L1000 1294 H0Z','url(#kq-navy)');
  path('M0 510 C298 493 634 348 1000 260 L1000 274 C634 365 298 506 0 524Z','url(#kq-teal)');
 }
 path('M470 1294 C713 1249 837 1103 1000 1062 V1294Z','url(#kq-teal)');
 path('M535 1294 C720 1229 870 1180 1000 1156 V1294Z','url(#kq-blue)');
 path('M430 1294 Q597 1261 694 1234 L549 1294Z','#a4d5e7');
 return svg;
}
// Match the report renderer's print exclusions even while the iframe uses screen media.
function printContents(d){
 const entries=[];
 for(const heading of d.querySelectorAll('section h2')){
  const section=heading.closest('section');
  if(heading.closest('.digital-evidence,.no-print,[hidden],#technical-appendices ~ .kq-component-performance'))continue;
  const discipline=section.matches('.discipline-section,[data-editorial-discipline]');
  const future=section.hasAttribute('data-climate-future-slice');
  if(section.parentElement.closest('section')&&!discipline&&!future)continue;
  if(section.querySelector('h2')!==heading)continue;
  let hidden=false;
  for(let el=heading;el;el=el.parentElement){
   if(el.style?.display==='none'||el.style?.visibility==='hidden'){hidden=true;break;}
  }
  if(hidden)continue;
  let label=heading.textContent.trim();
  if(!label)continue;
  if(future){
   const period=heading.nextElementSibling?.textContent.match(/\bFuture\s+(\d{4})\s*[-–—]\s*(\d{4})\b/i);
   if(period)label='Climate Future — '+period[1]+'–'+period[2];
  }
  const kicker=discipline?section.querySelector('.kicker')?.textContent.trim():'';
  if(kicker&&/^discipline\s+\d+$/i.test(kicker))label=kicker.replace(/^discipline/i,'Discipline')+' · '+label;
  entries.push({heading,label,discipline});
 }
 return entries;
}
function makeCover(d,snapshot,flag,photo,loadedImage=null){
 if(d.querySelector('.kq-report-cover'))return;
 const h=d.querySelector('header');if(!h)return;
 const source=snapshot.reportSource||h.querySelector('.source-file')?.textContent?.replace(/^Weather file:\s*/i,'')?.trim()||h.querySelector('p.meta')?.textContent?.split(' · ')[0]?.trim()||'';
 const location=typeof snapshot.location==='string'?snapshot.location:h.querySelector('.location')?.textContent||'Weather station';
 const kind=h.querySelector('h1')?.textContent?.trim()||'Climate Report';
 const type=kind==='Full Report'?'Full Technical Evidence Report':kind==='Engineering Report'?'Engineering Design Report':kind;
 const country=countryCode(location,source),countryName=country?names.of(country.toUpperCase()):null;
 const cover=node(d,'div','kq-report-cover'),top=node(d,'div','kq-cover-top'),brand=node(d,'div','kq-cover-brand-wrap');
 brand.append(node(d,'div','kq-cover-brand','KlimaKoIQ'),node(d,'div','kq-cover-tag','Adaptive Climate Intelligence'));top.append(brand);
 if(flag&&countryName){const img=node(d,'img','kq-cover-flag');img.src=flag;img.alt='Flag of '+countryName;top.append(img);}
 if(photo){const hero=node(d,'div','kq-cover-hero'),img=loadedImage||node(d,'img','kq-cover-photo-main');img.className='kq-cover-photo-main';img.referrerPolicy='no-referrer';if(!loadedImage)img.src=photo.data;img.alt=photo.title;hero.append(img);cover.append(hero);}else cover.classList.add('kq-cover-no-photo');
 cover.append(coverArt(d,Boolean(photo)),top);
 
 const title=node(d,'div','kq-cover-titleblock'),heading=node(d,'h1');
 heading.append(node(d,'span',null,'Climate & Engineering '),node(d,'span',null,'Intelligence'));
 const displayLocation=location.replace(/\.(?=[A-Za-z])/g,' ');
 const place=node(d,'div','kq-cover-location'+(displayLocation.length>45?' kq-cover-long-location':''),displayLocation);
 title.append(node(d,'div','kq-cover-kind',type),heading,place);
 const meta=node(d,'div','kq-cover-meta');
 const originalMeta=[...h.querySelectorAll('p.meta')].map(x=>x.textContent.trim()).filter(Boolean);
 if(source)meta.append(node(d,'p','kq-cover-source'+(source.length>82?' kq-cover-long-source':''),source));
 // Preserve the actual engine metadata. Only the concise record/unit line goes
 // on the cover; complete study identification stays on the contents page.
 const summary=originalMeta.find(x=>/\b(?:hourly records|weather records|hours|records)\b/i.test(x));
 if(summary){const concise=summary.split(' · ').filter(x=>!source||!x.includes(source)).filter(x=>!/^(?:source archive|generated|weather file):/i.test(x)).join(' · ');if(concise)meta.append(node(d,'p',null,concise));}
 if(photo&&photo.scope==='national')meta.append(node(d,'div','kq-cover-hero-note',(photo.geography||countryName||photo.title)+' · National building reference (not necessarily the project locality)'));
 if(photo&&photo.scope==='local'&&Number.isFinite(photo.distanceKm))meta.append(node(d,'div','kq-cover-hero-note','Photograph within '+photo.distanceKm.toFixed(1)+' km of the EPW station'));
 if(photo&&photo.scope==='region')meta.append(node(d,'div','kq-cover-hero-note',(photo.geography||photo.title)+' · Regional building reference'));
 title.append(meta);cover.append(title);
 const details=node(d,'div','kq-cover-study-details');
 if(countryName)details.append(node(d,'p',null,'Country / territory: '+countryName));
 if(source)details.append(node(d,'p',null,'Weather file: '+source));
 for(const m of originalMeta)if(m!==source)details.append(node(d,'p',null,m));
 details.append(node(d,'p',null,'Generated '+new Intl.DateTimeFormat('en',{dateStyle:'long',timeZone:'UTC'}).format(new Date())+' (UTC) · Concept-stage climate screening'));
 const credit=node(d,'div','kq-cover-credit');
 if(photo){
  const source=node(d,'a',null,photo.title);
  source.href=photo.source;
  credit.append(d.createTextNode('Photo: '),source,d.createTextNode((photo.geography?' · '+photo.geography:'')+' · '));
  if(photo.provider==='Unsplash'&&photo.artistUrl){const artist=node(d,'a',null,photo.artist);artist.href=photo.artistUrl;const provider=node(d,'a',null,'Unsplash');provider.href='https://unsplash.com/?utm_source=klimakoiq&utm_medium=referral';credit.append(artist,d.createTextNode(' / '),provider,d.createTextNode(' · '));}else credit.append(d.createTextNode(photo.artist+' · '));
  if(photo.licenseUrl){
   const license=node(d,'a',null,photo.license);
   license.href=photo.licenseUrl;
   credit.append(license);
  }else credit.append(d.createTextNode(photo.license));
  credit.append(d.createTextNode(' (cropped).'));
 }
 if(flag){
  const source=node(d,'a',null,'Flagpedia.net');
  source.href='https://flagpedia.net/';
  credit.append(d.createTextNode((photo?'  ':'')+'Flag: '),source);
 }
 const toc=node(d,'div','kq-report-contents');toc.append(node(d,'div','kicker','REPORT NAVIGATION'),node(d,'h2',null,'Table of contents'));
 const list=node(d,'ol'),sections=printContents(d);
 const used=new Set([...d.querySelectorAll('[id]')].map(x=>x.id));
 sections.forEach(({heading,label,discipline},i)=>{
  let id=heading.id;
  if(!id||d.getElementById(id)!==heading){
   id='kq-report-section-'+(i+1);
   while(used.has(id))id+='x';
   used.add(id);heading.id=id;
  }
  const li=node(d,'li',discipline?'kq-toc-discipline':null),a=node(d,'a',null,label);
  a.href='#'+encodeURIComponent(id);li.append(a);list.append(li);
 });
 if(sections.length>14)list.className='kq-toc-dense';
 toc.append(details,list);if(photo||flag){credit.classList.add('kq-contents-credit');toc.append(credit);}
 const st=node(d,'style');st.textContent=css;d.head.append(st);h.classList.add('kq-report-original-header');// The cover and contents must be top-level siblings for every edition; nested
 // consulting main containers otherwise change the named-page print layout.
 d.body.insertBefore(toc,d.body.firstChild);d.body.insertBefore(cover,toc);
}
// Report visuals are optional: network searches never control when print opens.
// The explicit Prepare photo action and repeat exports share one study-level search.
const pendingStudyPhotos=new WeakMap(), failedStudyPhotos=new WeakMap();
const studyFlags=new WeakMap();
function reportIdentity(snapshot,doc){
 const h=doc?.querySelector('header');
 const location=typeof snapshot.location==='string'?snapshot.location:h?.querySelector('.location')?.textContent;
 const source=typeof snapshot.reportSource==='string'?snapshot.reportSource:h?.querySelector('.source-file')?.textContent?.replace(/^Weather file:\s*/i,'')?.trim()||h?.querySelector('p.meta')?.textContent?.split(' · ')[0]?.trim();
 return {location,source,code:countryCode(location,source)};
}
function pendingPhoto(snapshot,load,active=()=>true){
 if(studyPhotos.has(snapshot))return Promise.resolve(studyPhotos.get(snapshot));
 if(pendingStudyPhotos.has(snapshot))return pendingStudyPhotos.get(snapshot);
 if((failedStudyPhotos.get(snapshot)||0)>Date.now())return Promise.resolve(null);
 const task=Promise.resolve().then(load).then(photo=>{if(photo)studyPhotos.set(snapshot,photo);else if(active())failedStudyPhotos.set(snapshot,Date.now()+60000);return photo||null;},()=>{if(active())failedStudyPhotos.set(snapshot,Date.now()+60000);return null;}).finally(()=>pendingStudyPhotos.delete(snapshot));
 pendingStudyPhotos.set(snapshot,task);return task;
}
function boundedResult(task,ms){
 let timer;return Promise.race([Promise.resolve(task).catch(()=>null),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),ms);})]).finally(()=>clearTimeout(timer));
}
function photoState(snapshot){return studyPhotos.has(snapshot)?'ready':pendingStudyPhotos.has(snapshot)?'preparing':(failedStudyPhotos.get(snapshot)||0)>Date.now()?'unavailable':'idle';}
function preparePhoto(snapshot,options={}){
 if(!snapshot)return Promise.resolve(null);
 const {location,code,source}=reportIdentity(snapshot,options.doc);
 if(!code)return Promise.resolve(null);
 const active=options.active||(()=>true);
 return pendingPhoto(snapshot,()=>selectPhoto(snapshot.dashboard?.station,code,location,active,snapshot,false,source),active);
}
function flagForStudy(snapshot,code){
 if(!code||!validCodes.has(code))return Promise.resolve(null);
 const cached=studyFlags.get(snapshot);if(cached?.code===code)return cached.promise;
 const p=(async()=>{
  const primary=await timed(signal=>imageData('https://flagcdn.com/w160/'+code+'.png',signal),3000);
  if(primary)return primary;
  return timed(signal=>imageData('https://flagcdn.com/w320/'+code+'.png',signal),2000);
 })();
 const entry={code,promise:p};studyFlags.set(snapshot,entry);
 p.then(flag=>{if(!flag&&studyFlags.get(snapshot)===entry)studyFlags.delete(snapshot);},()=>{if(studyFlags.get(snapshot)===entry)studyFlags.delete(snapshot);});
 return p;
}
async function loadPrintPhoto(d,photo,ms=8000){
 if(!photo?.data)return null;
 const img=d.createElement('img');img.referrerPolicy='no-referrer';img.src=photo.data;
 const decoded=await boundedResult(Promise.resolve().then(()=>img.decode()).then(()=>true),ms);
 return decoded&&img.complete&&usablePhotoSize(img.naturalWidth,img.naturalHeight)?img:null;
}
// Only country-level queries here. Never promote a national result to city scope.
async function nationalCover(d,code,snapshot,active,deadline){
 const direct=verifiedDirect(code,'');
 const providers=[
  ['Wikimedia',()=>nationalPhoto(code)],
  ['Pixabay',()=>pixabayPhoto(code,snapshot)],
  ['Unsplash',()=>unsplashPhoto(code,snapshot)],
  ['Openverse',()=>openversePhoto(code)],
  ...verifiedCommonsCandidates(code,'').map(p=>['Wikimedia original',()=>directPhoto(p)]),
  ...(direct?.scope==='national'?[['Pexels',()=>directPhoto(direct)]]:[])
 ];
 const running=()=>active()&&Date.now()<deadline;
 return firstQualified(providers.map(([name,load],i)=>async()=>{
  const label=name+' national';
  photoNote(snapshot,label+' search');
  // Reserve a turn for each remaining provider even on a slow connection.
  const ms=Math.min(8000,Math.ceil((deadline-Date.now())/(providers.length-i)));
  const candidate=await boundedResult(Promise.resolve().then(load),Math.max(1,ms));
  if(!candidate||candidate.scope!=='national'||!running()){
   photoNote(snapshot,label+' unavailable');
   return null;
  }
  const image=await loadPrintPhoto(d,candidate,Math.min(3000,deadline-Date.now()));
  if(!image){photoNote(snapshot,label+' failed print verification');return null;}
  photoNote(snapshot,label+' verified');
  return {image,photo:{...candidate,geography:names.of(code.toUpperCase())}};
 }),running);
}
async function prepare(frame,snapshot,options={}){
 const d=frame.contentDocument,h=d?.querySelector('header');if(!h)return {photo:false};
 const {code,location}=reportIdentity(snapshot,d);
 const started=Date.now(),budget=options.waitMs??PHOTO_SEARCH_BUDGET_MS;
 const localUntil=started+Math.min(budget,54000);
 const active=()=>frame.isConnected&&frame.contentDocument===d&&!options.signal?.aborted&&(!options.active||options.active());
 const photoTask=options.photo?preparePhoto(snapshot,{doc:d,active:()=>active()&&Date.now()<localUntil}):null;
 const flagTask=boundedResult(flagForStudy(snapshot,code),5500);
 // Never cache a timed-out print result. A later export can reuse a qualified photo or retry.
 let [flag,photo]=await Promise.all([flagTask,options.photo?boundedResult(photoTask,Math.min(budget,54000)):null]);
 if(!frame.isConnected||frame.contentDocument!==d||options.signal?.aborted)return {photo:false};
 let loaded=photo?await loadPrintPhoto(d,photo):null,renderFailed=Boolean(photo&&!loaded);
 if(renderFailed){
  const failedProvider=photo.provider;
  studyPhotos.delete(snapshot);
  const remaining=Math.min(8000,budget-(Date.now()-started)-32000);
  const retryUntil=Date.now()+remaining;
  // A blocked or broken Unsplash image must not prevent another provider from being tried.
  if(failedProvider==='Unsplash'&&remaining>1000&&(!options.active||options.active())){
   photo=await boundedResult(selectPhoto(snapshot.dashboard?.station,code,location,()=>active()&&Date.now()<retryUntil,snapshot,true),remaining);
   loaded=photo?await loadPrintPhoto(d,photo):null;
   if(loaded)studyPhotos.set(snapshot,photo);
  }
  if(!loaded)photoNote(snapshot,'Selected photograph failed print-frame image verification');
 }
 // Never cache a fallback as a local match. Retry local discovery on later exports.
 if(options.photo&&!loaded&&code&&active()&&budget>=1000){
  const fallback=await nationalCover(d,code,snapshot,active,started+budget);
  if(fallback){loaded=fallback.image;photo=fallback.photo;}
 }
 if(!frame.isConnected||frame.contentDocument!==d||options.signal?.aborted)return {photo:false};
 makeCover(d,snapshot,flag,loaded?photo:null,loaded);
 // The image decoded inside the actual print document, not merely in the parent page.
 const hero=d.querySelector('.kq-cover-photo-main');
 const verified=Boolean(loaded&&hero===loaded&&hero.complete&&usablePhotoSize(hero.naturalWidth,hero.naturalHeight));
 await boundedResult(Promise.allSettled([...d.querySelectorAll('.kq-cover-flag')].map(img=>img.decode?.())),500);
 return {photo:verified,scope:verified?photo.scope:null,state:verified?'ready':renderFailed?'render_failed':photoState(snapshot)};
}
const api={prepare,makeCover,countryCode,allowedLicense,reviewedLandmark,wikiImageUrl,landmarks,verifiedDirect,firstQualified,reuseStudyPhoto,preparePhoto,photoState,pendingPhoto,boundedResult,photoDiagnostic,coverArt,PHOTO_SEARCH_BUDGET_MS,davaoStation,selectPhoto,verifiedCommonsCandidates,photoLocality,localityMatch,usablePhotoSize,unsplashPhoto,loadPrintPhoto,buildingPhotoEvidence,photoPlaceEvidence,flagForStudy};if(typeof module==='object'&&module.exports)module.exports=api;else root.KQReportCover=api;
})(typeof window!=='undefined'?window:globalThis);
