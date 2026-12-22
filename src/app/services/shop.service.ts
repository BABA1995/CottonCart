import { ReviewService } from './review.service';
import { Review, reputation } from '../models/review';
import { combineLatest } from 'rxjs';
import { environment } from '../../environments/environment';
import { Auth } from '@angular/fire/auth';
import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  docData,
  getDoc, deleteField,
  setDoc, writeBatch,
  query,
  where,
  serverTimestamp
} from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { ShopModel } from '../models/shop.model';

@Injectable({ providedIn: 'root' })
export class ShopService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);

  private ratings = inject(ReviewService);

  ratedShop(id:string) {
    const shop = this.getShopById(id);
    if (!this.ratings.local) return shop;
    return combineLatest([shop,this.ratings.forShop(id)]).pipe(map(([s,{rating,reviewCount}])=>
      s && {...s,rating,reviewCount}));
  }

  /** All active shops (no location filter) */
  getActiveShops(): Observable<ShopModel[]> {
    const ref = collection(this.firestore, 'listings');
    const q   = query(ref, where('isActive', '==', true));
    const shops = collectionData(q, { idField: 'id' }) as Observable<ShopModel[]>;
    if (!this.ratings.local) return shops;
    return combineLatest([shops,this.ratings.published]).pipe(map(([list,rows])=>{
      const groups = new Map<string,Review[]>();
      for(const row of rows){
        if(!groups.has(row.shopId)) groups.set(row.shopId,[]);
        groups.get(row.shopId)!.push(row);
      }
      return list.map(shop=>{
        const {rating,reviewCount}=reputation(groups.get(shop.id!) ?? []);
        return {...shop,rating,reviewCount};
      });
    }));
  }

  /**
   * Shops within `radiusKm` of a coordinate.
   * Firestore doesn't support geo queries natively, so we fetch all active
   * shops and filter/sort by Haversine distance on the client.
   */
  getNearbyShops(lat: number, lng: number, radiusKm = 50): Observable<ShopModel[]> {
    return this.getActiveShops().pipe(
      map(shops =>
        shops
          .map(shop => ({
            ...shop,
            distance: this.haversineDistance(lat, lng, shop.lat, shop.lng)
          }))
          .filter(shop => shop.distance <= radiusKm)
          .sort((a, b) => a.distance - b.distance)
      )
    );
  }

  /** Single shop by Firestore document ID */
  getShopById(id: string): Observable<ShopModel> {
    const ref = doc(this.firestore, this.auth.currentUser ? 'shops' : 'listings', id);
    return docData(ref, { idField: 'id' }) as Observable<ShopModel>;
  }

  /** Shop owner: get their own shop (doc ID === owner uid) */
  getMyShop(uid: string): Observable<ShopModel | null> {
    const ref = doc(this.firestore, 'shops', uid);
    return docData(ref, { idField: 'id' }) as Observable<ShopModel | null>;
  }

  /** Single shop by ID — one-time fetch (Promise, not Observable) */
  async getShopByIdOnce(id: string): Promise<ShopModel | null> {
    const snap = await getDoc(doc(this.firestore, this.auth.currentUser ? 'shops' : 'listings', id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() } as ShopModel;
  }

  async setupShop(uid: string, data: Partial<ShopModel>): Promise<void> {
    const ref = doc(this.firestore, 'shops', uid);
    await setDoc(ref, {
      ...data,
      uid,
      isActive:     false,
      totalOrders:  0,
      reviewCount:  0,
      rating:       0,
      createdAt:    serverTimestamp()
    }, { merge: true });
  }

  async paymentInfo(uid: string) {
    const snap = await getDoc(doc(this.firestore,'paymentSettings',uid));
    return snap.data() as {upi:string; reviewed:boolean;reason?:string} | undefined;
  }

  async savePayment(uid: string, upi: string) {
    await setDoc(doc(this.firestore,'paymentSettings',uid), {upi, reviewed:false});
  }

  async revise(uid: string, changes: Partial<ShopModel>) {
    const batch = writeBatch(this.firestore);
    batch.update(doc(this.firestore, 'shops', uid), { ...changes, reviewState:"pending", reason:deleteField(),reviewedAt:deleteField(),isActive: false });
    batch.delete(doc(this.firestore, 'listings', uid));
    await batch.commit();
  }

  /**
   * Haversine formula — returns straight-line distance in km.
   */
  haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R    = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a    =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}
