const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {countryCode,allowedLicense,makeCover}=require('../classic/report-cover-presentation.js');
test('country identification is conservative, including flags for global ISO locations',()=>{
 for(const [l,s,c] of [['Jeddah, MK, SAU','SAU_MK.epw','sa'],['Vancouver, BC, CAN','CAN_BC.epw','ca'],['Tokyo, JPN','JPN_Tokyo.epw','jp'],['San Diego, CA, USA','USA_CA.epw','us'],['London, United Kingdom','GBR_London.epw','gb'],['Unknown','ZAF_station.epw','za'],['Unknown','weather.epw',null],['Tokyo, JPN','USA_CA.epw',null]])assert.equal(countryCode(l,s),c);
});
test('photo licences are allowlisted, not guessed',()=>{
 for(const s of ['CC BY 4.0','CC BY-SA 3.0','Public domain','CC0 1.0'])assert.ok(allowedLicense(s));
 for(const s of ['CC BY-NC 4.0','CC BY-ND 4.0','All rights reserved','',null])assert.ok(!allowedLicense(s));
});
test('all report tiers add a cover and real section links, without duplicating sections',()=>{
 for(const type of ['Executive Brief','Engineering Report','Full Report']){
 const d=new JSDOM('<!doctype html><html><head></head><body><main><header><h1>'+type+'</h1><div class="location">Jeddah, MK, SAU</div><p class="meta">8,760 hourly records · Imperial</p><p class="meta">Source archive: Climate.OneBuilding</p></header><section><h2>Design priorities</h2><p>Verified evidence</p><section><h2>Nested topic</h2></section></section><section><h2>Mechanical design</h2></section></main></body></html>').window.document;
 const snapshot={location:'Jeddah, MK, SAU',reportSource:'SAU_MK_test.epw'};
 makeCover(d,snapshot,null,null);makeCover(d,snapshot,null,null);
 assert.equal(d.querySelectorAll('.kq-report-cover').length,1);
 assert.equal(d.querySelectorAll('.kq-report-contents').length,1);
 assert.equal(d.querySelectorAll('.kq-report-contents li').length,2);
 for(const a of d.querySelectorAll('.kq-report-contents a'))assert.ok(d.querySelector(a.getAttribute('href')));
 assert.match(d.querySelector('.kq-cover-meta').textContent,/SAU_MK_test.epw/);
 assert.match(d.querySelector('.kq-cover-meta').textContent,/Climate.OneBuilding/);
 assert.match(d.querySelector('.kq-cover-credit').textContent,/illustrative artwork/);
 assert.match(d.querySelector('section').textContent,/Verified evidence/);
 assert.equal(d.querySelectorAll('.kq-cover-flag').length,0);
 }
});
test('credited photograph is inserted as safe text with one matching flag',()=>{
 const d=new JSDOM('<html><head></head><body><header><h1>Engineering Report</h1><p class="meta">SAU_station.epw</p></header><section><h2>Evidence</h2></section></body></html>').window.document;
 const png='data:image/png;base64,AA==';
 makeCover(d,{location:'Jeddah, SAU',reportSource:'SAU_station.epw'},png,{data:png,title:'<img onerror=alert(1)> Building',artist:'Author',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',source:'https://commons.wikimedia.org/wiki/File:Example.jpg'});
 assert.equal(d.querySelectorAll('.kq-cover-flag').length,1);
 assert.equal(d.querySelector('.kq-cover-flag').alt,'Flag of Saudi Arabia');
 assert.equal(d.querySelectorAll('[onerror]').length,0);
 assert.match(d.querySelector('.kq-cover-credit').textContent,/CC BY 4.0/);
});
