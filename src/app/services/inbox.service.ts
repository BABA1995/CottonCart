import { ReviewService } from './review.service';
import { Injectable, inject } from '@angular/core';
import { Firestore, addDoc, collection, collectionData, doc, docData, getDoc, query, serverTimestamp, setDoc, where } from '@angular/fire/firestore';
import { catchError, combineLatest, map, of, shareReplay, startWith, switchMap } from 'rxjs';
import { AuthService } from './auth.service';
import { LeadService } from './lead.service';
import { OrderService } from './order.service';
import { millis, OrderModel } from '../models/order.model';
import { Message, Thread, thread, whatsappDraft } from '../models/inbox';

@Injectable({providedIn:'root'})
export class InboxService {
  private reviews = inject(ReviewService);
  private db = inject(Firestore);
  private auth = inject(AuthService);
  private orders = inject(OrderService);
  private leads = inject(LeadService);
  readonly local = this.auth.local || this.auth.online;

  readonly feed = this.auth.currentUser$.pipe(
    switchMap(user => {
      if (!user || !this.local) return of(null);
      const uid = user.uid;
      return docData(doc(this.db,'users',uid)).pipe(
        switchMap(profile => {
          const role = profile?.['role'];
          if (profile?.['disabled'] || !['shop','customer'].includes(role)) return of(null);
          return combineLatest([
            role === 'shop' ? this.orders.getShopOrders(uid) : this.orders.getCustomerOrders(uid),
            collectionData(query(collection(this.db,'orderMessages'),where(role+'Id','==',uid))),
            collectionData(collection(this.db,'users',uid,'inboxReads'),{idField:'orderId'}),
            this.reviews.published
          ]).pipe(map(([orders,messages,reads,reviews])=>{
            const byOrder = new Map(reviews.map(r=>[r.id,r]));
            const seen = new Map(reads.map(r=>[r['orderId'],r['seenAt']]));
            const grouped = new Map<string,Message[]>();
            for (const m of messages as Message[]) {
              if (!grouped.has(m.orderId)) grouped.set(m.orderId,[]);
              grouped.get(m.orderId)!.push(m);
            }
            const threads = orders.map(o=>thread(o,uid,grouped.get(o.id!) ?? [],seen.get(o.id!),byOrder.get(o.id!)))
              .sort((a,b)=>millis(b.latest.at)-millis(a.latest.at));
            return {uid,role,threads,count:threads.reduce((n,t)=>n+t.unread,0)};
          }));
        }),
        startWith(null), catchError(()=>of(null))
      );
    }), shareReplay({bufferSize:1,refCount:true})
  );

  mark(uid:string,t:Thread) {
    return setDoc(doc(this.db,'users',uid,'inboxReads',t.order.id!),{seenAt:t.through});
  }

  send(senderId:string, o:OrderModel, text:string) {
    return addDoc(collection(this.db,'orderMessages'),{senderId,orderId:o.id,
      customerId:o.customerId,shopId:o.shopId,text:text.trim(),createdAt:serverTimestamp()});
  }

  async whatsapp(o:OrderModel) {
    const shop = await getDoc(doc(this.db,'shops',o.shopId));
    const phone = shop.data()?.['phone'];
    if (!phone) throw Error('Shop unavailable');
    const ref = await this.leads.record(o.shopId,o.shopName,'whatsapp');
    location.href = whatsappDraft(phone,o.id!,ref);
  }
}
