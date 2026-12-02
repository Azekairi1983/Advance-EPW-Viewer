/* Optional GA4 product telemetry. No weather, file names, email, raw UID or free text. */
(function () {
  'use strict';
  // Fail closed until the Analytics property owner confirms the documented privacy settings.
  const RELEASE_APPROVED = false;
  const ID = 'G-Y5CDVM876W', KEY = 'kq_usage_consent_v1';
  const page = /\/ace\.html$/i.test(location.pathname) ? 'workspace' : 'home';
  const safePage = location.origin + (page === 'workspace' ? '/ace.html' : '/');
  const tabs = new Set(['weather-atlas','timeseries','histogram','psychro','climate','hdd-cdd','advanced','water','daylighting','heatmaps','windrose']);
  let choice = null, loaded = false, authGeneration = 0, lastTab = '', identified = null;
  try { choice = localStorage.getItem(KEY); } catch (_) {}
  const denyAds = {ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'};
  function tag() { window.dataLayer.push(arguments); }
  function event(name, params) {
    if (choice !== 'yes' || !loaded) return;
    tag('event', name, Object.assign({send_to:ID, page_location:safePage, page_title:page === 'workspace' ? 'KlimaKoIQ workspace' : 'KlimaKoIQ home'}, params || {}));
  }
  async function identify(user) {
    const generation = ++authGeneration;
    if (!loaded || choice !== 'yes') return;
    if (!user || user.isAnonymous || !user.uid || !window.crypto?.subtle) {
      identified = null;
      tag('config',ID,{user_id:null,send_page_view:false});
      return;
    }
    if (identified === user.uid) return;
    identified = null;
    tag('config',ID,{user_id:null,send_page_view:false});
    try {
      const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode('klimakoiq-ga4-v1:'+user.uid));
      if (generation !== authGeneration || choice !== 'yes') return;
      const pseudonym = Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
      identified = user.uid;
      tag('config',ID,{user_id:pseudonym,send_page_view:false});
      if (page === 'workspace') event('workspace_access');
    } catch (_) { /* Analytics must not interrupt sign-in. */ }
  }
  function start() {
    if (!RELEASE_APPROVED || choice !== 'yes') return;
    window['ga-disable-'+ID] = false;
    if (!loaded) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || tag;
      tag('consent','default',Object.assign({analytics_storage:'denied'},denyAds));
      tag('consent','update',Object.assign({analytics_storage:'granted'},denyAds));
      tag('js',new Date());
      let referrer = '';
      try { if (document.referrer) referrer = new URL(document.referrer).origin + '/'; } catch (_) {}
      tag('config',ID,{send_page_view:false,page_location:safePage,page_referrer:referrer,page_title:page === 'workspace' ? 'KlimaKoIQ workspace' : 'KlimaKoIQ home',user_id:null,allow_google_signals:false,allow_ad_personalization_signals:false});
      loaded = true;
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id='+ID;
      document.head.appendChild(script);
    } else {
      tag('consent','update',Object.assign({analytics_storage:'granted'},denyAds));
    }
    event('page_view');
    try { void identify(window.firebaseAuth?.currentUser || window.firebase?.auth()?.currentUser); } catch (_) {}
  }
  function choose(value) {
    if (!RELEASE_APPROVED || choice === value) return;
    choice = value;
    try { localStorage.setItem(KEY,value); } catch (_) {}
    if (value === 'yes') start();
    else {
      ++authGeneration;
      identified = null;
      lastTab = '';
      window['ga-disable-'+ID] = true;
      if (loaded) {
        tag('config',ID,{user_id:null,send_page_view:false});
        tag('consent','update',Object.assign({analytics_storage:'denied'},denyAds));
      }
      // Remove first-party GA cookies on this host and parent domain where permitted.
      for (const part of document.cookie.split(';')) {
        const name = part.split('=')[0].trim();
        if (!/^_ga(?:_|$)/.test(name)) continue;
        for (const domain of ['',location.hostname,'.'+location.hostname.replace(/^www\./,'')]) {
          document.cookie = name+'=; Max-Age=0; Path=/; SameSite=Lax'+(domain?'; Domain='+domain:'');
        }
      }
    }
    refresh();
  }
  function refresh() {
    const panel = document.getElementById('kq-usage-privacy');
    if (!panel) return;
    if (!RELEASE_APPROVED) {
      panel.querySelector('[data-status]').textContent = 'Usage analytics is currently off. No choice is needed.';
      panel.querySelector('[data-allow]').hidden = true;
      panel.querySelector('[data-deny]').hidden = true;
      panel.open = false;
      return;
    }
    panel.querySelector('[data-status]').textContent = choice === 'yes' ? 'Optional analytics enabled.' : choice === 'no' ? 'Optional analytics disabled.' : 'Choose whether to share optional usage analytics.';
    panel.querySelector('[data-allow]').disabled = choice === 'yes';
    panel.querySelector('[data-deny]').disabled = choice === 'no';
    panel.open = choice !== 'yes' && choice !== 'no';
  }
  window.KQUsage = Object.freeze({
    auth: identify,
    tab(name) { if (choice !== 'yes' || !tabs.has(name) || name === lastTab) return; lastTab = name; event('engineering_feature',{feature_name:name}); },
    analysis(outcome, ms) { if (!['complete','failed'].includes(outcome)) return; event('epw_analysis_'+outcome, Number.isFinite(ms)?{processing_ms:Math.max(0,Math.round(ms))}:{}); },
    export(kind) { if (kind === 'csv') event('csv_export_requested'); else if (kind === 'pdf') event('pdf_report_opened'); }
  });
  function mount() {
    const panel = document.getElementById('kq-usage-privacy');
    if (panel) {
      panel.querySelector('[data-allow]').addEventListener('click',()=>choose('yes'));
      panel.querySelector('[data-deny]').addEventListener('click',()=>choose('no'));
      refresh();
    }
    if (choice === 'yes') start();
  }
  window.addEventListener('storage',e=>{if(e.key===KEY)choose(e.newValue==='yes'?'yes':'no');});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',mount,{once:true}); else mount();
})();
