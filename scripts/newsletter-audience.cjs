// Run only inside a trusted GitHub Actions job. Never print addresses or credentials.
const {initializeApp,cert}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const {eligibleAddress}=require('./newsletter-eligibility.cjs');
async function getAudience(){
 const credentials=JSON.parse(process.env.FIREBASE_NEWSLETTER_READER_JSON||'{}');
 if(credentials.project_id!=='klimakoiq'||!credentials.client_email||!credentials.private_key)throw Error('Missing or incorrect Firebase reader credentials');
 const app=initializeApp({credential:cert(credentials),projectId:'klimakoiq'});
 const auth=getAuth(app),db=getFirestore(app),addresses=new Set();
 let cursor,scanned=0;
 do{
  const page=await auth.listUsers(1000,cursor);
  for(let i=0;i<page.users.length;i+=50){
   const users=page.users.slice(i,i+50);
   const refs=users.map(u=>db.collection('newsletterPreferences').doc(u.uid));
   const docs=await db.getAll(...refs);
   for(let j=0;j<users.length;j++){const email=eligibleAddress(users[j],docs[j].data());if(email)addresses.add(email);}
   scanned+=users.length;
  }
  cursor=page.pageToken;
 }while(cursor);
 return {scanned,emails:[...addresses].sort()};
}
module.exports={getAudience};
if(require.main===module)getAudience().then(a=>console.log('Registered accounts: '+a.scanned+'; eligible unique subscribers: '+a.emails.length)).catch(()=>{console.error('Audience check failed. Confirm read-only Firebase credentials and Firestore setup.');process.exitCode=1;});
