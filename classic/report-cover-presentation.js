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
async function timed(fn,ms){const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),ms);try{return await fn(ctl.signal);}catch{return null;}finally{clearTimeout(t);}}
async function imageData(url,signal){if(!url)return null;const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return null;const b=await r.blob();if(!/^image\/(?:jpeg|png|webp)$/.test(b.type)||b.size>5*1024*1024)return null;return await new Promise((resolve,reject)=>{const rd=new FileReader();rd.onload=()=>resolve(rd.result);rd.onerror=reject;rd.readAsDataURL(b);});}
async function localPhoto(station){
 const {lat,lon}=station||{};if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 return timed(async signal=>{
  // Approximate weather station position only; no filename, account, or EPW content is transmitted.
  const query=new URLSearchParams({action:'query',format:'json',origin:'*',generator:'geosearch',ggsprimary:'all',ggsnamespace:'6',ggscoord:lat.toFixed(2)+'|'+lon.toFixed(2),ggsradius:'10000',ggslimit:'50',prop:'imageinfo|coordinates',iiprop:'url|mime|size|extmetadata',iiurlwidth:'1200',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl|Restrictions|ImageDescription'});
  const res=await fetch('https://commons.wikimedia.org/w/api.php?'+query,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)return null;
  const payload=await res.json(),candidates=[];
  for(const p of Object.values(payload.query?.pages||{})){
   const i=p.imageinfo?.[0],m=i?.extmetadata||{},title=String(p.title||'').replace(/^File:/,'').replace(/_/g,' ');
   const description=text(m.ImageDescription?.value).slice(0,700),label=title+' '+description;
   const license=text(m.LicenseShortName?.value),artist=text(m.Artist?.value);
   if(!i||i.mime!=='image/jpeg'||i.width<1000||i.height<600||i.width/i.height<1.1||!allowedLicense(license)||!artist||artist.length>200||m.Restrictions?.value||!p.coordinates?.length)continue;
   if(!/\b(building|architecture|skyline|tower|cityscape|terminal|palace|mosque|church|cathedral|hotel|museum|station|city hall|office|facade|façade|skyscraper)\b/i.test(label)||/\b(interior|portrait|selfie|diagram|map|logo|aerial map|construction site|aircraft)\b/i.test(title))continue;
   const url=urlAt(i.thumburl,'upload.wikimedia.org'),source=urlAt(i.descriptionurl,'commons.wikimedia.org');
   const licenseUrl=urlAt(m.LicenseUrl?.value,'creativecommons.org');
   if(!url||!source||(/^CC /i.test(license)&&!licenseUrl))continue;
   const q=p.coordinates[0];if(!Number.isFinite(q.lat)||!Number.isFinite(q.lon))continue;
   const delta=Math.hypot((q.lat-lat)*111,(q.lon-lon)*111*Math.cos(lat*Math.PI/180));if(delta>12)continue;
   const score=(/\b(skyline|cityscape|architecture|building|tower|skyscraper)\b/i.test(title)?5:0)+Math.min(i.width/2000,2)-delta/12;
   candidates.push({title,artist,license,licenseUrl,source,url,score});
  }
  candidates.sort((a,b)=>b.score-a.score);
  for(const p of candidates.slice(0,3)){try{const data=await imageData(p.url,signal);if(data)return {...p,data};}catch{if(signal.aborted)break;}}
  return null;
 },8000);
}
const css=[
'.kq-report-cover,.kq-report-contents{font-family:Arial,sans-serif;color:#153c49;box-sizing:border-box}',
'.kq-report-cover{position:relative;display:flex;flex-direction:column;min-height:9.15in;background:#f2f7f7;border-top:8px solid #0d7779;overflow:hidden;break-after:page;page-break-after:always;padding:0}',
'.kq-cover-top{display:flex;align-items:center;justify-content:space-between;padding:20px 24px 16px;gap:15px}',
'.kq-cover-brand{font-size:23pt;font-weight:bold;letter-spacing:-.8px;color:#143b4c}',
'.kq-cover-tag{font-size:8pt;text-transform:uppercase;letter-spacing:1.3px;color:#45646c;margin-top:4px}',
'.kq-cover-flag{max-width:54px;max-height:38px;object-fit:contain;border:1px solid #d7e0e2}',
'.kq-cover-hero{position:relative;height:3.45in;background:linear-gradient(150deg,#0d344b 5%,#14677a 70%,#0e9a8e);overflow:hidden;display:flex;align-items:center;justify-content:center}',
'.kq-cover-hero img{width:100%;height:100%;object-fit:contain;background:#153c49;display:block}',
'.kq-cover-hero svg{width:100%;height:100%;display:block;max-height:none}',
'.kq-cover-hero-note{position:absolute;bottom:9px;left:14px;padding:4px 7px;background:#163d4b;color:#fff;font-size:8pt}',
'.kq-cover-titleblock{background:#153c49;color:#fff;padding:20px 25px 18px;border-left:9px solid #19a79a}',
'.kq-cover-titleblock h1{font-size:26pt;line-height:1.11;color:#fff;margin:0 0 10px;letter-spacing:-.5px}',
'.kq-cover-kind{font-size:10pt;letter-spacing:1.5px;text-transform:uppercase;color:#a8e4dd;margin-bottom:8px}',
'.kq-cover-location{font-size:15pt;font-weight:bold;overflow-wrap:anywhere}',
'.kq-cover-meta{padding:16px 25px 5px;font-size:9pt;line-height:1.4;overflow-wrap:anywhere}',
'.kq-cover-meta p{margin:3px 0}',
'.kq-cover-credit{font-size:7.5pt;color:#48626a;line-height:1.3;padding:5px 25px 14px;margin-top:auto;overflow-wrap:anywhere}',
'.kq-cover-credit a{color:#185c69;text-decoration:underline}',
'.kq-report-contents{break-after:page;page-break-after:always;padding:16px 10px 12px;border-top:6px solid #0d7779}',
'.kq-report-contents h2{font-size:25pt;margin:14px 0 16px}',
'.kq-report-contents ol{list-style:none;margin:0;padding:0;counter-reset:kqcontents}',
'.kq-report-contents li{counter-increment:kqcontents;border-bottom:1px solid #d8e4e6;padding:8px 0;break-inside:avoid;display:flex;gap:12px;align-items:baseline}',
'.kq-report-contents li:before{content:counter(kqcontents,decimal-leading-zero);font-size:9pt;font-weight:bold;color:#087b77;min-width:22px}',
'.kq-report-contents a{color:#143b4c;text-decoration:none;font-size:10pt;font-weight:bold;line-height:1.25}',
'.kq-report-contents .kq-toc-dense{columns:2;column-gap:22px}',
'.kq-report-contents .kq-toc-dense li{padding:5px 0}',
'@media print{.kq-report-cover,.kq-report-contents{print-color-adjust:exact;-webkit-print-color-adjust:exact;break-inside:avoid}.kq-report-cover{min-height:9.15in}.kq-report-original-header{display:none!important}.kq-report-contents{break-after:page;page-break-after:always}.kq-report-contents li{break-inside:avoid}}'
].join('\n');
function abstract(d){
 const wrap=node(d,'div','kq-cover-hero');
 const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 780 330');svg.setAttribute('preserveAspectRatio','xMidYMid slice');
 // Original abstract climate illustration; never presented as a real city photograph.
 function shape(tag,attrs){const x=d.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,String(v));svg.append(x);}
 for(let i=0;i<8;i++)shape('circle',{cx:590,cy:110,r:42+i*25,fill:'none',stroke:'#96e1d7','stroke-opacity':.13,'stroke-width':1});
 for(let i=0;i<10;i++)shape('path',{d:'M0 '+(90+i*19)+' C220 '+(10+i*21)+' 380 '+(180+i*10)+' 780 '+(55+i*25),fill:'none',stroke:'#b1e9e2','stroke-opacity':.16,'stroke-width':1.2});
 for(let i=0;i<9;i++){const h=[70,104,83,151,112,190,96,133,76][i];shape('rect',{x:60+i*78,y:330-h,width:55,height:h,fill:i%2?'#0d2e42':'#185464','fill-opacity':.85});}
 shape('path',{d:'M0 315 Q190 245 390 293 T780 267 V330 H0Z',fill:'#087b77','fill-opacity':.55});wrap.append(svg,node(d,'span','kq-cover-hero-note','Illustrative climate artwork · not a location photograph'));return wrap;
}
function makeCover(d,snapshot,flag,photo){
 if(d.querySelector('.kq-report-cover'))return;
 const h=d.querySelector('header');if(!h)return;
 const source=snapshot.reportSource||h.querySelector('.source-file')?.textContent?.replace(/^Weather file:\s*/i,'')?.trim()||h.querySelector('p.meta')?.textContent?.split(' · ')[0]?.trim()||'';
 const location=typeof snapshot.location==='string'?snapshot.location:h.querySelector('.location')?.textContent||'Weather station';
 const kind=h.querySelector('h1')?.textContent?.trim()||'Climate Report';
 const type=kind==='Full Report'?'Full Technical Evidence Report':kind==='Engineering Report'?'Engineering Design Report':kind;
 const country=countryCode(location,source),countryName=country?names.of(country.toUpperCase()):null;
 const cover=node(d,'div','kq-report-cover'),top=node(d,'div','kq-cover-top'),brand=node(d,'div');
 brand.append(node(d,'div','kq-cover-brand','KlimaKoIQ'),node(d,'div','kq-cover-tag','Adaptive Climate Intelligence'));top.append(brand);
 if(flag&&countryName){const img=node(d,'img','kq-cover-flag');img.src=flag;img.alt='Flag of '+countryName;top.append(img);}
 let hero=abstract(d);
 if(photo){hero=node(d,'div','kq-cover-hero');const img=node(d,'img');img.src=photo.data;img.alt=photo.title;hero.append(img);}
 const title=node(d,'div','kq-cover-titleblock');title.append(node(d,'div','kq-cover-kind',type),node(d,'h1',null,'Climate & Engineering Intelligence'),node(d,'div','kq-cover-location',location));
 const meta=node(d,'div','kq-cover-meta');
 if(countryName)meta.append(node(d,'p',null,'Country / territory: '+countryName));
 const originalMeta=[...h.querySelectorAll('p.meta')].map(x=>x.textContent.trim()).filter(Boolean);
 if(source&&!originalMeta.some(x=>x.includes(source)))meta.append(node(d,'p',null,'Weather file: '+source));
 for(const m of originalMeta)meta.append(node(d,'p',null,m));
 meta.append(node(d,'p',null,'Generated '+new Intl.DateTimeFormat('en',{dateStyle:'long',timeZone:'UTC'}).format(new Date())+' (UTC) · Concept-stage climate screening'));
 const credit=node(d,'div','kq-cover-credit');
 if(photo){credit.append(d.createTextNode('Local-area image: '));const a=node(d,'a',null,photo.title);a.href=photo.source;credit.append(a,d.createTextNode(' · '+photo.artist+' · '));if(photo.licenseUrl){const lic=node(d,'a',null,photo.license);lic.href=photo.licenseUrl;credit.append(lic);}else credit.append(d.createTextNode(photo.license));credit.append(d.createTextNode(' · Wikimedia Commons. Image displayed without cropping.'));}
 else credit.textContent='A verified, suitably licensed local building photograph was not included; original illustrative artwork is used instead.';
 if(flag)credit.append(d.createTextNode(' · Flag: Flagpedia.net.'));
 cover.append(top,hero,title,meta,credit);
 const toc=node(d,'div','kq-report-contents');toc.append(node(d,'div','kicker','REPORT NAVIGATION'),node(d,'h2',null,'Table of contents'));
 const list=node(d,'ol');const sections=[...d.querySelectorAll('section')].filter(s=>!s.parentElement?.closest('section')).map(s=>({s,heading:s.querySelector('h2')})).filter(x=>x.heading);
 const used=new Set([...d.querySelectorAll('[id]')].map(x=>x.id));
 sections.forEach(({s,heading},i)=>{let id=heading.id||s.id;if(!id){id='kq-report-section-'+(i+1);while(used.has(id))id+='x';used.add(id);heading.id=id;}const li=node(d,'li'),a=node(d,'a',null,heading.textContent.trim());a.href='#'+encodeURIComponent(id);li.append(a);list.append(li);});
 if(sections.length>14)list.className='kq-toc-dense';
 toc.append(list,node(d,'p','meta','Section links follow the generated report. Printed page numbers depend on paper size, browser and print settings.'));
 const st=node(d,'style');st.textContent=css;d.head.append(st);h.classList.add('kq-report-original-header');h.before(cover,toc);
}
async function prepare(frame,snapshot,options={}){
 const d=frame.contentDocument,h=d?.querySelector('header');if(!h)return;
 const location=typeof snapshot.location==='string'?snapshot.location:h.querySelector('.location')?.textContent;
 const source=snapshot.reportSource||h.querySelector('p.meta')?.textContent?.split(' · ')[0]?.trim();
 const code=countryCode(location,source);
 const [flag,photo]=await Promise.all([code?timed(signal=>imageData('https://flagcdn.com/w160/'+code+'.png',signal),3500):null,options.photo?localPhoto(snapshot.dashboard?.station):null]);
 if(frame.isConnected&&frame.contentDocument===d&&!options.signal?.aborted){makeCover(d,snapshot,flag,photo);await Promise.race([Promise.allSettled([...d.querySelectorAll('.kq-report-cover img')].map(img=>img.decode?.())),new Promise(resolve=>setTimeout(resolve,1500))]);}
}
const api={prepare,makeCover,countryCode,allowedLicense};if(typeof module==='object'&&module.exports)module.exports=api;else root.KQReportCover=api;
})(typeof window!=='undefined'?window:globalThis);
