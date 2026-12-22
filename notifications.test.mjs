// Run with a separate Firestore emulator on 127.0.0.1:8188 using firestore.rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { initializeApp,deleteApp } from 'firebase/app';
import { getFirestore,connectFirestoreEmulator,doc,getDoc,setDoc,deleteDoc,getDocs,collection,query,where,serverTimestamp,setLogLevel } from 'firebase/firestore';
const require=createRequire(import.meta.url);
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,'utf8'),
  {compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText,file);
const {thread,whatsappDraft}=require('./src/app/models/inbox.ts');
delete require.extensions['.ts'];
setLogLevel('silent');

test('quotes, payments, manufacturing and delivery alert the other party',()=>{
  const statuses=['requested','quoted','accepted','reported','confirmed','in_progress','ready','balance_reported','paid'];
  const order={shopId:'s',customerId:'c',size:'Custom',status:'delivered',updatedAt:new Date(10),
    history:statuses.map((status,i)=>({status,at:new Date(i+1)}))};
  const customer=thread(order,'c',[]);
  assert.equal(customer.unread,6);
  assert.equal(thread(order,'s',[]).unread,4);
  assert.equal(thread(order,'c',[],customer.through).unread,0);
  assert.equal(customer.latest.text,'Order delivered');
  assert.equal(customer.events[5].text,'30% advance confirmed');
  assert.equal(thread({...order,status:'accepted',history:order.history.slice(0,4)},'c',[],new Date(4)).unread,1);
  const standard={...order,history:[],size:'Single',createdAt:new Date(1),status:'cancelled'};
  assert.equal(thread(standard,'s',[],new Date(2)).unread,0);
  assert.equal(thread(standard,'s',[]).latest.text,'Order cancelled');
  assert.equal(thread(standard,'s',[]).unread,1);
  assert.equal(thread(standard,'c',[]).unread,1);
  const messages=['s','c'].map((senderId,i)=>({senderId,text:'Hello',createdAt:new Date(12+i)}));
  assert.equal(thread(order,'s',messages,customer.through).unread,1);
  assert.equal(thread(order,'c',messages,customer.through).unread,1);
  assert.equal(thread({...order,history:[],size:'Single',status:'pending'},'s',[]).unread,1);
});

test('WhatsApp draft references order and lead without sending',()=>{
  const url=new URL(whatsappDraft('+91 98765 43210','xyzabcdef','CC-test'));
  assert.equal(url.origin+url.pathname,'https://wa.me/919876543210');
  assert.match(url.searchParams.get('text'),/#ABCDEF.*CC-test/);
  assert.throws(()=>whatsappDraft('123','id','ref'));
});

test('private two-way messaging and independent read positions',async t=>{
  const projectId='demo-alerts';
  async function seed(path,fields){
    const r=await fetch('http://127.0.0.1:8188/v1/projects/demo-alerts/databases/(default)/documents/'+path,
      {method:'PATCH',redirect:'error',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields})});
    assert.ok(r.ok);
  }
  async function account(role){
    const uid=randomUUID();
    const app=initializeApp({projectId},uid);
    t.after(()=>deleteApp(app));
    const db=getFirestore(app);
    connectFirestoreEmulator(db,'127.0.0.1',8188,role?{mockUserToken:{sub:uid,phone_number:'+919876543210',firebase:{sign_in_provider:'phone'}}}:{});
    if(role) await seed('users/'+uid,{role:{stringValue:role}});
    return {db,uid};
  }
  const denied=p=>assert.rejects(p,{code:'permission-denied'});
  const c=await account('customer'), s=await account('shop'), other=await account('customer'), guest=await account();
  const orderId=randomUUID();
  await seed('orders/'+orderId,{customerId:{stringValue:c.uid},shopId:{stringValue:s.uid}});
  const send=(a,extra={})=>setDoc(doc(collection(a.db,'orderMessages')),{senderId:a.uid,orderId,
    customerId:c.uid,shopId:s.uid,text:'Hello',createdAt:serverTimestamp(),...extra});
  await send(c);
  await send(s,{text:'Hello\nthere'});
  const list=(a,key)=>getDocs(query(collection(a.db,'orderMessages'),where(key,'==',a.uid)));
  const rows=await list(c,'customerId');
  assert.equal(rows.size,2);
  assert.equal((await list(s,'shopId')).size,2);
  const msg=rows.docs[0];
  for(const a of [other,guest]) await denied(getDoc(doc(a.db,msg.ref.path)));
  await denied(deleteDoc(msg.ref));
  await denied(setDoc(msg.ref,{text:'Edited'},{merge:true}));
  await denied(send(other,{customerId:other.uid}));
  for(const extra of [{senderId:s.uid},{orderId:'missing'},{shopId:other.uid},{text:'   '},{text:'x'.repeat(501)},{createdAt:new Date(0)},{admin:true}]) await denied(send(c,extra));
  const path='users/'+c.uid+'/inboxReads/'+orderId;
  const read=doc(c.db,path);
  await setDoc(read,{seenAt:msg.data().createdAt});
  await setDoc(read,{seenAt:serverTimestamp()});
  assert.equal((await getDocs(collection(c.db,'users',c.uid,'inboxReads'))).size,1);
  await denied(setDoc(read,{seenAt:new Date(0)}));
  await denied(getDoc(doc(s.db,path)));
  await denied(setDoc(doc(s.db,path),{seenAt:serverTimestamp()}));
  await seed('users/'+s.uid,{role:{stringValue:'shop'},disabled:{booleanValue:true}});
  await denied(send(s));
});
