// Use a separate local Firestore emulator with firestore.rules and demo-reviews at 127.0.0.1:8189.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { initializeApp,deleteApp } from 'firebase/app';
import { getFirestore,connectFirestoreEmulator,doc,updateDoc,writeBatch,getDoc,setDoc,deleteDoc,getDocs,collection,query,where,serverTimestamp,setLogLevel } from 'firebase/firestore';
const require=createRequire(import.meta.url);
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,'utf8'),
  {compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText,file);
const {thread,whatsappDraft}=require('./src/app/models/inbox.ts');
const {reputation}=require('./src/app/models/review.ts');
delete require.extensions['.ts'];
setLogLevel('silent');

test('public averages and order-linked review notifications',()=>{
  const order={id:'A',shopId:'s',customerId:'c',size:'Single',createdAt:new Date(1),status:'delivered',updatedAt:new Date(2)};
  const r={id:'A',shopId:'s',visible:true,overall:5,quality:4,service:3,delivery:2,
    comment:'Great',createdAt:new Date(3),reply:'Thanks',repliedAt:new Date(4)};
  const hidden={...r,visible:false};
  const stats=reputation([r,{...r,overall:2,quality:5},hidden]);
  assert.deepEqual([stats.rating,stats.quality,stats.delivery,stats.service,stats.reviewCount],[3.5,4.5,2,3,2]);
  assert.equal(reputation([hidden]).rating,0);
  const alerts=(uid,row,seen=2)=>thread(order,uid,[],new Date(seen),row);
  assert.equal(alerts('s',r).unread,1);
  assert.equal(alerts('c',r).unread,1);
  assert.equal(alerts('c',r,4).unread,0);
  assert.equal(alerts('s',hidden).unread,0);
  assert.equal(alerts('s',{...r,id:'B'}).unread,0);
});

test('review rules for the local pilot',async t=>{
  const projectId='demo-reviews';
  async function seed(path,fields){
    const r=await fetch('http://127.0.0.1:8189/v1/projects/demo-reviews/databases/(default)/documents/'+path,
      {method:'PATCH',redirect:'error',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields})});
    assert.ok(r.ok);
  }
  async function account(role){
    const uid=randomUUID();
    const app=initializeApp({projectId},uid);
    t.after(()=>deleteApp(app));
    const db=getFirestore(app);
    connectFirestoreEmulator(db,'127.0.0.1',8189,role?{mockUserToken:{sub:uid,phone_number:role==='admin'?'+910000000707':'+919876543210',firebase:{sign_in_provider:'phone'}}}:{});
    if(role) await seed('users/'+uid,{role:{stringValue:role}});
    return {db,uid};
  }
  const denied=p=>assert.rejects(p,{code:'permission-denied'});
  const c=await account('customer'), s=await account('shop'), other=await account('customer'), guest=await account();

  const admin=await account('admin'), rival=await account('shop');
  const id=randomUUID(), path='reviews/'+id;
  const ref=a=>doc(a.db,path);
  const seedOrder=status=>seed('orders/'+id,{customerId:{stringValue:c.uid},shopId:{stringValue:s.uid},status:{stringValue:status}});
  const submit=(a,extra={})=>setDoc(ref(a),{overall:5,quality:4,delivery:3,service:5,shopId:s.uid,
    visible:true,createdAt:serverTimestamp(),comment:'Comfortable',...extra});
  const reply=(a,extra={})=>updateDoc(ref(a),{reply:'Thank you',repliedAt:serverTimestamp(),...extra});
  const shown=async()=> (await getDocs(query(collection(guest.db,'reviews'),where('visible','==',true)))).docs.some(d=>d.id===id);
  await t.test('only a delivered order and its buyer can publish once',async()=>{
    await denied(submit(c));
    await seedOrder('paid');
    await denied(submit(c));
    await seedOrder('delivered');
    assert.equal((await getDoc(ref(c))).exists(),false);
    for(const a of [guest,s,other]) await denied(submit(a));
    for(const bad of [{overall:0},{quality:6},{service:1.5},{delivery:'5'},{comment:' '},{comment:'x'.repeat(501)},
      {shopId:rival.uid},{customerId:c.uid},{reply:'fake'},{createdAt:new Date(0)},{visible:false}]) await denied(submit(c,bad));
    await submit(c);
    await denied(submit(c,{overall:1}));
    await denied(deleteDoc(ref(c)));
    assert.equal(await shown(),true);
    await denied(getDoc(doc(guest.db,'orders',id)));
  });
  await t.test('single owner reply without modifying buyer feedback',async()=>{
    for(const a of [rival,c,guest]) await denied(reply(a));
    for(const bad of [{overall:1},{comment:'changed'},{reply:' '},{reply:'x'.repeat(501)}]) await denied(reply(s,bad));
    await reply(s);
    await denied(reply(s,{reply:'new'}));
    assert.equal((await getDoc(ref(guest))).data().reply,'Thank you');
  });
  await t.test('moderation requires a current grant and keeps the audit private',async()=>{
    const hide=a=>updateDoc(ref(a),{visible:false});
    const grant=ms=>seed('adminAccess/+910000000707',{expires:{timestampValue:new Date(Date.now()+ms).toISOString()}});
    await grant(-1000);
    for(const a of [c,s,admin]) await denied(hide(a));
    await grant(60000);
    await denied(updateDoc(ref(admin),{visible:false,comment:'changed'}));
    const audit=doc(collection(admin.db,'audit'));
    const batch=writeBatch(admin.db);
    batch.update(ref(admin),{visible:false});
    batch.set(audit,{at:serverTimestamp(),actor:admin.uid,action:'Hide',target:path,reason:'Private',subject:'Review'});
    await batch.commit();
    assert.equal(await shown(),false);
    for(const a of [guest,other]) await denied(getDoc(ref(a)));
    await denied(getDoc(doc(c.db,audit.path)));
    assert.equal((await getDoc(ref(c))).data().visible,false);
    await denied(submit(c));
    await updateDoc(ref(admin),{visible:true});
    assert.equal(await shown(),true);
    assert.equal((await getDoc(ref(guest))).data().reason,undefined);
  });
  await t.test('private order complaints and resolution',async()=>{
    const caseId=randomUUID();
    const ticket=a=>doc(a.db,'cases',caseId);
    const report=a=>setDoc(ticket(a),{orderId:id,reporter:a.uid,message:'Delivery issue',status:'Open',createdAt:serverTimestamp()});
    await denied(report(other));
    await report(c);
    await denied(getDoc(ticket(s)));
    const step=(a,status)=>updateDoc(ticket(a),{status,reviewedAt:serverTimestamp(),reason:'Follow up'});
    await denied(step(c,'Resolved'));
    await step(admin,'Investigating');
    await step(admin,'Resolved');
    assert.equal((await getDoc(ticket(c))).data().status,'Resolved');
  });
});
