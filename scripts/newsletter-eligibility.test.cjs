const test=require('node:test'),assert=require('node:assert/strict');
const {eligibleAddress}=require('./newsletter-eligibility.cjs');
const u={disabled:false,emailVerified:true,email:'Test@example.com'},p={subscribed:true,email:u.email,consentVersion:'2026-11-30-v1',updatedAt:new Date()};
test('only current verified explicit consent is eligible',()=>{
 assert.equal(eligibleAddress(u,p),'test@example.com');
 for(const q of [null,{...p,subscribed:false},{...p,email:'other@example.com'},{...p,updatedAt:null},{...p,consentVersion:'old'}])assert.equal(eligibleAddress(u,q),null);
 for(const v of [null,{...u,disabled:true},{...u,emailVerified:false},{...u,email:'other@example.com'}])assert.equal(eligibleAddress(v,p),null);
});
