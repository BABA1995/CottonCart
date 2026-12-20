export type OrderStatus =
  | 'revision' | 'refund_requested' | 'refund_sent' | 'refund_issue' | 'refunded'
  | 'balance_reported' | 'paid'
  | 'requested' | 'quoted' | 'accepted' | 'reported' | 'declined'
  | 'pending'
  | 'confirmed'
  | 'in_progress'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export interface OrderModel {
  id?: string;
  leadId?: string;
  // Customer
  customerId: string;
  customerName: string;
  customerPhone: string;
  // Shop
  shopId: string;
  shopName: string;
  // Mattress specs
  mattressType: string;    // spring | foam | coir | custom
  size: string;            // Single | Double | Queen | King | Custom
  customLength?: number;   // inches — only when size === 'Custom'
  customWidth?: number;
  customThickness?: number;
  fabricType: string;      // Cotton | Velvet | Terry Cotton | Knitted Fabric
  cottonType: string;      // pure | mixed
  cottonWeightKg: number;  // e.g. 15 (Single), 30 (Double), 35 (Queen), 40 (King)
  quantity: number;
  // Delivery
  deliveryName: string;
  deliveryPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryPincode: string;
  // Meta
  notes?: string;
  status: OrderStatus;
  history?: OrderEvent[];
  changeNote?: string;
  validMinutes?: number;
  cancelReason?: string;
  refundRef?: string;
  refundIssue?: string;
  refundPaise?: number;
  quotePaise?: number;
  deliveryDays?: number;
  terms?: string;
  quotedAt?: unknown;
  acceptedAt?: unknown;
  paymentRef?: string;
  reportedAt?: unknown;
  receivedAt?: unknown;
  balancePaise?: number;
  balanceRef?: string;
  balanceReportedAt?: unknown;
  balanceReceivedAt?: unknown;
  advancePaise?: number;
  createdAt: Date;
  updatedAt?: Date;
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  revision:'Revision requested', refund_requested:'Refund requested', refund_sent:'Verify refund',
  refund_issue:'Refund issue', refunded:'Cancelled · Refunded',
  balance_reported:'Verify balance', paid:'Paid in full',
  requested:'Quote requested', quoted:'Quote ready', accepted:'Advance due', reported:'Verify advance', declined:'Quote declined',
  pending:     'Pending Confirmation',
  confirmed:   'Order Confirmed',
  in_progress: 'Being Prepared',
  ready:       'Ready for Delivery',
  delivered:   'Delivered',
  cancelled:   'Cancelled'
};

export const ORDER_STATUS_COLORS: Record<OrderStatus, string> = {
  revision:'warning', refund_requested:'warning', refund_sent:'primary', refund_issue:'danger', refunded:'success',
  balance_reported:'warning', paid:'success',
  requested:'warning', quoted:'primary', accepted:'warning', reported:'tertiary', declined:'danger',
  pending:     'warning',
  confirmed:   'primary',
  in_progress: 'tertiary',
  ready:       'success',
  delivered:   'success',
  cancelled:   'danger'
};

export function customized(o: Pick<OrderModel,'mattressType'|'size'>) {
  return o.mattressType === 'custom' || o.size === 'Custom';
}

// All amounts use integer paise. Round half a paisa up once.
export function advance(total: number) { return Math.floor((3 * total + 5) / 10); }

export interface OrderEvent {
  at: unknown;
  status: OrderStatus;
  price: number;
  days: number;
  minutes: number;
  detail: string;
}

export function snapshot(o: OrderModel): OrderEvent {
  const detail = {
    quoted:o.terms, revision:o.changeNote, reported:o.paymentRef,
    balance_reported:o.balanceRef, refund_requested:o.cancelReason,
    refund_sent:o.refundRef, refund_issue:o.refundIssue
  } as Partial<Record<OrderStatus,string>>;
  return {at:o.updatedAt ?? o.createdAt, status:o.status,price:o.quotePaise ?? 0,
    days:o.deliveryDays ?? 0,minutes:o.validMinutes ?? 10080,detail:detail[o.status] ?? ''};
}

export function millis(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  return (value as {toMillis?:()=>number})?.toMillis?.() ?? 0;
}

export function expires(o: OrderModel) {
  return millis(o.quotedAt) + (o.validMinutes ?? 10080) * 60000;
}

export function orderLabel(o:OrderModel) {
  return o.status === 'quoted' && millis(o.quotedAt) && Date.now() >= expires(o)
    ? 'Quote expired' : ORDER_STATUS_LABELS[o.status];
}
