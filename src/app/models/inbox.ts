import type { Review } from './review';
import { customized, millis, OrderModel, OrderStatus, snapshot } from './order.model';

export interface Message {
  orderId: string;
  senderId: string;
  text: string;
  createdAt: unknown;
}

const updates: Record<OrderStatus, [string, 'customer'|'shop'|'both']> = {
  requested:['New quotation request','shop'], pending:['New order','shop'],
  quoted:['Quotation received','customer'], revision:['Revision requested','shop'],
  accepted:['Quotation accepted','shop'], declined:['Quotation declined','shop'],
  reported:['Check the 30% advance','shop'], confirmed:['Order confirmed','customer'],
  in_progress:['Manufacturing started','customer'], ready:['Ready for delivery','customer'],
  balance_reported:['Check the 70% balance','shop'], paid:['Balance confirmed · Paid in full','customer'],
  delivered:['Order delivered','customer'], cancelled:['Order cancelled','both'],
  refund_requested:['Refund requested','shop'], refund_sent:['Check your refund','customer'],
  refund_issue:['Refund issue reported','shop'], refunded:['Refund acknowledged','shop']
};

export function thread(order: OrderModel, uid: string, messages: Message[], seenAt?: unknown, review?: Review) {
  const seller = uid === order.shopId;
  const role = seller ? 'shop' : 'customer';
  const history = [...(order.history ?? []), snapshot(order)];
  // Standard orders retain only the latest status and original creation time.
  if (!customized(order) && order.status !== 'pending') {
    history.unshift({...snapshot(order),status:'pending',at:order.createdAt});
  }
  const events = history.map(({status,at}, i) => {
    const previous = history[i-1]?.status;
    let [text, recipient] = updates[status];
    if (status === 'cancelled') {
      if (!customized(order)) recipient = 'customer';
      else if (previous && !['requested','pending'].includes(previous)) recipient = 'shop';
    }
    if (status === 'accepted' && previous === 'reported') {
      text = 'Check your advance reference';
      recipient = 'customer';
    }
    if (customized(order) && status === 'confirmed') text = '30% advance confirmed';
    if (customized(order) && status === 'ready') text = previous === 'balance_reported'
      ? 'Check your balance reference' : 'Mattress ready · 70% balance due';
    return {text, at, incoming: recipient === role || recipient === 'both', message:false};
  });
  for (const m of messages) {
    events.push({text:m.text, at:m.createdAt, incoming:m.senderId !== uid, message:true});
  }
  if (review?.visible && review.id === order.id && review.shopId === order.shopId) {
    events.push({text:'Verified review · '+review.overall+' ★ · '+review.comment,at:review.createdAt,incoming:seller,message:false});
    if(review.reply) events.push({text:'Shop reply · '+review.reply,at:review.repliedAt,incoming:!seller,message:false});
  }
  events.sort((a,b)=>millis(b.at)-millis(a.at));
  const unread = events.filter(e=>e.incoming && millis(e.at)>millis(seenAt));
  return {order, seller, name:seller ? order.customerName : order.shopName,
    events, latest:events[0], unread:unread.length, through:unread[0]?.at};
}
export type Thread = ReturnType<typeof thread>;

export function whatsappDraft(phone:string, orderId:string, reference:string) {
  const number = phone.replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');
  if (!/^[6-9]\d{9}$/.test(number)) throw Error('Invalid shop phone');
  return 'https://wa.me/91' + number + '?text=' +
    encodeURIComponent('Hello, I have a question about BabaBedding order #' + orderId.slice(-6).toUpperCase() + ' · ' + reference);
}
