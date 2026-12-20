// Run against the isolated Firestore emulator loaded with firestore.online.rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, writeBatch,
  setLogLevel, serverTimestamp as now
} from 'firebase/firestore';
import { checkQuotes } from './quote.test.mjs';

setLogLevel('silent');
test('India test accounts, private shop data and custom quotation workflow', async t => {
  function client(phone) {
    const uid = randomUUID();
    const app = initializeApp({projectId:'demo-online'},uid);
    t.after(()=>deleteApp(app));
    const db = getFirestore(app);
    const token = {sub:uid, user_id:uid, phone_number:'+91'+phone, firebase:{sign_in_provider:'phone'}};
    connectFirestoreEmulator(db,'127.0.0.1',8185,phone ? {mockUserToken:token} : {});
    return {uid,db,phone};
  }
  const denied = p => assert.rejects(p,{code:'permission-denied'});
  const guest = client(), shop = client('8976543210'), buyer = client('9876543210'), other = client('0000000000');
  const user = ({db,uid,phone},role) => setDoc(doc(db,'users',uid),{
    uid,phone,email:'',role,name:'Test',createdAt:new Date()
  });
  await denied(user(buyer,'shop'));
  await denied(user(other,'customer'));
  await user(shop,'shop');
  await user(buyer,'customer');
  const listing = u => doc(u.db,'listings',shop.uid);
  const store = u => doc(u.db,'shops',shop.uid);
  const b = writeBatch(shop.db);
  b.set(store(shop),{uid:shop.uid,isActive:true,name:'Demo',totalOrders:0,rating:0,reviewCount:0,createdAt:new Date()});
  b.set(listing(shop),{name:'Demo',isActive:true});
  await b.commit();
  await getDoc(listing(guest));
  await denied(getDoc(store(guest)));
  await denied(getDoc(doc(shop.db,'users',buyer.uid)));
  await denied(setDoc(listing(buyer),{isActive:true}));
  await denied(setDoc(listing(shop),{isActive:true,phone:'private'}));
  await getDoc(store(buyer));
  await setDoc(doc(buyer.db,'leads',buyer.uid+'_'+shop.uid),{
    customerId:buyer.uid,shopId:shop.uid,shopName:'Demo',source:'direct',product:'',
    reference:'CC-12345678-ABCD',createdAt:now(),lastAt:now(),actions:{custom:now()}
  });
  await checkQuotes(buyer,shop,other);
});

