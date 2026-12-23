import type {OrderStatus} from './order.model';

export const phases=['Quote','Advance','Making','Balance','Delivery'] as const;
const stages:Record<OrderStatus,number>={
  pending:0,requested:0,revision:0,quoted:0,accepted:1,reported:1,
  confirmed:2,in_progress:2,ready:3,balance_reported:3,paid:4,delivered:5,
  cancelled:-1,declined:-1,refund_requested:-1,refund_issue:-1,refund_sent:-1,refunded:-1
};
export function quoteStage(status:OrderStatus){return stages[status]??-1;}

