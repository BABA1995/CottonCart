import { Injectable, inject } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Firestore, collection, doc, getDoc, getDocs, query, where, writeBatch } from '@angular/fire/firestore';
import { referralSource } from '../models/marketing';
import { AuthService } from './auth.service';

@Injectable({providedIn:'root'})
export class ReferralService {
  private auth=inject(Auth);
  private db=inject(Firestore);
  private authMode=inject(AuthService);
  readonly local=this.authMode.local || this.authMode.online;

  async issue(shopId:string) {
    const ownerId=this.auth.currentUser?.uid;
    if(!ownerId || !this.local) throw Error('Sign in first');
    const mine=await getDocs(query(collection(this.db,'referrers'),where('ownerId','==',ownerId)));
    const existing=mine.docs.find(d=>d.get('shopId')===shopId);
    if(existing) return existing.id;
    const source='ref_CC'+crypto.randomUUID().replace(/-/g,'').slice(0,10).toUpperCase();
    const batch=writeBatch(this.db);
    batch.set(doc(this.db,'invites',source),{shopId});
    batch.set(doc(this.db,'referrers',source),{shopId,ownerId});
    await batch.commit();
    return source;
  }

  async resolve(code:string){
    const source=referralSource(code);
    if(!source || !this.local) throw Error('Invalid code');
    const invite=await getDoc(doc(this.db,'invites',source));
    const shopId=invite.data()?.['shopId'];
    if(!shopId) throw Error('Unavailable');
    return {shopId,source};
  }
}

