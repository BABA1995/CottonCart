// Run with demo-referrals Firestore emulator on 127.0.0.1:8191 using firestore.rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { initializeApp,deleteApp } from 'firebase/app';
import { getFirestore,connectFirestoreEmulator,doc,updateDoc,writeBatch,getDoc,setDoc,getDocs,collection,query,where,serverTimestamp,setLogLevel } from 'firebase/firestore';
const require=createRequire(import.meta.url);
require.extensions['.ts']=(mod,file)=>mod._compile(ts.transpileModule(readFileSync(file,'utf8'),
  {compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText,file);
const {bengaluruAreas,campaignSource,shopLink,draft,referralSource,firstSource}=require('./src/app/models/marketing.ts');
const {performanceReport}=require('./src/app/models/performance.ts');
delete require.extensions['.ts'];
setLogLevel('silent');
test('Bengaluru discovery, share links, Kannada drafts and QR generation',()=>{
  const area={city:'Bangalore',locality:'BTM Layout',pincode:'560076'};
  assert.deepEqual(bengaluruAreas([area,{...area,city:'Bengaluru'},{...area,city:'Delhi',locality:'Other'}]),['BTM Layout']);
  const src=campaignSource('poster','BTM Layout #1');
  assert.equal(src,'blr_poster_btm_layout_1');
  assert.ok(campaignSource('instagram','x'.repeat(70)).length<=32);
  const url=shopLink('http://localhost:4200','shop1',src);
  assert.equal(url,'http://localhost:4200/customer/shop/shop1?utm_source='+src);
  assert.ok(draft('Shop','BTM',url,true,'CC1234567890').includes('ರೆಫರಲ್ ಕೋಡ್'));
  assert.ok(draft('Shop','BTM',url,false,'').includes(url));
  const qr=require('qrcode-generator')(0,'M');
  qr.addData(url);qr.make();
  assert.match(qr.createDataURL(5),/^data:image\/gif;base64,/);
});
test('first attribution persists, invalid codes excluded and conversions counted once',()=>{
  const source=referralSource(' cc1234567890 ');
  assert.equal(source,'ref_CC1234567890');
  assert.equal(firstSource(source,'search'),source);
  assert.equal(firstSource('list',source),source);
  assert.equal(firstSource('search','blr_poster_btm'),'blr_poster_btm');
  assert.equal(firstSource('blr_poster_btm',source),'blr_poster_btm');
  assert.equal(firstSource('map','ref_invalid'),'map');
  assert.equal(firstSource(null,'ref_bad'),'');
  assert.equal(referralSource('../bad'),'');
  const base={shopId:'s',createdAt:new Date(1)};
  const order={...base,status:'delivered',leadId:'L'};
  const r=performanceReport({orders:[order,order],leads:[{...base,id:'L',source},{...base,id:'M',source:'blr_poster'}],
    visits:[{...base,kind:'shop',source}],reviews:[]},0);
  assert.deepEqual([r.referred,r.converted,r.referralRate],[1,1,'100%']);
});

test('referrals on the isolated emulator',async t=>{
  const projectId='demo-referrals';
  async function seed(path,fields){
    const r=await fetch('http://127.0.0.1:8191/v1/projects/demo-referrals/databases/(default)/documents/'+path,
      {method:'PATCH',redirect:'error',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({fields})});
    assert.ok(r.ok);
  }
  async function account(role){
    const uid=randomUUID();
    const app=initializeApp({projectId},uid);
    t.after(()=>deleteApp(app));
    const db=getFirestore(app);
    connectFirestoreEmulator(db,'127.0.0.1',8191,role?{mockUserToken:{sub:uid,phone_number:role==='admin'?'+910000000707':'+919876543210',firebase:{sign_in_provider:'phone'}}}:{});
    if(role) await seed('users/'+uid,{role:{stringValue:role}});
    return {db,uid};
  }
  const denied=p=>assert.rejects(p,{code:'permission-denied'});
  const c=await account('customer'), s=await account('shop'), other=await account('customer'), guest=await account();


  const source='ref_CC'+randomUUID().slice(0,8).toUpperCase()+'FF';
  const shopId=s.uid;
  const shop=async(id,isActive)=>seed('shops/'+id,{isActive:{booleanValue:isActive},name:{stringValue:'Test'}});
  await shop(shopId,true);
  await shop('second',true);
  const issue=(a,ownerId=a.uid,id=shopId)=>{
    const batch=writeBatch(a.db);
    batch.set(doc(a.db,'invites',source),{shopId:id});
    batch.set(doc(a.db,'referrers',source),{shopId:id,ownerId});
    return batch.commit();
  };
  const visit=(id,src)=>setDoc(doc(collection(guest.db,'visits')),{shopId:id,source:src,itemId:'',kind:'shop',createdAt:serverTimestamp()});
  const lead=(a,id,src)=>setDoc(doc(a.db,'leads',a.uid+'_'+id),{customerId:a.uid,shopId:id,shopName:'Test',
    reference:'CC-12345678-1234',createdAt:serverTimestamp(),lastAt:serverTimestamp(),actions:{call:serverTimestamp()},product:'',source:src});
  await t.test('customer-only issuance, shop-only public lookup, immutable ownership',async()=>{
    await denied(issue(guest));
    await denied(issue(s));
    await denied(issue(c,other.uid));
    await denied(issue(c,c.uid,'missing'));
    await denied(setDoc(doc(c.db,'invites',source),{shopId}));
    await issue(c);
    await denied(issue(other));
    assert.deepEqual((await getDoc(doc(guest.db,'invites',source))).data(),{shopId});
    await denied(getDocs(collection(guest.db,'invites')));
    await denied(getDoc(doc(other.db,'referrers',source)));
    const mine=await getDocs(query(collection(c.db,'referrers'),where('ownerId','==',c.uid)));
    assert.equal(mine.docs[0].id,source);
  });
  await t.test('guest traffic, wrong-shop and fake code rejection',async()=>{
    await visit(shopId,'blr_poster_btm');
    await visit(shopId,source);
    await denied(visit('second',source));
    await denied(visit(shopId,'ref_invalid'));
  });
  await t.test('self-referral denied, direct fallback works, lead attribution immutable',async()=>{
    await denied(lead(c,shopId,source));
    await lead(c,shopId,'direct');
    await denied(lead(other,'second',source));
    await denied(lead(other,shopId,'ref_CC0000000000'));
    await lead(other,shopId,source);
    await denied(updateDoc(doc(other.db,'leads',other.uid+'_'+shopId),{source:'direct'}));
    await denied(getDoc(doc(c.db,'leads',other.uid+'_'+shopId)));
    await shop(shopId,false);
    await denied(getDoc(doc(guest.db,'invites',source)));
  });
});
