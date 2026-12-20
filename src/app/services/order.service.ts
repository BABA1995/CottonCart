import { LeadService } from './lead.service';
import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  updateDoc,
  query,
  where,
  runTransaction, serverTimestamp
} from '@angular/fire/firestore';
import { Observable, map } from 'rxjs';
import { OrderModel, OrderStatus, snapshot, customized, millis } from '../models/order.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private firestore = inject(Firestore);

  private leads = inject(LeadService);
  async placeOrder(order: Record<string, any>): Promise<string> {
    return this.leads.record(order['shopId'],order['shopName'],'order',undefined,order);
  }

  async quoteStep(order: OrderModel, status: OrderStatus, fields: Record<string,unknown> = {}) {
    const ref = doc(this.firestore,'orders',order.id!);
    await runTransaction(this.firestore, async tx => {
      const current = (await tx.get(ref)).data();
      if (!current || millis(current['updatedAt']) !== millis(order.updatedAt) || current['status'] !== order.status ||
          current['quotePaise'] !== order.quotePaise || current['paymentRef'] !== order.paymentRef ||
          current['balanceRef'] !== order.balanceRef)
        throw Error('Order changed');
      const history = [...(current['history'] ?? []),snapshot(current as OrderModel)];
      tx.update(ref,{...fields,status,history,updatedAt:serverTimestamp()});
    });
  }

  /** All orders for a customer (real-time) */
  getCustomerOrders(customerId: string): Observable<OrderModel[]> {
    const ref = collection(this.firestore, 'orders');
    const q   = query(
      ref,
      where('customerId', '==', customerId)
    );
    return collectionData(q, { idField: 'id' }).pipe(map(rows =>
      rows.map(row=>({...row,createdAt:row['createdAt']?.toDate() ?? new Date()})).sort((a,b)=>(b.createdAt.getTime() ?? 0)-(a.createdAt.getTime() ?? 0)))) as Observable<OrderModel[]>;
  }

  /** All orders for a shop (real-time) */
  getShopOrders(shopId: string): Observable<OrderModel[]> {
    const ref = collection(this.firestore, 'orders');
    const q   = query(
      ref,
      where('shopId', '==', shopId)
    );
    return collectionData(q, { idField: 'id' }).pipe(map(rows =>
      rows.map(row=>({...row,createdAt:row['createdAt']?.toDate() ?? new Date()})).sort((a,b)=>(b.createdAt.getTime() ?? 0)-(a.createdAt.getTime() ?? 0)))) as Observable<OrderModel[]>;
  }

  /** Update order status (used by shop owner) */
  async updateOrderStatus(order: OrderModel, status: OrderStatus): Promise<void> {
    if (customized(order)) return this.quoteStep(order,status);
    const ref = doc(this.firestore, 'orders', order.id!);
    await updateDoc(ref, { status, updatedAt: serverTimestamp() });
  }
}
