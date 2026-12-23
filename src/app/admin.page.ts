import { ThemeToggle } from './appearance';
import { PerformancePanel } from './performance-panel';
import { Component, NgZone, inject, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent } from '@ionic/angular/standalone';
import { getApps, initializeApp } from 'firebase/app';
import { RecaptchaVerifier, ConfirmationResult, connectAuthEmulator, getAuth, initializeAuth, inMemoryPersistence, signInWithPhoneNumber, signOut } from 'firebase/auth';
import { collection, collectionGroup, connectFirestoreEmulator, doc, getDocFromServer, getFirestore, onSnapshot, runTransaction, serverTimestamp, Unsubscribe, Timestamp } from 'firebase/firestore';
import { environment } from '../environments/environment';
import { ORDER_STATUS_LABELS, OrderStatus } from './models/order.model';

interface Row {
  kind:string; leadId?:string; actions?:{call?:unknown;whatsapp?:unknown};
  receivedAt?:Timestamp; balanceReceivedAt?:Timestamp; advancePaise?:number; balancePaise?:number; refundPaise?:number;
  visible:boolean; overall:number; quality:number; delivery:number; service:number; comment:string; reply?:string;
  id:string; path:string; name:string; ownerName:string; phone:string; address:string; city:string; state:string;
  pincode:string; isActive:boolean; reviewState:string; reason:string; upi:string; reviewed:boolean; role:string;
  disabled:boolean; shopId:string; shopName:string; price:number; blocked:boolean; status:string; orderId:string;
  reporter:string; message:string; subject:string; action:string; customerName:string; quotePaise:number;
  createdAt:Timestamp; at:Timestamp; reference:string; stage:string; outcome:string; source:string; feedback:string;
  paymentRef:string; balanceRef:string; refundRef:string; refundIssue:string; cancelReason:string; customerId:string;
  history:{status:OrderStatus;detail:string;at:Timestamp}[];
}
const online=!environment.production && environment.firebase.projectId==='cottoncart-dev';
const phone=online?'+915550101306':'+910000000707';
function localServices(){
  if((!online && environment.firebase.projectId!=='demo-cottoncart') || !['localhost','127.0.0.1','[::1]'].includes(location.hostname))
    throw Error('Local emulator only');
  const previous=getApps().find(a=>a.name==='reviewer');
  const app=previous ?? initializeApp(environment.firebase,'reviewer');
  const auth=previous?getAuth(app):initializeAuth(app,{persistence:inMemoryPersistence});
  const db=getFirestore(app);
  if(online)auth.settings.appVerificationDisabledForTesting=true;
  else if(!previous){
    connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
    connectFirestoreEmulator(db,'127.0.0.1',8080);
  }
  return {auth,db};
}

const tabs={shops:'Shops',paymentSettings:'Payment IDs',users:'Accounts',items:'Products',orders:'Orders',
  leads:'Leads',reviews:'Reviews',cases:'Complaints',audit:'Activity'};
