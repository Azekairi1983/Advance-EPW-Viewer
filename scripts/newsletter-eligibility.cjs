// Pure eligibility policy: missing consent, changed addresses, unverified and disabled accounts are excluded.
function eligibleAddress(user,pref){
 if(!user||!pref||user.disabled!==false||user.emailVerified!==true||pref.subscribed!==true||pref.consentVersion!=='2026-11-30-v1'||!pref.updatedAt)return null;
 if(typeof user.email!=='string'||typeof pref.email!=='string'||user.email!==pref.email)return null;
 const email=user.email.trim().toLowerCase();
 return /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email)?email:null;
}
module.exports={eligibleAddress};
