import { referralPattern } from './marketing';
import { millis } from './order.model';

interface RecordDate { shopId:string; createdAt:unknown; }
export interface Sale extends RecordDate {
  status:string; leadId?:string; quotePaise?:number; history?:{status:string}[];
  receivedAt?:unknown; advancePaise?:number; balanceReceivedAt?:unknown;
  balancePaise?:number; refundPaise?:number;
}
export interface Prospect extends RecordDate {
  id:string; source:string; outcome?:string; stage?:string;
  actions?:{call?:unknown; whatsapp?:unknown; reveal?:unknown};
}
export interface Traffic extends RecordDate { kind:string; source:string; }
export interface Rating extends RecordDate { overall:number; visible:boolean; }
export interface Sample { orders:Sale[]; leads:Prospect[]; visits:Traffic[]; reviews:Rating[]; }

export function orderTotals(orders:Sale[]) {
  const waiting=['pending','requested','revision','refund_requested','refund_issue','reported','balance_reported'];
  return {total:orders.length, pending:orders.filter(o=>waiting.includes(o.status)).length,
    delivered:orders.filter(o=>o.status==='delivered').length};
}

// Include today and the preceding calendar days in Bengaluru, independent of device timezone.
export function startOfPeriod(days:number,now:number) {
  const offset=330*60000, day=86400000;
  return days ? (Math.floor((now+offset)/day)-days+1)*day-offset : 0;
}

export function percent(n:number,d:number) {
  return d ? Math.round(1000*n/d)/10+'%' : '—';
}

export function performanceReport(data:Sample, days:number, shopId='', now=Date.now()) {
  const start=startOfPeriod(days,now);
  const scoped=(r:RecordDate)=> (!shopId || r.shopId===shopId) &&
    millis(r.createdAt)>=start && millis(r.createdAt)<=now;
  const orders=data.orders.filter(scoped);
  const leads=data.leads.filter(scoped);
  const visits=data.visits.filter(scoped);
  const reviews=data.reviews.filter(r=>r.visible && scoped(r));
  const totals=orderTotals(orders);
  const cancelled=orders.filter(o=>['cancelled','declined','refunded'].includes(o.status)).length;
  const quoted=orders.filter(o=>(o.quotePaise??0)>0);
  const accepted=quoted.filter(o=>o.status==='accepted'||o.history?.some(h=>h.status==='accepted')||
    ['reported','confirmed','in_progress','ready','balance_reported','paid','delivered','refund_requested','refund_issue','refund_sent','refunded'].includes(o.status));
  const sum=(get:(o:Sale)=>number)=>orders.reduce((s,o)=>s+get(o),0);
  // Amounts are integer paise. A payment reference alone is not a confirmation.
  const advances=sum(o=>o.receivedAt ? o.advancePaise??0 : 0);
  const balances=sum(o=>o.balanceReceivedAt ? o.balancePaise??0 : 0);
  const refunds=sum(o=>o.status==='refunded' ? o.refundPaise??0 : 0);
  const sales=sum(o=>o.status==='delivered' && o.balanceReceivedAt ? o.quotePaise??0 : 0);
  const sources=new Map<string,{source:string;views:number;leads:number;buyers:number;offline:number}>();
  function sourceRow(name:string) {
    const source=name || 'direct';
    if(!sources.has(source)) sources.set(source,{source,views:0,leads:0,buyers:0,offline:0});
    return sources.get(source)!;
  }
  for(const v of visits) sourceRow(v.source).views++;
  const delivered=new Set(orders.filter(o=>o.status==='delivered' && o.leadId)
    .map(o=>o.shopId+'/'+o.leadId));
  let buyers=0,offline=0;
  for(const l of leads) {
    const row=sourceRow(l.source);
    row.leads++;
    if(delivered.has(l.shopId+'/'+l.id)){ row.buyers++; buyers++; }
    if(l.outcome==='Purchased offline'){ row.offline++; offline++; }
  }
  const referrals=Array.from(sources.values()).filter(row=>referralPattern.test(row.source));
  const referred=referrals.reduce((n,r)=>n+r.leads,0);
  const converted=referrals.reduce((n,r)=>n+r.buyers,0);
  return {referred,converted,referralRate:percent(converted,referred),...totals,cancelled,active:orders.length-totals.delivered-cancelled,
    deliveryRate:percent(totals.delivered,orders.length),quoted:quoted.length,accepted:accepted.length,
    acceptance:percent(accepted.length,quoted.length),advances,balances,refunds,net:advances+balances-refunds,sales,
    shopViews:visits.filter(v=>v.kind==='shop').length,productViews:visits.filter(v=>v.kind==='product').length,
    leads:leads.length,buyers,conversion:percent(buyers,leads.length),offline,
    calls:leads.filter(l=>l.actions?.call).length,whatsapp:leads.filter(l=>l.actions?.whatsapp).length,
    followUp:leads.filter(l=>!delivered.has(l.shopId+'/'+l.id) && l.outcome!=='Purchased offline' &&
      !['Converted','Closed','Lost'].includes(l.stage??'')).length,
    rating:reviews.length ? (reviews.reduce((s,r)=>s+r.overall,0)/reviews.length).toFixed(1) : '—',
    reviews:reviews.length, sources:Array.from(sources.values()).sort((a,b)=>b.buyers-a.buyers || b.leads-a.leads || b.views-a.views)};
}

