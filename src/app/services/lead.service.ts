import { firstSource, referralPattern } from '../models/marketing';
import { environment } from '../../environments/environment';
import { Injectable, inject } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import {
  Firestore, Timestamp, collection, collectionData, doc, query, runTransaction,
  serverTimestamp, setDoc, updateDoc, where
} from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { ShopModel } from '../models/shop.model';
import { ShopItem } from '../models/shop-item.model';

export const channels = {
  reveal: 'Phone reveals', call: 'Call clicks', whatsapp: 'WhatsApp clicks',
  directions: 'Directions', custom: 'Custom form opens', order: 'Order submissions'
};
export type Channel = keyof typeof channels;
export const stages = ['New','Contacted','Quotation shared','Negotiating','Converted','Lost','No response','Closed'];
export const outcomes = ['Still discussing','Purchased offline','Did not buy','No response','Report a problem'];
export interface Lead {
  id: string; shopId: string; customerId: string; shopName: string; reference: string;
  createdAt: Timestamp; lastAt: Timestamp; source: string; product: string;
  actions: Partial<Record<Channel,Timestamp>>; stage?: string; outcome?: string;
  amount?: number; feedback?: string; followUp?: string; contact?: string;
}
export interface Visit { kind: 'shop'|'product'; createdAt: Timestamp; source: string; }
@Injectable({providedIn:'root'})
export class LeadService {
  private db = inject(Firestore);
  private auth = inject(Auth);

  private source(shopId: string) {
    const key = 'origin:' + shopId;
    const src = new URLSearchParams(location.search).get('utm_source');
    const source=firstSource(sessionStorage.getItem(key),src);
    if(source) sessionStorage.setItem(key,source);
    return source || 'direct';
  }

  async visit(shopId: string, itemId = '') {
    if (environment.firebase.projectId === 'cottoncart-dev' && !this.auth.currentUser) return;
    const key = 'view:' + shopId + '/' + itemId;
    const source = this.source(shopId);
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key,'1');
    try {
      await setDoc(doc(collection(this.db,'visits')),{
        shopId, itemId, source, kind:itemId ? 'product' : 'shop', createdAt:serverTimestamp()
      });
    } catch { sessionStorage.removeItem(key); }
  }

  list<T>(path: 'leads'|'visits', owner: boolean, uid: string) {
    const q = query(collection(this.db,path),where(owner ? 'shopId':'customerId','==',uid));
    return collectionData(q,{idField:'id'}) as Observable<T[]>;
  }

  async record(shopId: string, shopName: string, channel: Channel, item?: ShopItem, order?: Record<string,unknown>) {
    const customerId = this.auth.currentUser?.uid;
    if (!customerId) throw Error('Sign in first');
    const ref = doc(this.db,'leads',customerId + '_' + shopId);
    const source = this.source(shopId);
    const newOrder = order ? doc(collection(this.db,'orders')) : null;
    const save = (source:string)=>runTransaction(this.db,async tx => {
      const previous = (await tx.get(ref)).data() as Lead | undefined;
      const reference = previous?.reference || 'CC-' + crypto.randomUUID().slice(0,13).toUpperCase();
      const now = serverTimestamp();
      const changes = {lastAt:now, actions:{[channel]:now}, ...(item ? {product:item.name.slice(0,120)} : {})};
      if (previous) tx.set(ref,changes,{merge:true});
      else tx.set(ref,{customerId,shopId,shopName,reference,source,createdAt:now,product:'',...changes});
      if (newOrder) tx.set(newOrder,{...order,leadId:ref.id,createdAt:now,updatedAt:now});
      return reference;
    });
    try { return await save(source); }
    catch (e) {
      // A self-referral or invalid link must never prevent an otherwise valid order.
      if(!referralPattern.test(source) || (e as {code?:string}).code!=='permission-denied') throw e;
      const ref=await save('direct');
      sessionStorage.removeItem('origin:'+shopId);
      return ref;
    }
  }

  async contact(shop: ShopModel, channel: 'call'|'whatsapp'|'directions', item?: ShopItem) {
    const phone = shop.phone.replace(/\D/g,'').slice(-10);
    const ref = await this.record(shop.id!,shop.name,channel,item);
    if (channel === 'call') location.href = 'tel:+91' + phone;
    if (channel === 'directions') {
      const target = shop.lat && shop.lng ? shop.lat + ',' + shop.lng : [shop.address,shop.city,shop.pincode].join(', ');
      location.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(target);
    }
    if (channel === 'whatsapp') {
      const message = 'Hello ' + shop.name + ', I found you on BabaBedding. I am interested in ' +
        (item ? item.name : 'your products') + '. Enquiry ' + ref;
      location.href = 'https://wa.me/91' + phone + '?text=' + encodeURIComponent(message);
    }
  }

  update(lead: Lead, changes: Partial<Lead>) {
    return updateDoc(doc(this.db,'leads',lead.id),{...changes});
  }

  share(lead: Lead, enabled: boolean) {
    return this.update(lead,{contact:enabled ? this.auth.currentUser!.phoneNumber! : ''});
  }
}
