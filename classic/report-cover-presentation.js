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
async function timed(fn,ms,outerSignal){
 if(outerSignal?.aborted||ms<=0)return null;
 const ctl=new AbortController(),cancel=()=>ctl.abort();let timer;
 outerSignal?.addEventListener('abort',cancel,{once:true});
 try{return await Promise.race([Promise.resolve().then(()=>fn(ctl.signal)).catch(()=>null),new Promise(resolve=>{ctl.signal.addEventListener('abort',()=>resolve(null),{once:true});timer=setTimeout(cancel,ms);})]);}
 finally{clearTimeout(timer);outerSignal?.removeEventListener('abort',cancel);ctl.abort();}
}
async function imageData(url,signal,cache='no-store'){if(!url)return null;const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache});if(!r.ok)return null;const b=await r.blob();if(!/^image\/(?:jpeg|png|webp)$/.test(b.type)||b.size>8*1024*1024)return null;return await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result);rd.onerror=reject;rd.readAsDataURL(b);});}
async function localPhoto(station,code,locality){
 const {lat,lon}=station||{};if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 return timed(async signal=>{
  // Approximate weather station position only; no filename, account, or EPW content is transmitted.
  const query=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'geosearch',ggsprimary:'all',ggsnamespace:'6',ggscoord:lat.toFixed(2)+'|'+lon.toFixed(2),ggsradius:'10000',ggslimit:'50',prop:'imageinfo|coordinates',iiprop:'url|mime|size|extmetadata',iiurlwidth:'1920',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|Restrictions|ImageDescription'});
  const res=await fetch('https://commons.wikimedia.org/w/api.php?'+query,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)return null;
  const payload=await res.json(),candidates=[];
  for(const p of Object.values(payload.query?.pages||{})){
   const i=p.imageinfo?.[0],m=i?.extmetadata||{},title=String(p.title||'').replace(/^File:/,'').replace(/_/g,' ');
   const description=text(m.ImageDescription?.value).slice(0,700),label=title+' '+description;
   const license=text(m.LicenseShortName?.value),artist=text(m.Artist?.value);
   if(!i||!/^image\/(?:jpeg|png|webp)$/.test(i.mime)||!usablePhotoSize(i.width,i.height)||!allowedLicense(license)||!artist||artist.length>200||m.Restrictions?.value||!p.coordinates?.length)continue;
   if(!buildingPhotoEvidence(label)||!photoPlaceEvidence(code,null,label))continue;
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
async function directPhoto(p,outerSignal){if(!p||!buildingPhotoEvidence(p.title))return null;const url=urlAt(p.url,'images.pexels.com')||wikiImageUrl(p.url);if(!url)return null;
 const data=await timed(signal=>hdImage(url,signal),4500,outerSignal);return data?{...p,data}:null;
}
function reviewedLandmark(code,location){const s=String(location||'');if(code==='id'&&/\bsurabaya\b/i.test(s))return reviewed.surabaya;if(code==='es'&&/\bmadrid\b/i.test(s))return {...reviewed.es,scope:'city'};return reviewed[code]||null;}
const metadataCooldown=new Map();
function metadataLimited(host,response){
 if(response.status!==429&&response.status!==503)return;
 const retry=response.headers?.get('Retry-After'),seconds=Number(retry),date=Date.parse(retry||'');
 const delay=retry&&Number.isFinite(seconds)?seconds*1000:Number.isFinite(date)?date-Date.now():60000;
 metadataCooldown.set(host,Date.now()+Math.max(30000,delay));
}
async function jsonAPI(host,params,signal){
 if((metadataCooldown.get(host)||0)>Date.now()||signal?.aborted)return null;
 const query=new URLSearchParams({action:'query',format:'json',origin:'*',...params});
 const res=await fetch('https://'+host+'/w/api.php?'+query,{signal,credentials:'omit',referrerPolicy:'no-referrer'});
 if(!res.ok){metadataLimited(host,res);return null;}return res.json();
}
// Accept useful native-resolution portrait or landscape photos; never upscale.
function usablePhotoSize(w,h){return Number.isFinite(w)&&Number.isFinite(h)&&Math.min(w,h)>=720&&Math.max(w,h)>=1200;}
async function hdImage(url,signal,cache){
 // Download directly to this browser only. Keep the original downloaded bytes;
 // no upscaling, server upload, localStorage, IndexedDB or persistent image cache.
 const data=await imageData(url,signal,cache);if(!data)return null;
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
 const architecture=buildingPhotoEvidence(evidence),scenery=p.allowScenery&&scenicPhotoEvidence(evidence);
 if((!architecture&&!scenery)||p.place&&!photoPlaceEvidence(p.place.code,p.place.locality,evidence))return null;
 if(!i||!/^image\/(?:jpeg|png|webp)$/.test(i.mime)||!usablePhotoSize(i.width,i.height)||!allowedLicense(license)||!artist||artist.length>300||m.Restrictions?.value||!source||(/^CC /i.test(license)&&!licenseUrl))return null;
 for(const url of [...new Set([wikiImageUrl(i.thumburl),wikiImageUrl(i.url)].filter(Boolean))]){
  try{const data=await hdImage(url,signal);if(data)return {...p,data,artist,license,licenseUrl,source,visualKind:architecture?'architecture':'landscape'};}catch{if(signal.aborted)break;}
 }
 return null;
}
async function loadReviewed(p,outerSignal){if(!p||!buildingPhotoEvidence(p.title))return null;return timed(signal=>photoForFile(p.file,{...p,verified:true},signal),7000,outerSignal);}
async function nationalPhoto(code,outerSignal){
 if(!code)return null;
 const known=await loadReviewed(reviewed[code],outerSignal);if(known)return known;
 const article=landmarks[code];const country=names.of(code.toUpperCase());if(!country)return null;
 return timed(async signal=>{
  // Prefer a free lead image; try additional landmark photos if the lead is unsuitable.
  const lead=article?await jsonAPI('en.wikipedia.org',{titles:article,redirects:'1',prop:'pageimages|pageprops',piprop:'name',pilicense:'free'},signal):null;
  const page=Object.values(lead?.query?.pages||{}).find(p=>p.pageimage&&!p.pageprops?.disambiguation&&!p.missing);
  const p={title:(page?.title||article||'Architecture')+', '+country,scope:'national',place:{code,locality:null},geography:country,allowScenery:true};
  if(page){try{const q=await photoForFile(page.pageimage,p,signal);if(q)return q;}catch{if(signal.aborted)return null;}}
  // For unambiguous named landmarks, request files explicitly mentioning both landmark and country.
  const queries=[...(article?['"'+article.replace(/"/g,'')+'" "'+country+'" filetype:bitmap']:[]), '"'+country+'" (architecture OR building OR skyline OR landmark OR landscape OR coast OR mountain) filetype:bitmap'];
  for(const srsearch of queries){if(signal.aborted)break;const results=await jsonAPI('commons.wikimedia.org',{list:'search',srnamespace:'6',srlimit:'8',srsearch},signal).catch(()=>null);
  for(const item of results?.query?.search||[]){
   const f=String(item.title||'').replace(/^File:/,'');
   if(!/\.(jpe?g)$/i.test(f))continue;
   const evidence=f+' '+String(item.snippet||'').replace(/<[^>]*>/g,' ');
   try{const q=await photoForFile(f,{...p,evidence,title:f.replace(/\.[^.]+$/,'').replace(/_/g,' ')},signal);if(q)return q;}catch{if(signal.aborted)break;}
  }}
  return null;
 },10000,outerSignal);
}
const photoDiagnostics=new WeakMap();
function photoDiagnostic(snapshot){return (photoDiagnostics.get(snapshot)||[]).join('; ');}
function photoNote(snapshot,message){if(snapshot)photoDiagnostics.set(snapshot,[...(photoDiagnostics.get(snapshot)||[]),message]);}
// Total budget for cover selection and optional network, not full report PDF rendering.
const PHOTO_SEARCH_BUDGET_MS=1500;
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
 const provinces={au:{ACT:'Australian Capital Territory',NSW:'New South Wales',NT:'Northern Territory',QLD:'Queensland',SA:'South Australia',TAS:'Tasmania',VIC:'Victoria',WA:'Western Australia'},jp:{HK:'Hokkaido'},ca:{AB:'Alberta',BC:'British Columbia',MB:'Manitoba',NB:'New Brunswick',NL:'Newfoundland and Labrador',NS:'Nova Scotia',NT:'Northwest Territories',NU:'Nunavut',ON:'Ontario',PE:'Prince Edward Island',QC:'Quebec',SK:'Saskatchewan',YT:'Yukon'},kz:{AKM:'Akmola',AKT:'Aktobe',ALA:'Almaty',ATY:'Atyrau',KAR:'Karaganda',KUS:'Kostanay',KZY:'Kyzylorda',MAN:'Mangystau',PAV:'Pavlodar',SEV:'North Kazakhstan',VOS:'East Kazakhstan',ZAP:'West Kazakhstan',ZHA:'Jambyl'}};
 region=provinces[code]?.[region.toUpperCase()]||region;
 // A selected catalogue archive can expand a short subdivision code from its directory name.
 if(/^[A-Z0-9]{2,4}$/i.test(region)&&archive){const folder=String(archive).split('/').find(v=>v.startsWith(region.toUpperCase()+'_'));if(folder){const expanded=folder.slice(region.length+1).replace(/_/g,' ').trim();if(expanded.length>=4&&expanded.length<=60)region=expanded;}}
 if(!city||city.length>100||region.length>60)return null;
 const dc=code==='us'&&/^(?:DC|D\.C\.|District of Columbia)$/i.test(region)&&/^washington\b/i.test(city);
 return {city,region,dc,allowNational:code!=='us'||dc};
}
function localityMatch(locality,value){
 const hay=' '+localityNorm(value)+' ',city=localityNorm(locality?.city);
 return Boolean(city)&&hay.includes(' '+city+' ');
}
function buildingPhotoEvidence(value){const v=localityNorm(value);return /\b(building|buildings|architecture|architectural|skyline|cityscape|skyscraper|skyscrapers|palace|palaces|cathedral|mosque|church|temple|museum|hotel|library|school|hospital|office|facade|castle|house|houses|residential|apartment|apartments|townhall|city hall|parliament|opera house|railway station|train station|airport terminal|terminal building|fortress|monastery|synagogue)\b/i.test(v)&&!/\b(interior|logo|illustration|ai generated|generative ai|portrait|selfie|diagram|floor plan|rendering|3d render|aerial map|construction site|jewelry|jewellery|necklace|bracelet|earrings?|pendant|gemstone|wedding ring|diamond ring|fashion accessory|product photography|studio product|macro photography|food photography|stock illustration|infographic)\b/i.test(v);}
function photoPlaceEvidence(code,locality,value){
 const country=names.of(code.toUpperCase()),aliases={us:['USA','U.S.A.','United States of America'],gb:['UK','Great Britain'],cz:['Czech Republic'],kr:['Republic of Korea'],ru:['Russian Federation'],tr:['Turkey'],vn:['Viet Nam'],ae:['UAE']};
 if(![country,...(aliases[code]||[])].some(v=>v&&localityMatch({city:v},value)))return false;
 if(locality?.city&&!localityMatch(locality,value))return false;
 if(locality?.region){const core=locality.region.replace(/\s+(?:province|state|county|region|oblast|prefecture|territory|department|district|municipality)$/i,'').trim();if(!localityMatch({city:locality.region},value)&&!(core.length>=4&&localityMatch({city:core},value)))return false;}
 return true;
}
function scenicPhotoEvidence(value){const v=localityNorm(value);return /\b(landscape|panorama|mountain|mountains|coast|coastline|harbour|harbor|townscape|streetscape|village|river|lake|forest|desert|glacier|island|valley|waterfront|terrain|countryside|seascape|national park)\b/i.test(v)&&!/\b(interior|logo|flag|coat of arms|illustration|ai generated|generative ai|portrait|selfie|diagram|map|chart|rendering|3d render|jewelry|jewellery|product photography|food photography|infographic)\b/i.test(v);}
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
async function openversePhoto(code,locality=null,outerSignal){
 if(!code)return null;
 const country=names.of(code.toUpperCase());if(!country)return null;
 const landmark=landmarks[code],q=locality?[locality.city,locality.region,country,'architecture'].filter(Boolean).join(' '):(landmark||'architecture')+' '+country;
 return timed(async signal=>{
 const u=new URL('https://api.openverse.org/v1/images/');
 u.search=new URLSearchParams({q,license:'cc0,pdm,by,by-sa',category:'photograph',page_size:'20'}).toString();
 if((metadataCooldown.get(u.hostname)||0)>Date.now())return null;
 const r=await fetch(u,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok){metadataLimited(u.hostname,r);return null;}
 const results=(await r.json()).results||[];
 // Openverse is a discovery index: only accept Commons records whose original
 // file and current license can be checked using the existing Commons verifier.
 for(const p of results.slice(0,12)){
  const source=urlAt(p.foreign_landing_url,'commons.wikimedia.org'),evidence=[p.title,...(p.tags||[]).map(t=>t.name)].join(' ');if(!source||p.mature||!usablePhotoSize(p.width,p.height))continue;
  const match=new URL(source).pathname.match(/^\/wiki\/File:(.+)$/i);if(!match)continue;
  try{const file=decodeURIComponent(match[1]);const photo=await photoForFile(file,{title:String(p.title||file).slice(0,180),scope:photoScope(locality),geography:photoGeography(code,locality),place:{code,locality},allowScenery:!locality?.city,evidence},signal);if(photo)return photo;}catch{if(signal.aborted)break;}
 }
 return null;
 },8000,outerSignal);
}
// Legacy discovery for offline/explicit diagnostics only. Never used by report export.
async function discoverPhoto(station,code,location,active=()=>true,snapshot,skipUnsplash=false){
 if(!code)return null;
 if(snapshot)photoDiagnostics.delete(snapshot);
 const candidate=verifiedDirect(code,location),review=reviewedLandmark(code,location),commons=verifiedCommonsCandidates(code,location),locality=photoLocality(code,location,snapshot?.benchmarking?.reference?.archive||'');
 const regional=locality?.region&&locality.region.length>=4?{city:'',region:locality.region}:null;
 // A report represents an EPW station, not its country. Exhaust city and
 // coordinate-qualified providers before regional searches. An unrelated
 // national landmark is never a report cover fallback; use the designed cover.
 const sources=[
 ...commons.filter(p=>p.scope==='city').map(p=>['Wikimedia reviewed original',()=>directPhoto(p)]),
 ...(review?.scope==='city'?[['Wikimedia reviewed city',()=>loadReviewed(review)]]:[]),
 ['Wikimedia nearby',async()=>{const local=await localPhoto(station,code,locality);return local?{...local,scope:'local'}:null;}],
 ...(locality?[['Pixabay city',()=>pixabayPhoto(code,snapshot,locality)],['Unsplash city',()=>unsplashPhoto(code,snapshot,locality)],['Wikimedia city',()=>cityCommonsPhoto(code,locality)],['Openverse city',()=>openversePhoto(code,locality)]]:[]),
 ...(candidate?.scope==='city'?[['Pexels city',()=>directPhoto(candidate)]]:[]),
 ...(regional?[['Pixabay region',()=>pixabayPhoto(code,snapshot,regional)],['Unsplash region',()=>unsplashPhoto(code,snapshot,regional)],['Wikimedia region',()=>cityCommonsPhoto(code,regional)],['Openverse region',()=>openversePhoto(code,regional)]]:[])
 ];
 const result=await firstQualified(sources.filter(([name])=>!skipUnsplash||!name.startsWith('Unsplash')).map(([name,load])=>async()=>{
  if(!active())return null;
  photoNote(snapshot,name+' search');
  try{const photo=await load();if(photo){photoNote(snapshot,name+' qualified');return photo;}photoNote(snapshot,name+' no qualifying photograph');}
  catch{photoNote(snapshot,name+' unavailable');}
  return null;
 }),active);
 return result;
}


// Optional bounded country pass. Wikidata P297 verifies country identity;
// P18 is discovery only: current Commons image license and photographic
// evidence are still independently checked. No SPARQL or stock quota in export.
async function wikidataCountryPhoto(code,outerSignal){
 const country=names.of(code.toUpperCase());if(!country)return null;
 return timed(async signal=>{
  const found=await jsonAPI('www.wikidata.org',{action:'wbsearchentities',search:country,language:'en',type:'item',limit:'5'},signal);
  const ids=(found?.search||[]).map(v=>v.id).filter(id=>/^Q\d+$/.test(id));if(!ids.length)return null;
  const data=await jsonAPI('www.wikidata.org',{action:'wbgetentities',ids:ids.join('|'),props:'claims'},signal);
  const values=(e,key)=>(e?.claims?.[key]||[]).filter(v=>v.rank!=='deprecated').map(v=>v.mainsnak?.datavalue?.value);
  for(const e of Object.values(data?.entities||{})){
   if(!values(e,'P297').includes(code.toUpperCase()))continue;
   for(const f of values(e,'P18').filter(v=>typeof v==='string'&&/\.(jpe?g|png|webp)$/i.test(v)).slice(0,2)){
    const p=await photoForFile(f,{title:f.replace(/\.[^.]+$/,'').replace(/_/g,' '),scope:'national',geography:country,place:{code,locality:null},evidence:country,allowScenery:true},signal);
    if(p)return p;
   }
  }
  return null;
 },1100,outerSignal);
}
const countryScores=new Map(),countryCooldown=new Map();
const providerPrior={Wikimedia:{p:.6,ms:350},Wikidata:{p:.35,ms:600},Openverse:{p:.2,ms:600}};
const now=()=>root.performance?.now?.()??Date.now();
function updateScore(name,success,ms){const prev=countryScores.get(name)||providerPrior[name];countryScores.set(name,{p:.8*prev.p+.2*(success?1:0),ms:.8*prev.ms+.2*Math.max(1,ms)});}
function countryOrder(){return Object.keys(providerPrior).sort((a,b)=>{const q=k=>{const s=countryScores.get(k)||providerPrior[k];return s.p/(s.ms+1);};return q(b)-q(a);});}
async function indexedPhoto(record,outerSignal){
 if(!record||!root.location?.href||!root.KQCoverIndex?.validEntry(record))return null;
 const url=new URL('./report-cover-assets/'+record.asset,root.location.href);if(url.origin!==root.location.origin)return null;
 const data=await timed(signal=>hdImage(url.href,signal,'force-cache'),800,outerSignal);
 if(!data)return null;
 return {data,title:record.title,artist:record.attribution_text,license:record.license,licenseUrl:record.license_url,source:record.source_url,provider:'Reviewed Wikimedia Commons (bundled)',scope:record.scope,geography:[record.city,record.region,names.of(record.country.toUpperCase())].join(', '),distanceKm:record.distanceKm,provenance:'local_verified_index'};
}
// Only a bounded, optional country-level network pass is permitted after the
// prevalidated local index. The global procedural cover is constructed at print
// time even when every request fails. No stock-API calls in this hot path.
async function selectPhoto(station,code,location,active=()=>true,snapshot,skipUnsplash=false){
 if(!code||!active())return null;
 if(snapshot)photoDiagnostics.delete(snapshot);
 const started=now(),deadline=started+PHOTO_SEARCH_BUDGET_MS-300,remaining=()=>Math.max(0,deadline-now());
 const locality=photoLocality(code,location,snapshot?.benchmarking?.reference?.archive||'');
 const entries=root.KQCoverIndex?.lookup(station,code,locality,snapshot?.reportSource)||[];
 for(const p of entries.slice(0,2)){
  if(!active()||remaining()<150)break;
  const photo=await timed(signal=>indexedPhoto(p,signal),Math.min(800,remaining()));
  if(photo&&active()){photoNote(snapshot,'local_verified_index qualified');return photo;}
 }
 if(!active()||remaining()<150||(countryCooldown.get(code)||0)>Date.now())return null;
 // Sequential requests, rate-conscious and adaptively ranked; no hedging.
 const direct=verifiedCommonsCandidates(code,location).filter(p=>p.scope==='national'||p.scope==='city');
 const country=names.of(code.toUpperCase());
 const routes={
  Wikimedia:async signal=>{for(const p of direct.slice(0,1)){const photo=await directPhoto(p,signal);if(photo)return photo;}return signal.aborted?null:nationalPhoto(code,signal);},
  Wikidata:signal=>wikidataCountryPhoto(code,signal),
  Openverse:signal=>openversePhoto(code,null,signal)
 };
 for(const provider of countryOrder()){
  if(!active()||remaining()<150)break;
  const at=now(),photo=await timed(routes[provider],Math.min(550,remaining()));
  updateScore(provider,Boolean(photo),now()-at);
  if(photo&&active()){
   photoNote(snapshot,'bounded_country_network '+provider+' qualified');
   return {...photo,scope:photo.scope==='city'?'city':'national',geography:photo.geography||country,provenance:'bounded_country_network'};
  }
 }
 countryCooldown.set(code,Date.now()+60000);
 photoNote(snapshot,'bounded_country_network no qualifying photograph');
 return null;
}
// Generated by tools/build-cover-geography.cjs from bundled Natural Earth.
// This immutable projected geometry is resolved at build time, not on export.
const COVER_WORLD_LAND="M257 347L256 348L252 348L248 348L246 348L245 347L249 347L253 347L254 347L255 346L257 347ZM84 346L81 346L78 345L77 345L76 344L77 344L81 344L82 344L84 345L84 346ZM282 343L284 344L285 345L285 346L285 347L282 347L279 348L276 348L273 348L268 348L266 348L266 347L270 347L272 346L273 345L275 344L276 343L277 343L279 343L282 343ZM150 335L152 336L154 335L153 336L152 336L149 336L147 336L148 335L150 335ZM142 335L145 336L144 336L142 336L139 335L141 335L142 335ZM188 333L190 333L192 333L193 334L192 334L190 334L188 334L185 334L184 333L183 333L184 332L186 333L188 333ZM241 331L242 332L241 332L241 333L239 333L237 334L235 334L235 333L233 333L231 333L230 333L230 332L232 332L233 331L235 331L236 331L236 330L236 328L237 328L238 327L239 328L240 329L241 330L241 331ZM258 319L258 320L256 319L255 319L254 320L253 320L252 321L251 322L252 322L252 323L251 323L250 323L249 324L248 324L246 325L246 326L247 327L248 327L249 327L250 328L251 329L252 329L252 330L253 331L254 333L254 334L255 335L255 336L254 336L253 337L250 337L250 338L248 338L246 339L244 339L241 340L239 340L238 341L235 341L232 341L229 341L226 341L227 342L229 342L231 342L232 343L230 344L227 343L225 344L225 345L227 346L229 347L233 347L236 348L239 348L242 349L246 349L250 350L253 350L257 351L258 352L259 352L261 352L264 351L267 351L271 350L274 350L278 350L282 350L286 350L287 350L289 349L294 349L297 349L300 348L304 348L308 348L311 347L309 347L309 346L309 345L305 345L302 346L298 346L298 345L298 344L299 343L301 343L304 343L306 342L308 342L310 341L312 341L315 340L316 340L319 340L321 340L323 340L325 339L327 339L330 338L331 338L333 337L333 336L331 336L332 335L333 335L335 334L337 334L339 334L340 333L341 332L342 332L344 332L345 332L347 332L348 331L350 331L350 332L352 332L355 332L357 331L359 331L360 332L362 332L363 331L365 331L367 331L369 330L371 330L372 330L373 329L375 330L377 329L378 330L379 331L381 330L382 330L383 329L386 329L386 330L388 329L390 329L392 329L393 329L395 329L397 329L398 330L399 331L401 330L403 330L405 330L407 330L409 330L411 330L412 329L414 329L415 329L417 328L418 327L419 327L421 327L421 328L423 328L424 328L426 329L427 329L429 329L429 328L431 327L433 327L434 327L436 326L438 326L439 326L441 325L442 325L444 325L445 324L447 324L448 324L448 323L450 323L451 322L453 322L455 322L456 322L458 322L459 323L459 324L461 324L462 325L464 325L465 325L466 326L468 326L470 326L471 325L473 325L474 325L476 326L478 326L479 326L481 328L481 329L479 329L478 330L478 331L480 331L479 331L479 332L478 333L479 333L481 333L483 333L484 332L485 332L486 331L487 331L487 330L488 329L489 329L491 329L493 329L495 328L496 327L497 326L499 326L500 326L501 325L502 325L503 325L505 325L507 325L508 324L510 324L512 324L513 323L514 324L515 324L517 325L519 324L521 324L522 325L523 324L525 324L526 325L528 325L529 325L531 324L533 325L534 324L535 323L536 323L538 322L539 322L541 322L542 323L544 324L546 324L547 324L549 324L551 324L553 323L554 323L556 323L557 322L558 323L559 323L560 324L562 324L563 324L566 324L568 325L570 324L571 324L572 323L574 323L575 323L577 324L579 323L580 323L582 324L583 324L585 323L587 323L588 323L590 323L592 323L594 323L594 322L594 321L595 322L596 322L596 323L597 324L598 324L600 324L603 324L604 324L606 324L608 324L610 324L612 324L613 325L614 326L616 326L618 327L620 327L623 327L624 327L626 327L627 327L629 327L630 328L632 328L634 328L636 329L637 329L639 330L640 330L642 331L644 331L646 331L648 331L650 331L652 331L654 331L656 332L657 332L657 333L656 334L655 334L654 335L653 336L651 336L650 337L648 337L647 338L646 338L645 339L644 340L643 341L643 342L644 342L645 343L646 344L649 344L649 345L646 345L644 345L640 345L639 346L639 347L638 348L637 348L639 349L640 350L642 350L644 351L646 351L649 352L653 352L654 353L659 354L660 354L665 354L669 354L672 355L672 364L48 364L48 355L50 354L53 354L54 354L55 354L58 355L60 354L65 353L67 354L68 354L71 355L75 355L79 356L86 356L91 356L98 356L103 356L107 356L112 355L106 355L100 354L98 353L94 353L94 352L95 352L95 351L95 350L92 350L91 349L88 349L92 349L96 348L99 349L102 348L105 348L106 347L103 346L101 346L97 345L94 345L91 345L90 344L87 344L86 343L86 341L88 342L91 342L94 342L95 342L98 342L100 342L102 341L104 341L107 341L107 340L106 339L107 339L109 338L110 339L112 339L114 338L117 338L119 338L122 338L124 337L126 337L127 337L128 337L131 337L133 337L135 337L138 337L140 337L143 337L145 337L148 337L150 337L153 337L154 337L156 336L159 337L161 336L163 336L164 336L164 337L165 338L167 337L169 338L172 338L174 338L176 338L178 338L181 338L183 338L186 339L186 338L185 337L182 336L181 336L181 335L180 334L182 334L184 334L186 334L188 334L190 335L191 336L193 336L195 335L198 335L200 335L202 335L204 335L205 334L207 335L209 335L211 335L212 335L215 335L217 336L219 336L220 335L221 335L223 335L225 335L227 336L228 336L230 336L232 336L234 335L236 335L238 335L241 335L242 334L243 334L244 333L243 332L243 331L242 331L242 330L241 330L241 329L241 328L242 328L243 327L243 326L243 325L243 324L244 323L246 323L247 322L248 322L249 321L250 320L251 320L252 320L254 319L255 319L256 319L257 318L258 318L260 318L261 318L260 319L258 319ZM243 301L245 302L247 303L246 304L245 304L244 303L243 304L242 304L240 304L239 304L237 303L235 302L233 302L231 300L232 300L234 301L237 302L238 301L238 300L240 299L241 299L242 300L243 301ZM259 297L260 297L259 298L257 298L256 298L255 299L254 298L256 297L257 297L259 297ZM482 294L479 294L479 293L479 292L481 293L482 293L482 294ZM612 279L614 279L615 279L616 279L617 279L617 281L617 282L616 283L616 282L615 284L614 284L613 283L612 282L612 281L611 279L612 279ZM660 279L660 280L662 279L662 280L661 281L660 282L659 283L660 284L659 284L657 285L657 286L656 288L654 288L654 289L652 289L651 288L649 288L649 287L650 286L652 284L653 284L654 284L656 283L657 282L657 280L658 280L658 279L660 278L660 279ZM663 271L664 273L664 271L665 272L665 273L666 274L668 274L669 273L669 275L668 276L667 276L667 277L666 278L665 280L664 280L663 280L664 278L663 277L661 276L663 275L663 274L663 273L662 272L662 271L661 271L660 269L659 268L660 268L661 269L662 269L663 271ZM650 246L649 247L648 246L647 246L646 245L645 243L644 243L645 243L646 243L647 244L647 245L649 246L650 246ZM669 238L670 239L669 239L668 240L667 239L668 238L669 238ZM671 237L670 237L670 236L671 236L672 236L672 237L671 237ZM48 237L48 236L48 237ZM651 237L650 237L650 236L651 237ZM650 234L650 235L649 235L649 233L650 234ZM447 232L447 234L447 235L447 236L446 235L446 237L446 238L446 239L445 241L444 244L443 247L442 249L442 251L440 252L439 252L438 252L436 251L436 250L436 249L435 247L435 246L435 245L436 245L436 244L437 243L437 242L437 241L436 240L436 238L437 237L437 236L438 236L439 236L440 235L441 234L443 233L443 232L444 232L445 231L445 230L445 229L446 230L447 232ZM609 232L609 233L611 233L612 234L612 235L612 236L612 237L613 237L613 239L613 240L614 241L616 242L617 243L618 243L618 244L619 245L619 247L620 246L621 247L622 249L623 250L624 250L625 252L625 253L625 254L625 255L626 257L626 258L626 259L625 261L625 262L625 263L624 264L623 265L622 267L621 269L621 270L620 271L620 272L620 273L619 273L617 274L615 274L615 275L614 276L612 275L611 275L611 274L610 274L609 275L607 275L606 275L605 274L604 274L603 273L602 272L602 271L601 270L599 270L600 269L600 268L599 269L597 269L598 268L598 267L599 266L599 265L597 267L596 267L596 268L594 268L594 267L593 266L592 265L593 265L591 263L589 263L588 263L585 263L582 263L580 264L579 264L577 265L575 265L575 266L574 267L573 267L572 267L570 267L569 267L568 267L567 268L566 268L565 268L565 269L563 269L562 269L560 268L559 267L559 266L560 266L561 266L561 265L561 264L561 263L560 261L559 260L559 259L559 258L559 257L558 257L558 255L557 254L556 253L557 254L557 252L557 253L558 254L558 253L557 251L557 250L557 249L557 248L557 247L558 246L558 247L559 246L560 245L561 245L562 244L563 244L564 244L565 243L566 243L567 243L568 243L569 242L570 241L571 240L572 240L572 239L572 238L573 236L574 238L575 238L574 237L575 236L576 235L577 234L577 233L578 233L579 233L579 232L580 232L582 233L582 234L584 234L585 234L584 233L585 232L586 231L586 230L587 229L588 229L590 229L590 228L589 228L589 227L591 228L593 229L595 229L596 229L597 229L597 230L596 231L596 232L595 233L595 234L596 235L598 236L600 237L601 238L603 239L604 238L605 237L605 236L605 235L606 234L605 233L606 233L605 232L606 230L606 229L606 228L606 227L607 226L608 227L608 228L608 229L609 230L609 231L609 232ZM641 226L641 227L640 227L640 226L641 226ZM569 226L566 225L568 224L569 225L569 226ZM639 225L638 225L637 225L637 224L638 224L639 225ZM640 225L639 223L638 222L639 222L640 224L640 225ZM576 226L574 226L574 225L575 224L577 223L578 223L580 223L580 222L581 223L580 223L578 224L577 224L576 226ZM564 222L565 222L566 222L566 223L564 223L563 224L562 224L563 223L564 223L564 222ZM573 222L573 223L570 223L568 223L569 222L570 223L571 223L573 222ZM637 222L637 223L636 222L635 221L634 221L635 221L637 222ZM633 221L632 220L631 220L631 219L632 220L633 221ZM548 220L552 220L552 219L555 220L556 221L558 221L561 223L559 223L557 222L555 223L553 222L552 222L550 221L548 221L545 221L544 220L543 220L544 218L546 218L547 219L548 219L548 220ZM594 219L593 220L592 219L593 218L593 217L594 218L594 219ZM630 220L629 219L628 218L628 217L629 218L630 219L630 220ZM623 218L622 218L621 219L620 219L618 218L617 218L617 217L619 218L620 218L620 217L620 218L621 217L622 217L623 216L623 215L624 215L624 216L623 218ZM581 214L580 215L579 214L578 214L580 213L581 214ZM586 213L587 215L585 214L584 214L583 214L582 214L582 213L584 213L586 213ZM625 216L625 215L624 215L623 214L622 213L621 213L622 212L623 213L624 214L625 214L625 215L625 216ZM593 210L593 213L595 214L596 212L598 211L600 211L601 212L603 212L604 213L607 214L611 215L612 216L613 216L613 217L616 219L615 220L615 221L617 222L618 224L619 224L620 225L621 226L620 226L618 226L616 226L615 224L614 224L613 222L611 221L609 222L608 222L609 224L607 224L606 224L604 224L603 222L601 222L601 223L599 223L599 221L600 221L600 219L599 217L596 216L594 216L592 214L591 215L590 214L589 213L591 212L592 212L589 212L589 211L587 210L586 210L589 209L592 209L593 210ZM577 206L576 207L574 208L573 207L570 207L568 208L568 209L570 210L571 210L574 209L574 210L573 210L572 211L571 211L572 214L574 216L573 217L573 218L572 217L573 216L571 216L571 215L570 214L570 213L569 213L569 215L569 218L568 218L567 217L567 216L567 214L566 214L566 213L567 212L567 210L568 208L568 207L570 206L571 206L573 206L575 206L577 205L577 206ZM583 206L583 208L582 207L582 208L583 209L582 210L581 208L581 206L581 205L582 204L582 205L583 205L583 206ZM543 218L542 218L540 217L538 215L537 214L536 213L535 212L534 209L532 208L532 206L531 205L529 204L528 202L527 201L525 199L526 199L529 199L531 201L532 202L533 203L534 204L536 204L538 206L539 207L540 208L539 209L540 210L541 210L541 211L542 212L543 212L544 213L543 215L543 218ZM564 205L566 206L564 207L564 208L564 209L562 211L562 212L561 215L561 214L559 215L558 214L557 214L556 213L554 214L554 213L552 213L551 213L551 211L550 210L549 209L549 207L549 206L550 205L551 205L553 205L553 203L554 203L556 203L557 201L558 200L559 200L560 199L561 197L562 196L563 196L564 197L564 198L565 198L567 199L566 199L565 199L566 200L564 201L563 202L565 204L564 205ZM579 193L579 195L579 196L579 197L578 195L577 196L578 198L577 198L575 197L575 196L575 195L574 194L574 195L573 195L572 196L571 196L572 194L573 194L574 193L575 194L576 193L576 192L577 192L577 191L579 192L579 193ZM501 197L499 198L498 196L498 194L499 191L500 192L501 193L502 195L502 197L501 197ZM254 190L253 191L253 190L253 189L254 189L254 190ZM575 190L574 191L574 192L573 192L572 191L573 190L573 189L574 189L574 190L575 189L575 190ZM565 192L563 194L564 192L565 191L566 190L567 188L567 190L566 191L565 192ZM571 187L572 188L573 188L573 189L571 190L571 189L572 188L571 187ZM578 187L578 189L577 188L577 189L577 190L576 190L576 189L575 188L576 188L575 186L577 186L578 187ZM571 185L570 187L569 186L569 185L570 185L571 185ZM570 176L571 176L572 176L572 177L572 178L572 180L571 180L571 182L571 183L572 183L573 183L575 184L575 185L575 186L574 185L573 185L572 184L570 184L569 184L569 183L570 183L569 182L569 183L568 182L568 181L568 180L569 180L569 177L569 176L570 176ZM246 176L246 177L245 177L244 177L243 176L244 176L245 176L246 176ZM227 177L226 177L225 177L224 176L225 176L226 176L227 176L228 177L227 177ZM234 174L236 174L237 174L238 174L239 174L239 175L240 175L241 175L242 176L241 176L240 176L239 176L238 176L237 176L236 178L236 177L235 176L234 177L233 176L232 177L231 176L233 176L234 176L235 176L234 175L234 174L233 174L233 173L234 174ZM551 176L550 176L548 176L548 174L549 174L551 173L552 173L552 174L552 175L551 176ZM90 175L90 174L89 174L90 174L90 173L91 173L91 174L92 174L91 175L90 175ZM89 172L88 172L89 172L90 172L89 172ZM88 171L87 171L88 171ZM87 171L86 171L86 170L87 171ZM84 170L83 170L83 169L84 169L84 170ZM222 169L223 169L224 169L225 169L226 170L227 171L228 171L229 172L230 172L231 173L230 173L229 174L228 173L225 174L226 173L226 172L225 172L224 172L224 171L223 171L221 170L220 170L218 170L218 169L217 169L215 170L214 170L213 170L214 170L214 169L215 169L216 168L217 168L219 168L220 168L222 169ZM226 167L225 167L225 166L224 165L224 164L225 164L226 166L226 167ZM570 169L569 170L568 168L568 167L569 165L571 164L571 165L571 166L570 169ZM225 162L223 162L224 161L225 161L225 162ZM227 162L226 163L226 162L225 161L227 162ZM593 149L594 149L593 150L592 150L591 150L591 151L589 151L589 150L590 149L591 149L592 148L593 149ZM420 146L419 147L417 148L416 148L416 147L417 147L418 147L420 146ZM401 146L402 147L403 147L405 147L406 147L405 147L403 147L401 147L401 146ZM387 142L386 143L387 144L386 145L385 144L384 144L382 143L382 142L384 142L386 142L387 142ZM376 137L377 138L377 140L376 140L375 141L375 140L375 138L374 137L375 137L376 137ZM604 144L604 145L604 146L603 147L601 148L598 148L595 150L594 149L594 148L591 148L589 149L587 149L589 151L588 153L587 154L586 154L586 152L585 151L584 150L586 150L587 149L589 148L590 147L593 146L595 146L597 143L598 144L601 142L602 142L603 140L602 138L603 137L605 136L606 139L606 140L604 142L604 144ZM377 135L376 136L375 136L375 135L375 134L376 133L377 135ZM609 131L611 132L612 131L612 133L610 133L608 135L605 134L605 136L603 136L602 134L603 133L605 133L606 130L606 129L608 131L609 131ZM250 127L251 128L253 128L252 128L251 128L249 128L248 127L249 126L250 127ZM253 123L252 123L250 122L248 122L249 121L251 122L253 123ZM146 124L145 124L142 123L140 122L138 121L137 120L138 120L139 120L140 121L142 121L143 121L143 122L145 123L146 124ZM263 120L262 122L263 121L264 121L263 122L265 123L266 122L267 123L267 124L268 124L268 125L269 126L268 127L267 127L266 127L266 125L264 127L263 127L264 126L263 125L261 126L257 125L258 124L257 124L259 123L261 120L262 119L263 119L264 119L263 120ZM130 114L132 114L131 116L133 118L132 118L131 117L130 116L129 115L129 114L130 114ZM609 120L611 123L608 123L607 125L609 127L609 128L607 127L606 128L606 127L606 125L606 123L606 122L606 120L605 118L606 116L607 115L607 114L608 115L608 117L608 118L609 120ZM348 117L345 118L343 118L344 116L343 115L346 113L347 112L348 112L350 113L349 115L350 116L348 117ZM382 112L381 113L379 112L379 111L381 111L382 112ZM95 109L93 110L92 109L92 108L93 108L94 108L96 108L95 109ZM355 106L353 108L355 108L357 108L356 109L355 111L356 111L358 113L359 114L360 116L361 116L363 117L363 118L362 118L363 119L361 120L359 120L356 120L355 120L354 121L352 121L351 121L350 121L353 119L354 119L351 119L351 118L353 117L352 116L352 115L355 115L355 114L354 113L352 113L351 113L352 112L351 111L350 112L350 110L349 110L350 108L351 106L353 107L355 106ZM73 104L72 104L71 104L70 104L71 103L73 103L73 104ZM223 100L222 101L221 101L221 100L222 100L223 100ZM218 99L216 100L215 100L214 100L216 99L218 99ZM62 97L63 98L64 98L66 98L68 98L67 98L66 99L65 98L64 98L63 98L62 98L62 97ZM212 94L213 95L214 95L215 95L217 96L218 96L219 97L220 97L221 98L220 98L217 98L216 97L214 98L212 99L211 98L209 98L210 97L211 96L211 94L212 94ZM335 93L334 94L336 95L334 96L329 98L328 98L325 98L321 97L322 96L318 96L322 95L321 95L318 94L319 93L322 93L324 94L327 93L329 94L332 93L335 93ZM229 92L227 92L226 91L227 90L228 90L230 90L230 91L229 92ZM57 93L58 93L57 92L62 92L66 94L64 94L61 95L61 96L60 97L59 97L57 96L55 95L53 94L51 95L50 94L50 93L48 94L49 95L48 95L48 88L52 90L57 92L57 93ZM194 88L193 89L191 88L189 88L187 88L189 87L190 86L192 87L193 87L193 88L194 88ZM672 85L670 85L672 84L672 85ZM50 85L48 85L48 84L50 84L52 84L52 85L50 85ZM203 88L203 89L205 88L207 89L207 90L209 92L210 90L212 89L212 87L214 87L217 87L219 88L219 89L218 90L219 91L219 92L216 93L213 93L211 93L211 94L209 95L209 96L207 97L204 97L203 98L203 99L201 99L199 100L197 102L196 104L196 106L198 106L199 108L200 109L202 109L206 109L207 110L209 111L211 111L213 112L216 112L217 112L217 114L218 116L219 118L221 119L223 119L224 117L223 114L222 113L224 112L226 111L227 110L227 109L226 107L224 106L226 104L225 103L225 100L226 100L229 100L231 100L232 100L234 100L236 101L236 102L239 102L239 104L240 106L241 106L243 107L245 106L247 104L248 103L249 105L252 107L254 109L253 110L255 111L257 112L260 113L261 113L261 115L263 115L263 116L263 118L262 118L261 119L258 119L256 121L253 121L249 121L247 121L245 121L243 122L241 123L239 125L237 127L238 127L241 124L245 123L247 123L249 124L247 125L248 127L248 128L251 129L253 128L255 127L255 128L256 128L254 130L250 131L249 131L247 133L245 132L245 131L248 129L246 130L244 130L242 131L240 132L238 132L237 133L237 134L237 135L238 136L239 136L238 135L239 135L239 136L238 136L237 136L235 136L234 137L232 137L235 137L233 138L232 138L232 137L231 138L232 138L231 139L230 141L230 140L229 140L230 141L229 142L228 143L229 142L228 142L228 140L227 141L228 142L227 142L228 142L228 144L229 145L229 146L228 148L226 148L225 149L224 149L223 150L223 151L221 152L220 152L219 154L219 155L219 156L220 157L220 159L221 161L221 163L221 164L220 165L219 164L218 163L217 162L217 160L216 160L217 159L216 158L215 156L214 156L212 157L211 156L210 155L208 156L207 155L205 155L205 156L205 157L204 157L204 158L202 157L201 157L200 157L198 156L197 157L196 157L194 158L193 159L192 160L191 161L191 162L191 163L192 163L191 165L191 166L191 168L190 169L191 170L191 171L192 172L193 174L193 175L194 175L196 176L196 177L198 176L199 176L200 176L202 175L203 175L203 174L203 172L204 172L205 171L207 171L208 171L209 171L210 171L209 172L209 173L208 174L208 175L208 176L207 176L207 177L207 178L207 179L207 180L206 180L206 181L207 181L208 181L208 180L208 181L209 181L210 181L211 180L212 180L213 180L213 181L214 181L215 181L215 182L216 182L216 183L215 184L215 185L215 186L215 187L215 188L215 189L215 190L216 191L217 191L218 192L219 193L220 193L220 192L221 192L222 191L223 191L223 192L224 192L225 192L226 193L227 193L228 192L229 192L229 191L229 190L230 189L231 189L231 188L233 189L234 188L235 187L236 186L236 187L237 187L236 188L235 188L236 189L236 190L235 191L236 192L237 191L236 190L236 189L238 188L238 187L239 187L239 188L241 188L242 189L242 190L243 190L245 190L246 190L248 191L249 190L251 189L253 189L251 190L252 191L253 191L255 192L255 193L256 193L256 194L258 194L259 195L259 196L260 197L261 198L263 198L265 198L266 198L267 198L268 199L270 200L270 201L271 201L271 202L272 205L273 205L273 206L272 208L273 208L276 208L276 210L277 209L279 210L282 211L283 212L283 213L285 212L288 213L291 213L293 214L295 216L297 217L298 217L299 217L300 220L300 221L299 224L298 225L296 227L295 229L293 231L292 232L293 235L292 238L292 239L291 240L291 242L289 244L289 246L288 247L287 248L285 248L283 248L281 249L279 250L277 251L276 253L276 254L276 255L276 257L275 258L274 259L272 262L271 263L269 264L269 266L267 267L267 268L265 269L264 268L263 268L261 268L260 268L259 267L259 268L261 269L261 270L262 271L262 272L260 274L257 275L254 275L252 275L252 276L252 278L252 279L251 279L249 279L248 279L247 279L247 281L249 281L250 282L248 282L247 283L247 285L246 286L245 286L243 287L243 288L245 290L246 290L246 291L244 292L242 294L241 295L240 296L241 298L242 299L241 299L240 299L239 299L237 300L237 301L236 301L234 301L232 300L230 299L230 297L230 296L229 295L229 292L230 291L232 289L229 289L231 287L231 284L233 285L234 281L233 281L232 283L231 283L232 280L232 277L233 276L233 274L232 272L233 272L234 270L235 267L236 264L236 262L236 260L236 258L237 256L237 253L238 249L239 245L238 242L238 240L236 239L236 238L233 236L230 234L228 233L228 232L228 231L226 229L225 226L223 223L222 222L222 220L220 219L219 219L220 218L219 216L219 215L221 214L222 213L221 212L221 213L220 212L220 211L220 210L221 208L221 207L222 206L223 206L223 205L224 205L224 204L224 203L225 203L226 202L226 201L226 200L226 198L226 196L225 195L224 195L224 194L224 193L223 192L222 193L221 194L221 195L220 195L220 194L219 195L218 194L217 194L216 194L215 193L215 192L214 192L213 191L212 191L211 190L212 189L211 189L211 188L210 188L210 187L209 186L208 186L208 185L209 186L209 185L208 185L207 185L206 185L205 185L204 185L204 184L203 184L202 184L201 184L200 183L198 181L197 180L196 180L195 180L194 181L193 181L191 180L190 180L188 179L187 179L185 178L184 177L183 177L182 177L181 176L180 176L178 175L177 173L177 172L178 171L177 170L177 169L176 169L175 167L173 165L172 164L171 164L170 163L171 162L170 162L169 161L168 160L167 160L166 159L165 158L165 157L164 156L164 155L164 154L163 153L162 153L161 153L161 154L161 156L162 156L163 158L164 158L164 159L165 160L165 161L167 162L167 163L168 164L168 165L168 166L169 166L170 167L170 168L169 168L169 167L168 166L166 166L166 165L166 164L165 163L165 162L163 162L163 161L162 161L161 160L162 159L162 158L161 157L160 157L159 156L158 155L158 153L157 152L157 151L156 150L155 150L155 149L154 149L153 148L151 148L151 147L149 145L148 143L147 142L146 140L145 139L144 138L145 137L145 135L144 134L145 132L145 129L145 127L144 125L144 124L147 125L148 126L148 124L147 123L143 121L142 121L139 120L138 118L138 117L136 117L136 115L134 114L134 113L133 112L131 112L131 110L129 109L128 107L126 107L123 107L121 107L118 105L116 104L113 104L110 104L107 103L105 102L103 103L103 104L102 104L100 105L99 105L97 105L97 104L98 103L99 102L97 103L96 104L93 105L94 106L93 107L91 108L89 108L89 109L86 110L85 111L83 112L82 112L81 112L79 113L77 113L74 114L74 113L76 113L78 112L80 111L82 111L83 110L85 109L87 108L87 107L88 106L86 106L85 106L84 107L83 106L82 106L80 106L79 106L79 105L78 104L76 104L75 104L73 103L73 102L72 101L73 100L74 99L75 99L76 98L77 99L79 98L80 98L81 97L80 96L81 96L80 96L78 96L77 96L74 96L72 96L71 95L69 94L71 93L75 93L76 93L80 93L78 92L76 92L75 91L73 90L71 90L72 89L75 89L77 88L78 87L79 86L81 86L84 85L86 85L89 84L91 85L92 85L93 85L96 85L96 86L99 86L100 86L104 86L107 86L109 87L111 86L114 87L116 87L119 88L122 88L123 89L125 88L127 87L130 88L132 87L135 86L136 87L138 87L138 86L139 86L142 88L144 86L145 88L147 87L149 87L152 88L156 88L159 89L160 89L163 89L160 90L163 91L168 90L169 90L171 91L173 90L171 90L173 89L175 89L176 89L177 89L179 90L181 90L184 91L187 90L189 91L189 89L191 89L193 90L193 91L194 90L196 90L197 88L195 87L193 87L193 85L195 83L197 84L199 84L201 86L200 87L203 88ZM162 81L161 82L165 82L168 82L169 82L171 82L172 84L173 83L172 81L174 81L175 81L177 82L178 84L179 85L182 86L185 87L182 88L183 88L182 89L179 89L176 88L174 88L171 89L166 89L164 89L163 88L160 88L159 88L157 87L158 87L160 86L163 86L165 86L162 86L158 86L156 86L155 85L159 84L156 84L153 84L154 83L156 82L160 81L162 81ZM179 81L177 82L175 81L175 80L178 80L179 81ZM228 81L228 82L226 82L224 82L222 82L220 81L220 80L221 80L225 80L228 81ZM210 81L211 82L213 81L217 80L220 82L220 83L223 83L225 82L229 83L231 84L232 84L235 84L237 85L241 86L242 86L244 88L241 89L245 90L248 90L250 92L253 92L252 93L249 95L247 95L244 93L242 93L242 94L244 95L246 96L247 96L248 98L247 99L245 99L241 98L243 99L245 100L245 101L241 100L237 99L235 98L233 97L230 96L225 97L224 96L225 95L228 95L232 95L231 94L232 93L234 91L233 90L230 89L227 89L228 88L226 87L225 87L223 86L222 87L219 87L213 87L209 86L206 86L205 85L207 85L204 85L204 83L205 81L207 81L211 80L210 81ZM186 80L188 80L191 80L192 81L190 81L193 82L192 84L190 84L188 84L187 84L182 82L186 82L184 81L186 80ZM609 81L606 81L603 81L602 81L604 80L606 80L609 81ZM198 82L197 83L195 83L194 82L194 81L194 80L196 80L200 80L203 80L201 82L198 82ZM151 84L147 85L146 84L142 83L144 81L145 80L143 79L149 79L152 79L156 79L158 80L160 81L158 81L153 82L151 84ZM621 78L619 79L616 78L613 78L614 77L617 77L621 78ZM198 78L197 79L194 79L192 78L193 77L196 77L197 77L198 78ZM611 77L610 78L604 78L601 79L597 78L598 76L601 76L605 76L611 77ZM189 75L191 76L191 77L190 78L187 78L185 78L185 77L182 77L182 76L184 76L187 75L189 75ZM172 76L173 77L175 76L176 76L177 77L176 78L170 78L165 79L163 79L163 78L166 78L158 78L156 78L158 76L160 75L165 76L168 77L171 77L168 76L170 75L172 75L172 76ZM460 85L459 86L453 85L449 84L449 83L451 83L451 82L454 80L453 80L457 79L456 78L460 77L466 76L472 76L475 75L478 75L479 75L478 76L472 77L467 78L461 79L459 81L456 83L456 84L460 85ZM196 74L198 75L201 75L203 75L202 76L204 77L205 77L208 77L210 77L213 77L217 77L219 77L221 77L222 78L221 79L218 79L216 79L211 79L207 79L204 79L200 78L199 77L199 76L197 76L194 76L192 75L192 74L196 74ZM159 73L158 75L157 75L155 75L152 76L149 76L147 76L150 75L154 74L156 74L159 73ZM545 75L546 75L547 75L553 75L556 76L558 77L557 77L555 78L551 79L550 79L552 80L554 80L556 80L557 81L558 80L560 80L566 80L566 81L574 82L574 80L577 81L580 80L583 81L584 83L583 83L585 85L588 85L589 83L592 84L595 84L598 84L600 84L602 84L601 82L603 82L619 83L621 84L625 85L632 85L636 85L637 86L637 87L639 88L641 87L644 87L648 88L651 87L654 89L656 88L655 87L661 87L665 87L670 88L672 88L672 95L670 96L668 96L669 97L670 98L671 99L671 100L667 100L663 101L661 101L658 102L656 103L655 104L653 103L648 104L647 104L646 104L643 104L643 105L641 107L641 108L643 108L643 111L641 111L640 112L641 113L638 114L637 116L635 116L634 118L632 120L631 118L630 116L629 112L630 110L632 109L632 108L635 107L638 105L641 103L644 102L645 100L643 100L642 101L638 103L636 101L632 102L627 104L629 105L625 106L622 106L622 105L620 105L617 105L612 105L606 106L601 109L594 113L597 113L598 114L599 115L601 114L603 114L605 116L605 117L604 119L604 121L603 124L600 127L600 128L597 130L595 132L594 133L591 134L590 134L589 133L587 134L587 135L586 135L585 135L585 136L585 137L584 138L583 138L582 139L581 139L581 140L582 141L584 143L584 144L584 146L584 147L582 148L581 148L579 148L579 147L579 146L579 144L580 144L579 143L578 142L578 143L577 143L577 142L576 142L577 141L577 140L577 139L576 139L575 139L573 139L572 140L570 141L571 140L570 139L572 138L571 137L569 138L567 139L566 140L565 140L564 141L565 142L566 142L566 143L567 144L569 142L571 143L572 143L572 144L570 144L569 145L567 146L567 147L568 148L569 150L570 152L571 153L571 154L570 155L571 156L572 156L571 158L571 159L570 159L569 161L567 163L566 165L563 167L561 169L559 169L558 169L557 169L556 170L554 171L552 171L551 173L550 173L550 172L550 171L548 170L547 171L545 172L544 174L543 175L544 177L546 179L548 180L549 182L550 185L549 188L548 189L546 190L544 191L542 193L542 192L542 191L541 190L539 190L539 189L538 187L536 186L535 186L535 185L534 185L533 187L532 189L532 191L532 192L533 192L534 194L534 195L535 196L536 196L537 197L538 198L539 200L539 201L539 202L539 203L540 204L541 205L541 206L539 206L538 205L536 203L536 202L535 201L534 200L534 199L534 198L533 197L533 196L533 195L532 194L531 193L530 194L530 192L531 191L531 190L531 188L531 187L531 185L530 184L529 182L529 180L528 179L527 180L525 181L524 181L523 180L524 178L524 176L522 174L521 174L520 172L520 171L520 170L519 170L518 169L517 168L517 169L516 170L515 170L514 170L513 170L511 171L511 172L510 173L507 174L506 176L504 177L502 179L502 180L500 180L499 180L499 182L499 184L499 185L498 187L498 190L497 191L497 192L496 193L495 194L494 194L493 193L492 190L491 188L490 186L489 184L489 183L487 180L487 177L486 175L486 173L486 171L483 172L482 172L480 170L481 169L480 168L478 167L477 167L476 165L475 164L472 164L469 164L467 165L463 164L461 164L459 163L459 161L458 161L457 161L455 162L453 162L451 160L449 160L448 158L447 156L446 156L445 155L444 156L443 156L444 157L443 157L444 159L445 160L446 161L447 162L447 163L447 164L448 164L448 165L448 164L448 163L449 163L449 164L449 165L449 166L450 166L451 166L453 166L454 166L455 165L456 164L457 163L458 162L458 163L458 165L459 166L460 167L461 167L462 167L463 168L463 169L464 169L463 170L463 171L462 171L461 173L460 173L460 174L460 175L459 175L458 176L458 177L456 177L456 178L455 179L454 178L453 179L452 179L451 180L450 180L450 181L449 182L446 183L444 184L443 184L442 184L441 185L440 185L439 185L438 186L437 186L435 186L435 185L435 184L434 182L434 181L434 180L434 179L433 178L432 177L431 176L431 174L430 173L429 173L428 171L428 170L428 169L427 167L426 166L425 166L424 165L425 165L424 164L424 163L423 162L422 161L421 159L420 159L420 158L421 157L420 158L420 159L419 160L418 160L417 159L416 156L417 158L418 160L419 163L420 164L420 165L422 167L422 168L424 170L424 172L424 174L425 176L426 176L427 177L428 179L428 180L429 181L431 183L432 184L433 185L434 185L435 186L435 187L434 188L435 188L436 189L436 190L437 190L439 189L441 189L442 189L443 189L444 188L445 188L446 188L447 188L448 187L449 187L449 188L448 189L448 190L448 192L447 194L446 196L444 199L443 201L441 203L439 204L436 206L435 207L433 210L432 211L431 212L430 212L430 214L429 214L429 216L428 216L427 218L427 219L428 220L428 221L428 222L428 223L429 224L429 226L430 226L430 227L430 228L430 230L430 233L431 233L430 235L429 236L428 237L427 238L425 238L423 240L422 241L421 242L420 242L420 244L421 245L421 246L422 246L422 248L421 249L422 249L421 250L419 251L417 252L416 253L417 253L417 254L416 256L416 257L416 258L415 259L414 259L414 260L413 261L412 262L410 264L409 265L408 266L406 266L405 266L405 267L404 267L403 267L401 267L400 267L399 267L397 267L396 268L395 268L394 268L393 268L392 267L392 266L391 265L392 264L392 263L390 261L390 260L388 258L387 256L386 255L386 253L386 252L385 249L385 247L385 246L384 246L383 244L382 242L382 241L380 239L380 238L380 237L380 235L381 234L381 233L382 231L383 230L384 229L384 228L384 227L383 226L383 225L382 224L383 223L382 221L382 220L381 219L381 218L381 217L379 215L377 213L376 212L375 210L375 209L376 209L376 208L376 206L377 204L377 203L376 202L376 201L375 200L373 200L372 200L372 201L370 201L369 200L369 198L368 197L366 197L365 197L363 197L362 198L359 199L358 199L357 200L355 199L354 199L353 199L352 199L350 199L349 200L347 200L346 200L344 200L343 198L341 197L340 196L338 195L338 194L337 194L337 193L336 192L336 191L335 191L335 190L334 189L333 188L332 188L332 187L331 187L331 185L331 184L330 183L329 182L330 182L331 181L331 180L331 179L332 178L332 177L332 175L332 174L332 173L331 172L330 172L331 171L331 170L332 169L332 168L332 167L333 166L334 166L334 164L335 162L336 162L337 160L338 159L340 159L341 158L342 158L343 156L343 154L344 152L345 150L347 150L348 149L349 147L350 146L351 146L352 147L354 147L355 147L356 147L358 146L360 146L361 145L363 145L365 144L368 144L369 144L371 144L373 144L375 144L376 143L378 143L378 144L379 144L378 145L378 146L379 146L379 148L378 148L378 149L379 149L379 150L380 151L382 151L383 151L384 151L386 152L387 154L389 154L391 155L393 156L394 155L395 154L394 153L395 152L396 151L397 151L400 151L400 152L401 152L401 153L403 153L404 153L406 153L408 154L409 154L410 154L411 154L412 153L414 153L415 154L416 154L417 154L419 154L420 153L420 152L421 151L422 149L422 148L422 147L423 146L422 145L423 144L422 145L420 144L419 145L416 145L415 144L413 144L413 145L411 145L410 144L408 144L407 143L406 142L406 140L405 140L407 138L410 138L411 137L414 137L416 136L418 135L421 135L424 136L426 137L428 137L430 137L432 136L432 135L432 134L431 133L430 133L429 133L427 131L425 131L424 130L425 129L426 128L425 127L428 126L426 126L425 126L424 127L422 127L421 128L421 129L422 129L423 129L423 130L421 130L419 131L418 131L418 130L416 129L417 129L418 129L418 128L415 128L415 127L413 127L413 128L411 129L411 130L410 130L410 132L409 133L408 134L409 135L409 136L410 136L410 137L408 137L407 137L406 138L405 138L405 137L404 137L403 137L401 137L402 138L401 139L400 139L400 138L399 138L400 139L400 140L401 141L402 142L402 143L400 142L401 143L399 143L400 145L399 145L398 144L397 143L397 142L396 141L395 140L395 139L394 138L393 137L394 136L394 135L393 135L392 134L390 134L389 133L388 133L386 131L387 131L386 130L385 130L384 130L384 129L383 129L381 129L381 130L381 131L382 132L383 132L384 134L386 135L388 135L388 136L389 137L390 137L392 138L392 139L391 138L389 138L389 139L390 140L390 141L389 141L388 142L387 142L388 141L388 140L387 139L386 138L385 138L384 137L382 136L381 136L379 135L378 134L378 132L377 132L375 131L374 132L373 132L371 133L368 133L365 133L365 134L365 135L364 137L361 137L360 138L360 140L360 141L359 142L359 143L358 143L356 144L354 144L352 144L351 145L351 146L350 146L349 145L349 144L347 144L346 144L345 144L345 143L345 142L344 142L343 141L344 140L344 139L344 138L345 137L344 136L344 135L344 134L344 133L346 132L348 132L351 132L352 133L354 133L357 133L358 132L358 128L356 126L355 126L352 125L352 124L354 123L357 124L357 122L358 122L362 121L363 120L364 119L366 119L367 119L368 116L371 115L372 115L374 115L375 114L375 113L374 112L374 110L375 109L376 109L377 108L378 108L378 109L378 110L379 110L378 111L377 112L377 113L379 114L381 114L382 114L384 114L384 115L386 114L388 114L391 113L392 113L392 114L394 114L394 113L397 112L397 111L397 110L397 108L399 108L400 109L402 109L402 108L402 107L401 106L400 105L403 105L405 105L407 105L409 105L410 104L409 103L406 103L402 104L400 104L399 103L397 103L397 101L397 99L397 98L399 97L403 96L404 95L404 94L401 94L398 94L397 95L397 96L394 98L391 99L390 102L391 103L393 104L391 106L389 106L389 109L388 111L385 111L384 112L382 112L382 110L380 108L379 106L378 105L375 107L372 107L370 106L369 105L369 101L370 99L375 98L378 96L381 94L386 90L388 89L393 87L397 86L400 86L403 85L406 85L409 85L414 86L412 86L414 87L416 87L419 88L423 88L430 90L431 91L431 92L429 93L427 94L419 92L418 93L420 94L421 96L423 97L424 97L424 96L423 96L424 95L429 96L430 96L429 94L433 93L435 93L436 93L437 92L436 91L437 90L435 89L440 90L441 91L439 91L439 92L440 92L443 92L443 91L447 90L453 89L454 89L453 90L455 90L456 89L459 89L462 89L464 90L466 89L464 88L465 87L470 87L472 88L479 90L480 89L478 88L476 88L477 87L476 85L479 83L480 82L481 81L486 82L486 83L485 84L486 85L486 86L486 88L488 89L487 91L484 93L486 93L488 92L489 91L490 91L489 90L490 88L488 88L488 87L489 86L487 84L490 83L489 82L490 82L491 83L491 84L492 85L492 83L494 83L498 83L501 84L500 82L500 80L503 80L507 80L510 80L509 79L511 78L513 78L516 77L521 77L522 76L526 76L528 76L531 75L535 76L535 75L537 74L541 73L544 74L541 74L545 75ZM445 136L446 138L447 138L446 138L446 140L445 140L445 141L445 142L445 143L447 143L448 144L451 144L453 144L453 142L453 140L452 140L452 139L451 139L452 137L453 138L455 137L454 136L453 135L452 135L452 137L451 136L451 135L451 134L449 133L448 132L447 131L449 131L449 130L450 129L452 130L452 128L452 127L450 127L449 126L447 127L445 128L444 129L443 129L441 131L442 132L442 133L444 136L445 136ZM197 74L193 74L193 73L196 73L198 73L197 74ZM169 73L166 74L163 73L165 73L167 73L170 73L169 73ZM403 73L399 74L396 73L397 73L396 72L400 72L400 73L403 73ZM170 72L168 72L165 72L167 71L168 71L170 72ZM194 73L191 73L190 73L189 72L189 71L191 71L192 71L194 72L194 73ZM187 72L187 73L184 73L182 72L178 72L179 72L177 71L181 71L185 71L187 72ZM542 72L532 73L536 71L537 70L538 71L543 72L542 72ZM392 70L397 71L393 72L392 73L391 73L390 75L388 75L384 74L385 73L383 73L379 71L378 70L383 69L384 70L386 70L387 69L389 69L392 70ZM404 69L408 69L405 70L400 70L395 70L394 70L392 70L390 69L395 68L398 69L400 68L404 69ZM449 68L446 69L445 69L442 69L441 69L442 68L438 68L441 68L444 68L445 68L447 68L449 68ZM533 71L529 71L525 71L522 70L520 69L518 69L523 68L526 67L530 68L534 70L533 71ZM209 70L211 70L209 71L206 72L203 72L199 72L197 72L197 71L199 70L195 70L193 70L192 69L194 68L195 68L197 68L196 67L200 67L202 68L205 68L208 69L209 70ZM241 64L246 64L250 64L253 65L248 66L244 66L243 67L247 67L242 68L240 68L237 70L233 70L232 70L227 71L229 71L228 71L229 72L228 72L225 73L224 74L222 74L222 75L225 75L220 76L216 75L211 76L208 76L205 75L208 74L207 73L208 73L213 74L210 72L208 72L209 71L212 71L213 70L210 70L209 69L214 69L215 69L218 69L214 68L208 68L205 68L204 67L202 67L201 66L204 66L206 66L209 65L212 65L214 65L216 65L217 64L219 64L223 64L228 64L229 64L234 64L238 64L241 64ZM313 63L324 65L321 65L314 65L305 66L306 66L312 66L317 66L320 66L322 66L320 67L324 67L333 66L338 66L339 67L332 68L331 69L325 69L329 69L327 70L326 72L326 73L328 75L325 75L322 75L326 76L326 78L324 78L326 79L323 79L325 80L324 81L322 81L319 81L321 82L321 83L318 82L317 83L319 83L322 84L322 86L319 86L318 85L316 84L316 85L314 86L319 86L321 86L317 88L312 89L307 90L305 90L303 91L301 92L297 94L296 94L293 94L291 95L290 96L289 97L289 98L286 99L286 101L286 102L285 104L282 104L280 103L276 103L275 102L274 100L271 98L270 97L269 95L267 93L268 92L266 92L268 90L271 89L271 88L272 87L270 87L269 88L267 88L265 87L265 86L266 85L267 85L271 86L268 85L266 84L265 84L263 84L265 82L264 82L263 80L261 79L258 78L258 77L254 76L250 76L245 76L241 76L239 76L236 75L241 74L244 74L237 73L233 73L233 72L240 71L246 70L247 70L242 69L244 68L250 67L252 67L251 66L256 66L261 66L266 66L268 66L273 65L277 66L279 66L283 66L279 66L279 65L285 64L291 64L293 63L299 63L313 63Z";
function geographicFallback(snapshot,code){
 const country=code?names.of(code.toUpperCase()):'Weather station';
 const escaped=String(country).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const station=snapshot?.dashboard?.station,valid=Number.isFinite(station?.lat)&&Number.isFinite(station?.lon)&&Math.abs(station.lat)<=90&&Math.abs(station.lon)<=180;
 const coord=valid?Math.abs(station.lat).toFixed(3)+'° '+(station.lat>=0?'N':'S')+' · '+Math.abs(station.lon).toFixed(3)+'° '+(station.lon>=0?'E':'W'):'Station coordinates not available';
 const mark=valid?'<circle cx="'+(160+((station.lon+180)/360)*1280).toFixed(2)+'" cy="'+(190+((90-station.lat)/180)*640).toFixed(2)+'" r="16" fill="#ffd58f" stroke="#fff" stroke-width="4"/>':'';
 const land='<g transform="translate(160 190) scale(2.051282051) translate(-48 -52)"><path d="'+COVER_WORLD_LAND+'" fill="#437b83" fill-rule="evenodd" stroke="#83b6b6" stroke-width=".5"/></g>';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1022" width="1600" height="1022"><rect width="1600" height="1022" fill="#103c57"/>'+land+'<g fill="none" stroke="#75b3c3" stroke-width="2" opacity=".65"><rect x="160" y="190" width="1280" height="640"/>'+Array.from({length:11},(_,i)=>'<path d="M'+(160+i*128)+' 190V830"/>').join('')+Array.from({length:5},(_,i)=>'<path d="M160 '+(190+i*160)+'H1440"/>').join('')+'</g>'+mark+'<g font-family="sans-serif" text-anchor="middle" fill="#fff"><text x="800" y="130" font-size="54">'+escaped+'</text><text x="800" y="921" font-size="37">'+coord+'</text><text x="800" y="974" font-size="26">Natural Earth 1:110m · geographic illustration, not a photograph or terrain map</text></g></svg>';
 return {data:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg),title:country+' · Geographic station illustration',geography:country,scope:'geographic',artist:'Natural Earth',license:'Public domain',source:'https://www.naturalearthdata.com/',provenance:'procedural_geographic_svg'};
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
'.kq-cover-geographic .kq-cover-hero svg{display:block;width:100%;height:100%;max-width:none;max-height:none}',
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
'.kq-report-contents ol{list-style:none;margin:0;padding:0;counter-reset:kqcontents}',
'.kq-report-contents li{counter-increment:kqcontents;border-bottom:1px solid #d8e4e6;padding:8px 0;break-inside:avoid;display:flex;gap:12px;align-items:baseline}',
'.kq-report-contents li:before{content:counter(kqcontents,decimal-leading-zero);font-size:9pt;font-weight:bold;color:#087b77;min-width:22px}',
'.kq-report-contents a{color:#143b4c;text-decoration:none;font-size:10pt;font-weight:bold;line-height:1.25}',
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
 if(photo){
  if(photo.provenance)cover.dataset.coverProvenance=photo.provenance;
  const hero=node(d,'div','kq-cover-hero');
  if(photo.scope==='geographic'){
   cover.classList.add('kq-cover-geographic');
   // Only the trusted in-module generated diagram is parsed. It is inline,
   // vector, self-contained, and never classified as or credited as a photo.
   const svgDoc=new d.defaultView.DOMParser().parseFromString(decodeURIComponent(photo.data.split(',')[1]),'image/svg+xml');
   if(svgDoc.documentElement.localName!=='svg'||svgDoc.querySelector('script,image,foreignObject,parsererror,[href]'))throw Error('Unsafe geographic cover');
   const vector=d.importNode(svgDoc.documentElement,true);vector.setAttribute('class','kq-cover-geographic-vector');vector.setAttribute('role','img');vector.setAttribute('aria-label',photo.title);hero.append(vector);
  }else{const img=loadedImage||node(d,'img','kq-cover-photo-main');img.className='kq-cover-photo-main';img.referrerPolicy='no-referrer';if(!loadedImage)img.src=photo.data;img.alt=photo.title;hero.append(img);}
  cover.append(hero);
 }else cover.classList.add('kq-cover-no-photo');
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
 if(photo&&photo.scope==='national')meta.append(node(d,'div','kq-cover-hero-note',(photo.geography||countryName||photo.title)+' · '+(photo.visualKind==='landscape'?'National landscape reference':'National building reference')+' (not necessarily the project locality)'));
 if(photo&&photo.scope==='local'&&Number.isFinite(photo.distanceKm))meta.append(node(d,'div','kq-cover-hero-note','Photograph within '+photo.distanceKm.toFixed(1)+' km of the EPW station'));
 if(photo&&photo.scope==='region')meta.append(node(d,'div','kq-cover-hero-note',(photo.geography||photo.title)+' · Regional reference'+(Number.isFinite(photo.distanceKm)?' · '+photo.distanceKm.toFixed(1)+' km from EPW station':'')));
 if(photo&&photo.scope==='geographic')meta.append(node(d,'div','kq-cover-hero-note','Geographic illustration · not a photograph'));
 title.append(meta);cover.append(title);
 const details=node(d,'div','kq-cover-study-details');
 if(countryName)details.append(node(d,'p',null,'Country / territory: '+countryName));
 if(photo?.provenance)details.append(node(d,'p',null,'Cover provenance: '+photo.provenance));
 if(source)details.append(node(d,'p',null,'Weather file: '+source));
 for(const m of originalMeta)if(m!==source)details.append(node(d,'p',null,m));
 details.append(node(d,'p',null,'Generated '+new Intl.DateTimeFormat('en',{dateStyle:'long',timeZone:'UTC'}).format(new Date())+' (UTC) · Concept-stage climate screening'));
 const credit=node(d,'div','kq-cover-credit');
 if(photo){
  const source=node(d,'a',null,photo.title);
  source.href=photo.source;
  credit.append(d.createTextNode(photo.scope==='geographic'?'Geographic illustration: ':'Photo: '),source,d.createTextNode((photo.geography?' · '+photo.geography:'')+' · '));
  if(photo.provider==='Unsplash'&&photo.artistUrl){const artist=node(d,'a',null,photo.artist);artist.href=photo.artistUrl;const provider=node(d,'a',null,'Unsplash');provider.href='https://unsplash.com/?utm_source=klimakoiq&utm_medium=referral';credit.append(artist,d.createTextNode(' / '),provider,d.createTextNode(' · '));}else credit.append(d.createTextNode(photo.artist+' · '));
  if(photo.licenseUrl){
   const license=node(d,'a',null,photo.license);
   license.href=photo.licenseUrl;
   credit.append(license);
  }else credit.append(d.createTextNode(photo.license));
  credit.append(d.createTextNode(photo.scope==='geographic'?'.':' (cropped).'));
 }
 if(flag){
  const source=node(d,'a',null,'Flagpedia.net');
  source.href='https://flagpedia.net/';
  credit.append(d.createTextNode((photo?'  ':'')+'Flag: '),source);
 }
 const toc=node(d,'div','kq-report-contents');toc.append(node(d,'div','kicker','REPORT NAVIGATION'),node(d,'h2',null,'Table of contents'));
 const list=node(d,'ol');const sections=[...d.querySelectorAll('section')].filter(s=>!s.parentElement?.closest('section')).map(s=>({s,heading:s.querySelector('h2')})).filter(x=>x.heading);
 const used=new Set([...d.querySelectorAll('[id]')].map(x=>x.id));
 sections.forEach(({s,heading},i)=>{let id=heading.id||s.id;if(!id){id='kq-report-section-'+(i+1);while(used.has(id))id+='x';used.add(id);heading.id=id;}const li=node(d,'li'),a=node(d,'a',null,heading.textContent.trim());a.href='#'+encodeURIComponent(id);li.append(a);list.append(li);});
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
 return {location,code:countryCode(location,source)};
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
 const {location,code}=reportIdentity(snapshot,options.doc);
 if(!code)return Promise.resolve(null);
 const active=options.active||(()=>true);
 return pendingPhoto(snapshot,()=>selectPhoto(snapshot.dashboard?.station,code,location,active,snapshot),active);
}
function flagForStudy(snapshot,code){
 if(!code||!validCodes.has(code))return Promise.resolve(null);
 const cached=studyFlags.get(snapshot);if(cached?.code===code)return cached.promise;
 const p=(async()=>{
  const primary=await timed(signal=>imageData('https://flagcdn.com/w160/'+code+'.png',signal),250);
  if(primary)return primary;
  return timed(signal=>imageData('https://flagcdn.com/w320/'+code+'.png',signal),250);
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
async function prepare(frame,snapshot,options={}){
 const d=frame.contentDocument,h=d?.querySelector('header');if(!h)return {photo:false};
 const {code,location}=reportIdentity(snapshot,d);
 const started=Date.now(),budget=options.waitMs??PHOTO_SEARCH_BUDGET_MS;
 const photoTask=options.photo?preparePhoto(snapshot,{doc:d,active:options.active}):null;
 const flagTask=options.photo?boundedResult(flagForStudy(snapshot,code),350):Promise.resolve(null);
 // Never cache a timed-out print result. A later export can reuse a qualified photo or retry.
 let [flag,photo]=await Promise.all([flagTask,options.photo?boundedResult(photoTask,budget):null]);
 if(!frame.isConnected||frame.contentDocument!==d||options.signal?.aborted)return {photo:false};
 let loaded=photo?await loadPrintPhoto(d,photo,250):null,renderFailed=Boolean(photo&&!loaded);
 if(renderFailed){
  const failedProvider=photo.provider;
  studyPhotos.delete(snapshot);
  const remaining=budget-(Date.now()-started);
  // A blocked or broken Unsplash image must not prevent another provider from being tried.
  if(failedProvider==='Unsplash'&&remaining>1000&&(!options.active||options.active())){
   photo=await boundedResult(selectPhoto(snapshot.dashboard?.station,code,location,()=>!options.signal?.aborted&&(!options.active||options.active()),snapshot,true),remaining);
   loaded=photo?await loadPrintPhoto(d,photo,250):null;
   if(loaded)studyPhotos.set(snapshot,photo);
  }
  if(!loaded)photoNote(snapshot,'Selected photograph failed print-frame image verification');
 }
 if(!frame.isConnected||frame.contentDocument!==d||options.signal?.aborted)return {photo:false};
 if(!loaded){photo=geographicFallback(snapshot,code);photoNote(snapshot,'procedural_geographic_svg');}
 if(!frame.isConnected||frame.contentDocument!==d||options.signal?.aborted)return {photo:false};
 makeCover(d,snapshot,flag,loaded||photo?.scope==='geographic'?photo:null,loaded);
 // The image decoded inside the actual print document, not merely in the parent page.
 const hero=d.querySelector('.kq-cover-photo-main');
 const verified=Boolean(loaded&&hero===loaded&&hero.complete&&usablePhotoSize(hero.naturalWidth,hero.naturalHeight));
 await boundedResult(Promise.allSettled([...d.querySelectorAll('.kq-cover-flag')].map(img=>img.decode?.())),500);
 const graphic=Boolean(d.querySelector('.kq-cover-geographic-vector')),realPhoto=verified&&!graphic;
 const provenance=realPhoto||graphic?photo?.provenance:null;
 const stationId=String(snapshot?.reportSource||'').match(/\.(\d{6})(?:_|\.)/)?.[1]||null;
 root.console?.info?.('kq_cover_resolution_v1',{tier:provenance,country:code||null,station_id:stationId,photo:realPhoto,elapsed_ms:Date.now()-started});
 return {photo:realPhoto,graphic,provenance,state:realPhoto?'ready':renderFailed?'render_failed':photoState(snapshot)};
}
const api={prepare,makeCover,countryCode,allowedLicense,reviewedLandmark,wikiImageUrl,landmarks,verifiedDirect,firstQualified,reuseStudyPhoto,preparePhoto,photoState,pendingPhoto,boundedResult,photoDiagnostic,coverArt,PHOTO_SEARCH_BUDGET_MS,selectPhoto,discoverPhoto,geographicFallback,wikidataCountryPhoto,scenicPhotoEvidence,verifiedCommonsCandidates,photoLocality,localityMatch,usablePhotoSize,unsplashPhoto,loadPrintPhoto,buildingPhotoEvidence,photoPlaceEvidence,flagForStudy};if(typeof module==='object'&&module.exports)module.exports=api;else root.KQReportCover=api;
})(typeof window!=='undefined'?window:globalThis);
