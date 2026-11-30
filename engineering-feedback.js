/* Explicit per-submission consent. One latest case per signed-in account; no background upload. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.KlimaFeedback=api;})(globalThis,function(){
'use strict';
const consentVersion='2026-11-30-feedback-v1';
function service(requireVerified=true){if(!globalThis.firebase?.apps?.length||!firebase.firestore)return null;const auth=firebase.auth(),user=auth.currentUser;if(!user||(requireVerified&&!user.emailVerified))return null;return {auth,user,ref:firebase.firestore().collection('engineeringFeedbackV1').doc(user.uid)};}
async function submit(study,id,reason,consent){
 if(consent!==true)throw Error('Explicit consent required.');
 const row=KlimaReview.feedback(study,id,reason);if(!row)throw Error('Invalid feedback case.');
 const s=service();if(!s)throw Error('Verified sign-in required.');
 await s.user.getIdToken(true);if(s.auth.currentUser?.uid!==s.user.uid)throw Error('Account changed.');
 await s.ref.set({...row,consentVersion,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});
}
async function remove(){const s=service(false);if(!s)throw Error('Sign-in required.');await s.user.getIdToken(true);if(s.auth.currentUser?.uid!==s.user.uid)throw Error('Account changed.');await s.ref.delete();}
async function exists(){const s=service(false);if(!s)throw Error('Sign-in required.');const snap=await s.ref.get({source:'server'});if(s.auth.currentUser?.uid!==s.user.uid)throw Error('Account changed.');return snap.exists===true;}
return {submit,remove,exists,consentVersion};
});