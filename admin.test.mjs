import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {initializeApp,deleteApp} from 'firebase/app';
import {getFirestore,connectFirestoreEmulator,doc,getDoc,setDoc,updateDoc,deleteDoc,getDocs,collection,collectionGroup,serverTimestamp as now,writeBatch,setLogLevel} from 'firebase/firestore';
setLogLevel('silent');
const root='http://127.0.0.1:8187/v1/projects/demo-admin/databases/(default)/documents/';
const denied=p=>assert.rejects(p,{code:'permission-denied'});
async function seed(path,fields){
  const r=await fetch(root+path,{method:'PATCH',redirect:'error',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields})});
  assert.ok(r.ok);
}
test('V0.7 isolated admin rules',async t=>{
  function account(number){
    const uid=randomUUID();
    const app=initializeApp({projectId:'demo-admin'},uid);
    t.after(()=>deleteApp(app));
    const db=getFirestore(app);
    connectFirestoreEmulator(db,'127.0.0.1',8187,number?{mockUserToken:{sub:uid,phone_number:'+91'+number,firebase:{sign_in_provider:'phone'}}}:{});
    return {db,uid,number};
  }
  const a=account('0000000707'),s=account('9000000100'),c=account('9000000101'),g=account(),x=account('9000000102');
  const ref=(u,p)=>doc(u.db,p);
  const shop='shops/'+s.uid, listing='listings/'+s.uid, pay='paymentSettings/'+s.uid, user='users/'+c.uid;
  const decision={reason:'Test review',reviewedAt:now()};
  const permit='adminAccess/+910000000707';
  const grant=ms=>seed(permit,{expires:{timestampValue:new Date(Date.now()+ms).toISOString()}});
  await grant(-60000);
  for (const u of [s,c,x])await setDoc(ref(u,'users/'+u.uid),{uid:u.uid,role:u===s?'shop':'customer',name:'Test',email:'',phone:u.number,createdAt:now()});
  await t.test('no self-provisioning or expired grants',async()=>{
    await denied(getDocs(collection(a.db,'users')));
    await denied(setDoc(ref(c,permit),{expires:new Date()}));
    await grant(600000);
    await getDoc(ref(a,permit));
    await getDocs(collection(a.db,'users'));
    for(const u of [g,c,s])await denied(getDocs(collection(u.db,'users')));
  });
  await setDoc(ref(s,shop),{uid:s.uid,name:'QA',isActive:false,createdAt:now(),totalOrders:0,rating:0,reviewCount:0});
  function publish(u,extra={}){
    const b=writeBatch(u.db);
    b.update(ref(u,shop),{...decision,reviewState:'approved',isActive:true});
    b.set(ref(u,listing),{name:'QA',isActive:true,...extra});
    return b.commit();
  }
  await t.test('only atomic approvals with private fields excluded',async()=>{
    await denied(publish(s));
    await denied(publish(a,{phone:'private'}));
    await denied(updateDoc(ref(a,shop),{...decision,reviewState:'approved',isActive:true}));
    await publish(a);
    assert.ok((await getDoc(ref(g,listing))).exists());
    await denied(getDoc(ref(g,shop)));
    await denied(updateDoc(ref(a,shop),{...decision,reviewState:'suspended',isActive:false}));
    const b=writeBatch(a.db);
    b.update(ref(a,shop),{...decision,reviewState:'suspended',isActive:false});
    b.delete(ref(a,listing));await b.commit();
    await denied(updateDoc(ref(s,shop),{name:'bypass'}));
    await publish(a);
  });
  await t.test('payment details remain private and changes reset review',async()=>{
    await setDoc(ref(s,pay),{upi:'store@demo',reviewed:false});
    await denied(updateDoc(ref(s,pay),{reviewed:true}));
    await denied(getDoc(ref(c,pay)));
    await updateDoc(ref(a,pay),{...decision,reviewed:true});
    await denied(updateDoc(ref(a,pay),{...decision,upi:'another@demo'}));
    await setDoc(ref(s,pay),{upi:'new@demo',reviewed:false});
  });
  await t.test('product moderation and customer suspension',async()=>{
    const item=shop+'/items/one';
    await setDoc(ref(s,item),{name:'Demo',shopId:s.uid,price:88,isActive:true});
    await getDocs(collectionGroup(a.db,'items'));
    await updateDoc(ref(a,item),{...decision,blocked:true,isActive:false});
    await denied(updateDoc(ref(s,item),{isActive:true}));
    await denied(getDoc(ref(g,item)));
    await updateDoc(ref(a,item),{...decision,blocked:false});
    await updateDoc(ref(s,item),{isActive:true});
    await getDoc(ref(g,item));
    await denied(updateDoc(ref(a,user),{...decision,role:'shop'}));
    await updateDoc(ref(a,user),{...decision,disabled:true});
    await denied(getDoc(ref(c,shop)));
    await denied(updateDoc(ref(c,user),{disabled:false}));
    await updateDoc(ref(a,user),{...decision,disabled:false});
    await getDoc(ref(c,shop));
  });
  await t.test('complaint ownership, decisions and immutable audit records',async()=>{
    const order='orders/'+c.uid,issue='cases/'+c.uid;
    await seed(order,{customerId:{stringValue:c.uid},shopId:{stringValue:s.uid},status:{stringValue:'requested'}});
    await denied(updateDoc(ref(a,order),{status:'delivered',updatedAt:now()}));
    const send=u=>setDoc(ref(u,issue),{reporter:u.uid,orderId:c.uid,status:'Open',message:'Review',createdAt:now()});
    await denied(send(x));await send(c);
    await denied(getDoc(ref(s,issue)));await denied(getDoc(ref(x,issue)));
    await denied(updateDoc(ref(c,issue),{...decision,status:'Resolved'}));
    await denied(updateDoc(ref(a,issue),{...decision,status:'Resolved'}));
    await updateDoc(ref(a,issue),{...decision,status:'Investigating'});
    await updateDoc(ref(a,issue),{...decision,status:'Resolved'});
    assert.equal((await getDoc(ref(c,issue))).data().status,'Resolved');
    const log='audit/'+c.uid;
    await setDoc(ref(a,log),{actor:a.uid,at:now(),action:'Resolve',subject:'QA',target:issue,reason:'Test'});
    await denied(getDoc(ref(c,log)));await denied(deleteDoc(ref(a,log)));
    await denied(updateDoc(ref(a,log),{reason:'changed'}));
  });
});

