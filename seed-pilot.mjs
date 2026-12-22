// Local development only. Never takes an endpoint or credentials from the environment.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initializeApp,deleteApp} from 'firebase/app';
import {getFirestore,connectFirestoreEmulator,doc,getDoc,collection,getDocs,query,where,writeBatch,
  setDoc,updateDoc,serverTimestamp as now,setLogLevel} from 'firebase/firestore';
import {shops,products,price,phone} from './pilot-data.mjs';
import {review} from './review-shop.mjs';

const projectId='demo-cottoncart', auth='http://127.0.0.1:9099', apps=[];
setLogLevel('silent');
async function otp(path,body){
  const res=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:'+path+'?key=demo-cottoncart-local-only',
    {method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.ok(res.ok,'Local Auth is unavailable');
  return res.json();
}
function database(name,token){
  const app=initializeApp({projectId},name);
  apps.push(app);
  const db=getFirestore(app);
  connectFirestoreEmulator(db,'127.0.0.1',8080,token?{mockUserToken:token}:{});
  return db;
}
async function account(i,role,name){
  const phoneNumber='+91'+phone(i);
  const {sessionInfo}=await otp('sendVerificationCode',{phoneNumber});
  const response=await fetch(auth+'/emulator/v1/projects/demo-cottoncart/verificationCodes',{redirect:'error'});
  const {verificationCodes}=await response.json();
  const {code}=verificationCodes.find(v=>v.sessionInfo===sessionInfo)??verificationCodes.find(v=>v.phoneNumber===phoneNumber);
  const {localId:uid,idToken}=await otp('signInWithPhoneNumber',{sessionInfo,code});
  assert.ok(idToken && uid);
  const db=database(uid,idToken), ref=doc(db,'users',uid);
  const profile=await getDoc(ref);
  if(!profile.exists()) await setDoc(ref,{uid,role,phone:phone(i),email:'',name,createdAt:now()});
  else assert.equal(profile.get('role'),role,'Unexpected account role, stopping');
  return {db,uid};
}
function image(i,id){
  const bytes=readFileSync(new URL('./demo-assets/'+i+'-'+id+'.webp',import.meta.url));
  assert.ok(bytes.length<150000 && bytes.toString('ascii',8,12)==='WEBP');
  return 'data:image/webp;base64,'+bytes.toString('base64');
}
const denied=p=>assert.rejects(p,{code:'permission-denied'});
const guest=database('guest');
try{
  const buyer=await account(4,'customer','Anu Demo');
  const friend=await account(5,'customer','Dev Demo');
  const owners=[];
  for(const [i,[name,owner,area,pincode,lat,lng]] of shops.entries()){
    const {uid,db}=await account(i,'shop',owner+' Demo');
    owners.push({uid,db});
    const shop=doc(db,'shops',uid);
    if((await getDoc(shop)).exists()){
      console.log('Existing shop left unchanged:',name);continue;
    }
    const photo=image(i,0);
    await setDoc(shop,{uid,name,ownerName:owner+' Demo',phone:phone(i),email:'',address:'Demo Lane '+(i+1)+', '+area,
      city:'Bengaluru',state:'Karnataka',pincode,lat,lng,tags:['cotton','spring','foam','coir','custom'],
      minPrice:price(i,6200),maxPrice:price(i,14500),imageUrl:photo,isActive:false,totalOrders:0,rating:0,reviewCount:0,createdAt:now()});
    await updateDoc(shop,{locality:area,hours:'10 am – 7 pm',deliveryKm:12,reviewState:'pending'});
    await denied(updateDoc(shop,{isActive:true}));
    await denied(getDoc(doc(guest,'shops',uid)));
    await denied(getDoc(doc(buyer.db,'shops',uid)));
    const batch=writeBatch(db);
    for(const [j,[category,title,sizeLabel,p,kg]] of products.entries()){
      const amount=price(i,p);
      batch.set(doc(db,'shops',uid,'items','demo-'+(j+1)),{
        shopId:uid,name:title,category,description:area+' demo collection · '+title+' · '+sizeLabel,
        price:amount,mrp:amount+Math.round(amount/10),sizeLabel,fabricType:'Cotton',hasFilling:kg>0,
        ...(kg?{cottonType:j===0?'pure':'mixed',fillWeightKg:kg}:{}),stockCount:3+i+j,
        isActive:true,images:[image(i,j+1)],tags:['cotton'],createdAt:now(),updatedAt:now()});
    }
    await batch.commit();
    await denied(getDoc(doc(guest,'shops',uid,'items','demo-1')));
    await review(uid,true);
    // The reviewer helper only publishes the public projection. Owner writes remain rules enforced.
    const listing=await getDoc(doc(guest,'listings',uid));
    assert.equal(listing.get('imageUrl'),photo);
    assert.equal(listing.get('locality'),area);
    for(const key of ['phone','email','ownerName','address'])assert.equal(listing.get(key),undefined);
    assert.equal((await getDoc(doc(buyer.db,'shops',uid))).get('name'),name);
    for(const viewer of [db,guest,buyer.db]){
      const rows=await getDocs(query(collection(viewer,'shops',uid,'items'),where('isActive','==',true)));
      assert.equal(rows.size,12);
      assert.equal(new Set(rows.docs.map(d=>d.get('category'))).size,9);
      for(const d of rows.docs){
        const n=Number(d.id.split('-')[1]);
        assert.equal(d.get('price'),price(i,products[n-1][3]));
        assert.equal(d.get('images')[0],image(i,n));
      }
    }
    await denied(updateDoc(doc(friend.db,'shops',uid,'items','demo-1'),{price:1}));
    console.log(name,area,'verified 12 prices and images as owner, guest and customer');
  }
  assert.equal(new Set(owners.map(o=>o.uid)).size,4);
  for(const [i,{db}] of owners.entries()){
    const rival=owners[(i+1)%4].uid;
    await denied(getDoc(doc(db,'shops',rival)));
    await denied(updateDoc(doc(db,'shops',rival,'items','demo-1'),{price:1}));
  }
  console.log('Four distinct shop owners and two buyers verified. Cross-owner access denied.');
}finally{await Promise.all(apps.map(deleteApp));}

