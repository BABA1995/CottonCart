import { Injectable, inject } from '@angular/core';
import { Firestore, collection, collectionData, doc, docData, query, serverTimestamp, setDoc, updateDoc, where } from '@angular/fire/firestore';
import { Observable, map, of, shareReplay } from 'rxjs';
import { Ratings, Review, reputation } from '../models/review';
import { environment } from '../../environments/environment';

@Injectable({providedIn:'root'})
export class ReviewService {
  private db = inject(Firestore);
  readonly local = !environment.production && ['demo-cottoncart','cottoncart-dev'].includes(environment.firebase.projectId);

  // Share a single public listener across the local pilot's listings and inbox.
  readonly published = this.local ?
    (collectionData(query(collection(this.db,'reviews'),where('visible','==',true)),{idField:'id'}) as Observable<Review[]>)
      .pipe(shareReplay({bufferSize:1,refCount:true})) : of<Review[]>([]);

  forShop(id:string) {
    return this.published.pipe(map(rows=>reputation(rows.filter(r=>r.shopId===id))));
  }
  forOrder(id:string) {
    return docData(doc(this.db,'reviews',id)) as Observable<Review|undefined>;
  }
  submit(orderId:string,shopId:string,scores:Ratings,comment:string) {
    return setDoc(doc(this.db,'reviews',orderId),{...scores,shopId,comment:comment.trim(),
      visible:true,createdAt:serverTimestamp()});
  }
  reply(orderId:string,reply:string) {
    return updateDoc(doc(this.db,'reviews',orderId),{reply:reply.trim(),repliedAt:serverTimestamp()});
  }
}

