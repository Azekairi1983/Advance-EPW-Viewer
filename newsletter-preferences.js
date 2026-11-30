/* Newsletter preferences are independent of sign-in and default to no consent. */
(function(){
 const panel=document.getElementById('newsletter-preferences');
 if(!panel)return;
 const invite=document.getElementById('newsletter-invitation');
 const dismissed=new Set();
 function hideInvite(){if(invite)invite.hidden=true;}
 function hasDismissed(uid){try{return dismissed.has(uid)||localStorage.getItem('klima-newsletter-dismissed:'+uid)==='1';}catch{return dismissed.has(uid);}}
 function dismiss(uid){dismissed.add(uid);try{localStorage.setItem('klima-newsletter-dismissed:'+uid,'1');}catch{}hideInvite();}
 if(invite){invite.querySelector('[data-review]').addEventListener('click',()=>{hideInvite();panel.open=true;panel.scrollIntoView({block:'nearest',behavior:'smooth'});});invite.querySelector('[data-dismiss]').addEventListener('click',()=>{if(active)dismiss(active.uid);});}
 const status=panel.querySelector('[role=status]'),subscribe=panel.querySelector('[data-subscribe]'),unsubscribe=panel.querySelector('[data-unsubscribe]'),verify=panel.querySelector('[data-verify]');
 let generation=0,active=null;
 const text=s=>{status.textContent=s};
 const controls=(on,verified)=>{subscribe.disabled=!on||!verified;unsubscribe.disabled=!on;verify.hidden=!on||verified;};
 controls(false,false);
 let attempts=0;
 function ready(){if(window.firebase&&firebase.apps.length&&firebase.firestore){start();}else if(++attempts<20){setTimeout(ready,500);}else{text('Newsletter settings are temporarily unavailable. Your climate analysis is unaffected.');}}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 function start(){
  if(!window.firebase||!firebase.apps.length||!firebase.firestore){text('Newsletter settings are temporarily unavailable. Your climate analysis is unaffected.');return;}
  const auth=firebase.auth(),db=firebase.firestore();
  const ref=u=>db.collection('newsletterPreferences').doc(u.uid);
  async function read(u){
   const n=++generation;active=u;controls(false,false);panel.hidden=!u;hideInvite();
   if(!u)return;
   try{
    await u.reload();if(n!==generation||auth.currentUser?.uid!==u.uid)return;
    await u.getIdToken(true);const snap=await ref(u).get();if(n!==generation)return;
    const p=snap.data();const opted=p?.subscribed===true&&p.email===u.email&&p.consentVersion==='2026-11-30-v1';
    let requested=false;try{const k='klima-newsletter-intent:'+u.uid;requested=sessionStorage.getItem(k)==='1';if(requested)sessionStorage.removeItem(k);}catch{}
    if(requested&&!opted)panel.open=true;
    if(invite&&!panel.open&&(!p||p.email!==u.email)&&!hasDismissed(u.uid))invite.hidden=false;
    text(opted?'Subscribed to product updates on this website. An email unsubscribe still takes precedence.':u.emailVerified?'Not subscribed. Product updates are optional.':'Verify your email before subscribing.');
    controls(true,u.emailVerified===true);
    if(opted||p?.subscribed===false)hideInvite();
   }catch(e){if(n===generation)text('Newsletter settings unavailable. Please try again later.');}
  }
  auth.onAuthStateChanged(read);
  async function save(opted){
   hideInvite();
   const u=active,n=generation;if(!u||auth.currentUser?.uid!==u.uid)return;
   controls(false,false);
   try{
    await u.reload();await u.getIdToken(true);
    if(n!==generation||auth.currentUser?.uid!==u.uid)return;
    if(opted&&!u.emailVerified)throw Error('Verify your email before subscribing.');
    await ref(u).set({subscribed:opted,email:u.email,consentVersion:'2026-11-30-v1',updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
    if(n===generation)await read(u);
   }catch(e){if(n===generation){text('Preference was not saved. Please try again.');controls(true,u.emailVerified===true);}}
  }
  subscribe.addEventListener('click',()=>save(true));
  unsubscribe.addEventListener('click',()=>save(false));
  verify.addEventListener('click',async()=>{const u=active;if(!u)return;try{await u.sendEmailVerification();text('Verification email requested. Verify, then reload this page.');}catch{ text('Verification email could not be requested. Try again later.');}});
 }
})();