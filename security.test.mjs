import { checkQuotes } from './quote.test.mjs';
import { review } from './review-shop.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, createUserWithEmailAndPassword } from 'firebase/auth';
import {
  getFirestore, connectFirestoreEmulator, setLogLevel, doc, setDoc, updateDoc, getDoc,
  writeBatch, deleteDoc, collection, getDocs, query, where, orderBy, serverTimestamp
} from 'firebase/firestore';

setLogLevel('silent');
const denied = promise => assert.rejects(promise, { code: 'permission-denied' });
const projectId = 'demo-cottoncart';

test('CottonCart V0.13 local access controls', { timeout: 60000 }, async t => {
  async function client(role) {
    const name = randomUUID();
    const app = initializeApp({ projectId, apiKey: 'demo-cottoncart-local-only' }, name);
    t.after(() => deleteApp(app));
    const auth = getAuth(app);
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    const db = getFirestore(app);
    if (!role || role === 'legacy') connectFirestoreEmulator(db, '127.0.0.1', 8080);
    if (!role) return { db };
    if (role === 'legacy') {
      const {user} = await createUserWithEmailAndPassword(auth, name + '@example.test', randomUUID());
      return {db, uid:user.uid};
    }
    const phone = '9' + String(Math.floor(Math.random()*1e9)).padStart(9,'0');
    // The Node SDK lacks the browser reCAPTCHA flow. Request the code from local Auth.
    const challenge = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=demo-cottoncart-local-only',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phoneNumber:'+91'+phone})
    });
    const {sessionInfo} = await challenge.json();
    const res = await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-cottoncart/verificationCodes');
    const {verificationCodes} = await res.json();
    const code = verificationCodes.find(v=>v.phoneNumber === '+91'+phone).code;
    const verified = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPhoneNumber?key=demo-cottoncart-local-only',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sessionInfo,code})
    });
    const {idToken,localId:uid} = await verified.json();
    assert.ok(idToken && uid);
    connectFirestoreEmulator(db,'127.0.0.1',8080,{mockUserToken:idToken});
    const profile = { uid, role, email:'', phone, name: role, createdAt: new Date() };
    const ref = doc(db, 'users', uid);
    await denied(setDoc(ref, { ...profile, role: 'admin' }));
    await denied(setDoc(ref, {...profile, phone:'0000000000'}));
    await setDoc(ref, profile);
    return { db, uid };
  }
  await t.test('password sessions cannot access private profiles', async () => {
    const legacy = await client('legacy');
    await denied(getDoc(doc(legacy.db,'users',legacy.uid)));
  });
  const guest = await client();
  const c = await client('customer'), other = await client('customer');
  const shop = await client('shop'), rival = await client('shop');
  const profile = u => doc(u.db, 'users', c.uid);
  const store = u => doc(u.db, 'shops', shop.uid);
  const item = u => doc(store(u), 'items', 'pillow');
  const order = u => doc(u.db, 'orders', c.uid);
  const change = (u, status) => updateDoc(order(u), { status, updatedAt: serverTimestamp() });

  await t.test('profiles are private and roles immutable', async () => {
    assert.equal((await getDoc(profile(c))).data().role, 'customer');
    for (const u of [guest, other, shop]) await denied(getDoc(profile(u)));
    await denied(updateDoc(profile(c), { role: 'shop' }));
    await denied(setDoc(doc(c.db, 'admin', c.uid), { admin: true }));
  });

  await t.test('active shop discovery requires customer login and ownership protects writes', async () => {
    const data = { uid: shop.uid, name: 'Demo', city: 'Bengaluru', pincode: '560001', phone: '0000000000', address: 'Demo street', lat: 12.975, lng: 77.599, isActive: false, rating: 0,
      reviewCount: 0, totalOrders: 0, createdAt: serverTimestamp() };
    await denied(setDoc(doc(c.db, 'shops', c.uid), { ...data, uid: c.uid }));
    await denied(setDoc(store(shop), {...data,isActive:true}));
    await denied(setDoc(store(shop),{...data,minPrice:'invalid'}));
    await denied(setDoc(store(shop),{...data,imageUrl:'https://example.invalid/demo.png'}));
    await denied(setDoc(store(shop),{...data,lat:92}));
    await setDoc(store(shop), data);
    await denied(getDoc(store(c)));
    await denied(updateDoc(store(shop),{isActive:true}));
    await denied(setDoc(doc(shop.db,'listings',shop.uid),data));
    await review(shop.uid,true);
    const listing = (await getDoc(doc(guest.db,'listings',shop.uid))).data();
    assert.equal(listing.phone,undefined);
    assert.equal(listing.address,undefined);
    assert.notEqual(listing.lat,data.lat);
    assert.equal((await getDoc(store(c))).data().phone,data.phone);
    await denied(getDoc(store(guest)));
    await denied(updateDoc(store(rival), { name: 'Changed' }));
    await denied(updateDoc(store(shop), { rating: 5 }));
    const shops = await getDocs(query(collection(c.db, 'shops'), where('isActive','==',true)));
    assert.ok(shops.docs.some(d => d.id === shop.uid));
  });

  await t.test('private demo payment settings cannot be published or self-approved', async () => {
    const pay = u => doc(u.db,'paymentSettings',shop.uid);
    await denied(setDoc(pay(shop),{upi:'shop@bank',reviewed:false}));
    await setDoc(pay(shop),{upi:'shop@demo',reviewed:false});
    await denied(updateDoc(pay(shop),{reviewed:true}));
    for (const u of [c,guest,rival]) await denied(getDoc(pay(u)));
    assert.equal((await getDoc(pay(shop))).data().upi,'shop@demo');
  });
  await t.test('catalog visibility and ownership', async () => {
    await setDoc(item(shop), { shopId: shop.uid, price: 200, isActive: false });
    await denied(updateDoc(item(shop),{stockCount:-1}));
    await denied(updateDoc(item(shop),{images:['https://example.invalid/demo.jpg']}));
    await denied(updateDoc(item(shop),{images:['','','','']}));
    await denied(updateDoc(item(shop),{images:['data:image/png;base64,'+'A'.repeat(200008)]}));
    await denied(getDoc(item(c)));
    await denied(getDoc(item(guest)));
    await denied(deleteDoc(item(rival)));
    await updateDoc(item(shop), { isActive: true });
    assert.equal((await getDoc(item(guest))).data().price,200);
    assert.equal((await getDoc(item(c))).data().price, 200);
    await denied(updateDoc(item(c), { price: 1 }));
  });

  const leadId = c.uid + '_' + shop.uid;
  const lead = u=>doc(u.db,'leads',leadId);
  await t.test('views are anonymous, restricted to active shops and readable only by their owner',async()=>{
    const view = u=>doc(u.db,'visits',leadId);
    const data = {shopId:shop.uid,kind:'shop',itemId:'',source:'qr',createdAt:serverTimestamp()};
    await denied(setDoc(view(guest),{...data,phone:'0000000000'}));
    await setDoc(view(guest),data);
    await denied(getDoc(view(rival)));
    await denied(getDoc(view(c)));
    assert.equal((await getDoc(view(shop))).data().source,'qr');
  });
  await t.test('enquiry deduplication and participant privacy',async()=>{
    const data={customerId:c.uid,shopId:shop.uid,shopName:'Demo',source:'qr',product:'',
      reference:'CC-ABCD1234-1234',createdAt:serverTimestamp(),lastAt:serverTimestamp(),actions:{call:serverTimestamp()}};
    await denied(setDoc(lead(guest),data));
    await denied(setDoc(lead(other),data));
    await denied(setDoc(lead(c),{...data,stage:'Converted'}));
    assert.equal((await getDoc(lead(c))).exists(),false);
    await setDoc(lead(c),data);
    for(const channel of ['call','whatsapp','directions','reveal','custom']){
      await setDoc(lead(c),{actions:{[channel]:serverTimestamp()},lastAt:serverTimestamp()},{merge:true});
    }
    for(const u of [other,guest,rival]) await denied(getDoc(lead(u)));
    for(const [u,key] of [[shop,'shopId'],[c,'customerId']]){
      const leads = await getDocs(query(collection(u.db,'leads'),where(key,'==',u.uid)));
      assert.equal(leads.size,1);
      assert.equal(Object.keys(leads.docs[0].data().actions).length,5);
    }
  });
  await t.test('seller stage, customer consent and offline feedback have separate permissions',async()=>{
    await denied(updateDoc(lead(c),{stage:'Converted',followUp:''}));
    await updateDoc(lead(shop),{stage:'Contacted',followUp:'2027-01-01'});
    const feedback={outcome:'Purchased offline',amount:2700,feedback:'Helpful'};
    await denied(updateDoc(lead(shop),feedback));
    await denied(updateDoc(lead(c),{contact:'0000000000'}));
    await updateDoc(lead(c),feedback);
    await updateDoc(lead(c),{contact:'+91'+(await getDoc(profile(c))).data().phone});
    await updateDoc(lead(c),{contact:''});
    assert.equal((await getDoc(lead(shop))).data().amount,2700);
  });

  await t.test('only a customer can submit their own pending order', async () => {
    const data = { customerId: c.uid, shopId: shop.uid, quantity: 1, mattressType:'foam',size:'Double',status: 'pending',
      deliveryAddress: 'Test address', deliveryPhone: '0000000000',
      createdAt: serverTimestamp(), updatedAt: serverTimestamp() };
    await denied(setDoc(order(other), data));
    await denied(setDoc(order(c), { ...data, status: 'confirmed' }));
    await denied(setDoc(order(c), { ...data, paid: true }));
    await denied(setDoc(order(c),data));
    const batch = writeBatch(c.db);
    batch.set(lead(c),{actions:{order:serverTimestamp()},lastAt:serverTimestamp()},{merge:true});
    batch.set(order(c),{...data,leadId});
    await batch.commit();
  });

  await t.test('orders are queryable only by participants', async () => {
    for (const [u, field] of [[c,'customerId'], [shop,'shopId']]) {
      const rows = await getDocs(query(collection(u.db,'orders'),
        where(field,'==',u.uid), orderBy('createdAt','desc')));
      assert.equal(rows.size, 1);
    }
    for (const u of [guest, other, rival]) await denied(getDoc(order(u)));
    await denied(getDocs(collection(c.db, 'orders')));
  });

  await t.test('only assigned shop can advance existing order steps, without changing terms', async () => {
    await denied(change(c, 'confirmed'));
    await denied(change(rival, 'confirmed'));
    await denied(change(shop, 'delivered'));
    await denied(updateDoc(order(shop), { quantity: 2, status: 'confirmed', updatedAt: serverTimestamp() }));
    for (const status of ['confirmed','in_progress','ready','delivered']) await change(shop, status);
    await denied(change(shop, 'cancelled'));
    await denied(deleteDoc(order(c)));
  });
  await t.test('custom quote, correction, 30% rounding, balance correction and delivery gate',()=>checkQuotes(c,shop,other,'Demo',true));
  await t.test('profile edits withdraw listings and products until reapproved', async () => {
    const batch = writeBatch(shop.db);
    assert.equal((await getDoc(store(shop))).data().reviewState,'approved');
    await denied(updateDoc(store(shop),{isActive:false,hours:'9–5'}));
    batch.update(store(shop),{isActive:false,reviewState:'pending',hours:'9–5'});
    batch.delete(doc(shop.db,'listings',shop.uid));
    await batch.commit();
    await denied(getDoc(item(guest)));
    assert.equal((await getDoc(doc(guest.db,'listings',shop.uid))).exists(),false);
    await review(shop.uid,true);
    assert.equal((await getDoc(item(guest))).data().price,200);
  });
  await t.test('account holder can edit name and file a private deletion request',async () => {
    await updateDoc(profile(c),{name:'Example'});
    await setDoc(doc(c.db,'deletionRequests',c.uid),{requestedAt:serverTimestamp()});
    await denied(getDoc(doc(other.db,'deletionRequests',c.uid)));
  });
});
