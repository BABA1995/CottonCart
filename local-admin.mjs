// This script only talks to the two loopback emulators. Run after requesting the code.
const phone='+910000000707';
const auth='http://127.0.0.1:9099/emulator/v1/projects/demo-cottoncart/verificationCodes';
const db='http://127.0.0.1:8080/v1/projects/demo-cottoncart/databases/(default)/documents';
export async function adminCode(){
  const response=await fetch(auth,{redirect:'error'});
  const pending=(await response.json()).verificationCodes.filter(v=>v.phoneNumber===phone).at(-1);
  if(!pending)throw Error('Request a new admin code at http://localhost:4200/admin first.');
  const result=await fetch(db+'/adminAccess/'+phone,{method:'PATCH',redirect:'error',
    headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
    body:JSON.stringify({fields:{expires:{timestampValue:new Date(Date.now()+8*3600000).toISOString()}}})});
  if(!result.ok)throw Error('Local approval failed. Check the Firestore emulator.');
  return pending.code;
}
if(process.argv[1]?.endsWith('local-admin.mjs')){
  try{console.log('Local admin code',await adminCode());}
  catch(e){console.error(e.message);process.exitCode=1;}
}

