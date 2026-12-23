import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {runInNewContext} from 'node:vm';
const read=f=>readFileSync('src/'+f,'utf8');
function load(file,mocks={},globals={}){
  const source=read('app/'+file+'.ts');
  const js=ts.transpile(source,{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,experimentalDecorators:true});
  const exports={};
  runInNewContext(js,{exports,require:id=>mocks[id],...globals});
  return exports;
}
const {quoteStage,phases}=load('models/quote-progress');
const {advance,ORDER_STATUS_LABELS}=load('models/order.model');
test('all custom statuses have an appropriate payment or stop state',()=>{
  const expected=[['requested','pending','quoted','revision'],['accepted','reported'],['confirmed','in_progress'],['ready','balance_reported'],['paid'],['delivered']];
  const stopped=['cancelled','declined','refund_requested','refund_issue','refund_sent','refunded'];
  assert.deepEqual([...expected.flat(),...stopped].sort(),Object.keys(ORDER_STATUS_LABELS).sort());
  expected.forEach((group,i)=>group.forEach(s=>assert.equal(quoteStage(s),i)));
  for(const s of stopped)assert.equal(quoteStage(s),-1);
  assert.equal(quoteStage('delivered'),phases.length);
});
test('displayed amounts use the existing 30/70 split and preserve paise',()=>{
  const t=read('app/quote-panel.html');
  assert.match(t,/Advance · 30%.*money\(deposit\)/);
  assert.match(t,/Balance · 70%.*money\(balance\)/);
  const {QuotePanel}=load('quote-panel',{'@angular/core':{Component:()=>()=>{},Input:()=>()=>{},inject:()=>({})},'@angular/forms':{},'@angular/fire/firestore':{},'./order-help':{},'@ionic/angular/standalone':{},'./services/order.service':{},'./models/quote-progress':{phases,quoteStage},'./models/order.model':{advance}});
  const panel=new QuotePanel();
  for(const n of [1200000,10001,10005]){
    panel.order={status:'quoted',quotePaise:n};
    assert.equal(panel.deposit,Math.round(n*.3));
    assert.equal(panel.balance+panel.deposit,n);
  }
});
function navigation(){
  const events=[];
  const controller={navigateRoot:url=>events.push(url),navigateForward:url=>events.push(url)};
  const decorator=()=>()=>{};
  const {PilotNav}=load('pilot-ui',{'@angular/core':{Input:decorator,Output:decorator,Component:decorator,EventEmitter:class{emit(value){events.push(value)}},inject:()=>controller},'@ionic/angular/standalone':{},'ionicons/icons':{}},{localStorage:{setItem:(key,value)=>events.push(value)}});
  return [new PilotNav(),events];
}
test('guest can browse saved items and is directed to sign-in for orders or profile',()=>{
  const [nav,events]=navigation();
  nav.browsing=true;nav.signedIn=false;
  nav.tabs.forEach(t=>nav.go(t));
  assert.deepEqual(events,[false,true,'customer','/login','customer','/login']);
});
test('owner and customer navigation point to separate registered routes',()=>{
  const routes=read('app/app.routes.ts');
  for(const owner of [true,false]){
    const [nav,events]=navigation();
    nav.owner=owner;
    nav.tabs.forEach(t=>nav.go(t));
    assert.equal(events.length,4);
    for(const url of events){
      assert.ok(url.startsWith(owner?'/shop/':'/customer'));
      assert.ok(routes.includes("'"+url.slice(1).split('?')[0]+"'"));
    }
    if(!owner)assert.ok(events.includes('/customer?saved=1'));
  }
});
test('failed reads offer a retry instead of an empty state',()=>{
  for(const page of ['customer/home','customer/my-orders','customer/shop-detail','customer/item-detail','shop/catalog','shop/dashboard','shop/orders']){
    const source=read('app/pages/'+page+'/'+page.split('/')[1]+'.page.html');
    assert.match(source,/<bb-loading/);
    assert.match(source,/<bb-retry [^>]*\(retry\)=/);
    assert.match(source,/!loadFailed && !loading/);
  }
});
test('light and dark text, accents, warm labels and controls have contrast of at least 4.5:1',()=>{
  function lum(hex){
    return hex.match(/../g).map(c=>parseInt(c,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((v,c,i)=>v+c*[.2126,.7152,.0722][i],0);
  }
  for(const [a,b] of [['182b23','faf8f2'],['53675c','faf8f2'],['06452e','ffffff'],['694008','fff1ce'],['eef6f2','1b2924'],['b9c9c2','13201b'],['90dfb5','284438'],['ffd980','44361b'],['332500','ffbe43']]){
    const x=lum(a),y=lum(b);
    assert.ok((Math.max(x,y)+.05)/(Math.min(x,y)+.05)>=4.5);
  }
});
