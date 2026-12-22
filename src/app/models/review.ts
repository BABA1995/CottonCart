import { millis } from './order.model';

export const criteria = [
  {key:'overall',label:'Overall'},
  {key:'quality',label:'Mattress quality'},
  {key:'delivery',label:'Delivery'},
  {key:'service',label:'Customer service'}
] as const;
export type Ratings = Record<typeof criteria[number]['key'],number>;
export type Review = Ratings & {
  id:string; shopId:string; visible:boolean; comment:string; createdAt:unknown;
  reply?:string; repliedAt?:unknown;
};

export function reputation(rows:Review[]) {
  const reviews = rows.filter(r=>r.visible).sort((a,b)=>millis(b.createdAt)-millis(a.createdAt));
  const reviewCount = reviews.length;
  const average = (key:keyof Ratings) => reviewCount ?
    reviews.reduce((total,r)=>total+r[key],0)/reviewCount : 0;
  return {reviews,reviewCount,rating:average('overall'),quality:average('quality'),
    delivery:average('delivery'),service:average('service')};
}