type Tab=keyof typeof tabs;
type Source=Tab|'visits'|'deletionRequests';
@Component({standalone:true,imports:[ThemeToggle,FormsModule,IonContent,PerformancePanel],templateUrl:'./admin.page.html',styleUrls:['./admin.page.scss']})
export class AdminPage implements OnDestroy {
  readonly online=online;
  private api=localServices();
  private zone=inject(NgZone);
  private subs:Unsubscribe[]=[];
  private timer?:ReturnType<typeof setTimeout>;
  challenge?:ConfirmationResult;
  code=''; signed=false; busy=false; error=''; notice='';
  analyticsOpen=false;
  private loaded=new Set<Source>();
  get analyticsReady(){return (['orders','leads','shops','visits','reviews'] as Source[]).every(k=>this.loaded.has(k));}
  tabs=tabs; keys=Object.keys(tabs) as Tab[];
  tab:Tab='shops'; search=''; pending=false;
  rows:Record<Source,Row[]>={shops:[],paymentSettings:[],users:[],items:[],orders:[],reviews:[],cases:[],leads:[],visits:[],audit:[],deletionRequests:[]};
  selected?:Row; action=''; reason=''; checked=false;
  labels=ORDER_STATUS_LABELS;
  label(status:string){return this.labels[status as OrderStatus] || status;}
  date(t?:Timestamp){return t?.toDate().toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}) || '';}
  lookup(key:Source,id:string){return this.rows[key].find(r=>r.id===id);}
  shopName(id:string){return this.lookup('shops',id)?.name || id;}
  short(id:string){return '#'+id.slice(-6).toUpperCase();}
  title(r:Row){
    if(this.tab==='paymentSettings')return this.shopName(r.id);
    if(this.tab==='reviews')return this.shopName(r.shopId)+' · '+this.short(r.id);
    if(this.tab==='cases')return 'Order '+this.short(r.orderId);
    if(this.tab==='orders')return this.short(r.id)+' · '+r.shopName;
    return r.name || r.reference || r.subject || r.id;
  }
  state(r:Row){
    switch(this.tab){
      case 'shops': return r.isActive?'Published':r.reviewState||'pending';
      case 'paymentSettings':return r.reviewed?'Verified':r.reason?'Rejected':'Pending';
      case 'users':return r.disabled?'Paused':r.role;
      case 'reviews':return r.visible?'Public':'Hidden';
      case 'items':return r.blocked?'Blocked':r.isActive?'Active':'Hidden';
      case 'orders':return this.label(r.status);
      case 'leads':return r.stage||'New';
      case 'audit':return r.action;
      default:return r.status;
    }
  }
  get waiting(){return this.rows.shops.filter(r=>!r.isActive && (!r.reviewState||r.reviewState==='pending')).length;}
  get open(){return this.rows.cases.filter(r=>r.status!=='Resolved').length;}
  get visible(){
    const q=this.search.toLowerCase().trim();
    return this.rows[this.tab].filter(r=>{
      const state=this.state(r);
      if(this.pending && (this.tab==='cases'?state==='Resolved':state.toLowerCase()!=='pending'))return false;
      return !q || [this.title(r),state,r.phone,r.city,r.ownerName,r.shopName,r.upi,r.message,r.customerName,
        r.shopId && this.shopName(r.shopId),r.orderId && this.lookup('orders',r.orderId)?.shopName,r.id]
        .join(' ').toLowerCase().includes(q);
    });
  }
  change(tab:Tab,pending=false){this.tab=tab;this.search='';this.pending=pending;this.selected=undefined;this.notice='';this.error='';}
  async request(){
    this.error='';this.busy=true;
    try{
      if(online){
        const verifier=new RecaptchaVerifier(this.api.auth,'admin-test-verify',{size:'invisible'});
        try{this.challenge=await signInWithPhoneNumber(this.api.auth,phone,verifier);}
        finally{verifier.clear();}
      }else{
        const verifier={type:'recaptcha',verify:async()=>'emulator-only',_reset(){}};
        this.challenge=await signInWithPhoneNumber(this.api.auth,phone,verifier);
      }
      this.code='';
    }catch(e){this.error='Check the test connection and try again. '+(e instanceof Error ? e.message : '');}
    finally{this.busy=false;}
  }
  async login(){
    if(!this.challenge || this.busy)return;
    this.busy=true;this.error='';
    try{
      const result=await this.challenge.confirm(this.code);
      if(result.user.phoneNumber!==phone)throw Error();
      const permit=online?null:await getDocFromServer(doc(this.api.db,'adminAccess',phone));
      const remaining=online?3600000:permit!.data()?.['expires']?.toMillis()-Date.now();
      if(!(remaining>0))throw Error();
      this.signed=true;
      this.timer=setTimeout(()=>this.logout(),remaining);
      for(const source of Object.keys(this.rows) as Source[]){
        const ref=source==='items'?collectionGroup(this.api.db,source):collection(this.api.db,source);
        this.subs.push(onSnapshot(ref,s=>this.zone.run(()=>{
          this.loaded.add(source);
          this.rows[source]=s.docs.map(d=>({...d.data(),id:d.id,path:d.ref.path} as Row))
            .sort((a,b)=>(b.at||b.createdAt)?.toMillis()-(a.at||a.createdAt)?.toMillis());
        }),()=>this.zone.run(()=>{this.loaded.delete(source);this.error='Could not load '+source+'. Check your connection or sign in again.';})));
      }
    }catch{await signOut(this.api.auth);this.error='Access denied. Check your test code and try again.';}
    finally{this.busy=false;this.code='';}
  }
  logout(){
    this.analyticsOpen=false;this.loaded.clear();
    this.signed=false;this.challenge=undefined;clearTimeout(this.timer);
    this.subs.splice(0).forEach(stop=>stop());
    for(const k of Object.keys(this.rows) as Source[])this.rows[k]=[];
    this.change('shops');
    return signOut(this.api.auth);
  }
  ngOnDestroy(){void this.logout();}
  ionViewDidLeave(){void this.logout();}
  choose(row:Row,action:string){
    this.selected=row;this.action=action;this.reason='';this.checked=false;this.error='';this.notice='';
  }
  async save(){
    const row=this.selected, action=this.action, reason=this.reason.trim(), tab=this.tab;
    if(!row||!reason||!this.checked||this.busy)return;
    this.busy=true;this.error='';
    const {auth,db}=this.api;
    const subject=this.title(row), ref=doc(db,row.path);
    try{
      await runTransaction(db,async tx=>{
        const current=await tx.get(ref);
        const serial=(value:object)=>JSON.stringify(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)));
        if(!current.exists() || serial({...current.data(),id:row.id,path:row.path})!==serial(row))
          throw Error('stale');
        const decision={reason,reviewedAt:serverTimestamp()};
        if(tab==='shops'){
          const active=action==='Approve';
          const state=active?'approved':action==='Reject'?'rejected':action==='Suspend'?'suspended':'inactive';
          const listing=doc(db,'listings',row.id);
          if(active){
            const profile=await tx.get(doc(db,'users',row.id));
            if(profile.data()?.['role']!=='shop'||!row.name?.trim()||!row.ownerName?.trim()||
               !row.address?.trim()||!row.city?.trim()||!/^\d{6}$/.test(row.pincode)||!/^\d{10}$/.test(row.phone))
              throw Error('incomplete');
            const data=current.data();
            const pub:Record<string,unknown>={isActive:true};
            for(const field of ['name','city','state','pincode','locality','hours','deliveryKm','minPrice','maxPrice','tags','imageUrl','rating','totalOrders','reviewCount'])
              if(data[field]!==undefined)pub[field]=data[field];
            for(const field of ['lat','lng'])pub[field]=Math.round((data[field]||0)*50)/50;
            tx.set(listing,pub);
          }else tx.delete(listing);
          tx.update(ref,{...decision,isActive:active,reviewState:state});
        }else if(tab==='paymentSettings')tx.update(ref,{...decision,reviewed:action==='Verify'});
        else if(tab==='users')tx.update(ref,{...decision,disabled:action==='Pause'});
        else if(tab==='items')tx.update(ref,{...decision,blocked:action==='Block',isActive:false});
        else if(tab==='reviews')tx.update(ref,{visible:action==='Restore'});
        else if(tab==='cases')tx.update(ref,{...decision,status:action==='Resolve'?'Resolved':'Investigating'});
        else throw Error('unsupported');
        tx.set(doc(collection(db,'audit')),{actor:auth.currentUser!.uid,subject,target:row.path,action,reason,at:serverTimestamp()});
      });
      this.notice=subject+' · '+action+' saved';this.selected=undefined;
    }catch(e){
      this.error=e instanceof Error && e.message==='incomplete'?'Incomplete shop or owner details. Reject for correction.':
        'Review failed. Close this form, check the latest record and try again.';
    }finally{this.busy=false;}
  }
}

