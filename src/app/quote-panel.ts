import { phases,quoteStage } from './models/quote-progress';
import { ToastController } from '@ionic/angular/standalone';
import { OrderHelp } from './order-help';
import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { serverTimestamp } from '@angular/fire/firestore';
import { OrderModel, OrderStatus, advance, OrderEvent, snapshot, millis, expires, orderLabel, ORDER_STATUS_LABELS } from './models/order.model';
import { OrderService } from './services/order.service';

@Component({
  selector: 'app-quote-panel', standalone: true, imports: [FormsModule,OrderHelp],
  templateUrl: './quote-panel.html', styleUrls: ['./quote-panel.scss']
})
export class QuotePanel {
  @Input({required:true}) order!: OrderModel;
  @Input() seller = false;
  readonly phases=phases;
  get stage(){return quoteStage(this.order.status);}
  private toast=inject(ToastController);
  private async saved(status:OrderStatus){
    const updates:Partial<Record<OrderStatus,string>>={
      reported:'Advance reference sent to the shop', balance_reported:'Balance reference sent to the shop',
      confirmed:'Advance receipt confirmed',paid:'Balance receipt confirmed',
      quoted:'Quote sent to the customer',accepted:this.seller?'Correction requested':'Quote accepted',
      ready:'Balance reference correction requested', refund_sent:'Refund reference sent to the customer'
    };
    const message=updates[status] ?? 'Order updated · '+ORDER_STATUS_LABELS[status];
    const toast=await this.toast.create({message,color:'success',duration:2300,position:'top'});
    await toast.present();
  }
  private service = inject(OrderService);
  private currency = new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
  price = '';
  terms = '';
  days: number | null = null;
  reference = '';
  busy = false;
  error = '';
  checked = false;
  verifiedRef: string | undefined = '';
  private expiryTimer?: ReturnType<typeof setTimeout>;
  ngOnChanges() {
    clearTimeout(this.expiryTimer);
    if (this.order.status === 'quoted') this.scheduleExpiry();
  }
  private scheduleExpiry() {
    const remaining = expires(this.order) - Date.now();
    if (remaining > 0) {
      // Wake Angular at expiry, splitting delays longer than the timer limit.
      this.expiryTimer = setTimeout(()=>this.scheduleExpiry(),Math.min(remaining+1,2147483647));
    }
  }
  ngOnDestroy(){clearTimeout(this.expiryTimer);}
  validity=10080;
  note='';
  cancelling=false;
  editingChange=false;
  refundCheck=false;
  get drafting(){return this.seller && ['requested','pending','revision'].includes(this.order.status);}
  get expired(){return !!millis(this.order.quotedAt) && this.order.status==='quoted' && Date.now()>=expires(this.order);}
  get expiry(){return this.date(expires(this.order));}
  get version(){return (this.order.history ?? []).filter(e=>e.status==='quoted').length + (this.order.status==='quoted'?1:0);}
  get delivery(){return this.date(millis(this.order.receivedAt)+(this.order.deliveryDays ?? 0)*86400000,true);}
  get refund(){return ['refund_requested','refund_sent','refund_issue','refunded'].includes(this.order.status);}
  get canCancel(){return !this.seller && ['accepted','reported','confirmed'].includes(this.order.status);}
  get needsRefund(){return !!this.order.paymentRef;}
  get events(){return [...(this.order.history ?? []),snapshot(this.order)];}
  get refundValid(){return this.validRef && this.reference.trim().toLowerCase()!==this.order.refundRef?.toLowerCase();}
  date(time:number,day=false) {
    return time ? new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',hour:day?undefined:'numeric',minute:day?undefined:'2-digit',timeZone:'Asia/Kolkata'}).format(time) : 'Saving…';
  }
  eventLabel(e:OrderEvent) {
    const title=ORDER_STATUS_LABELS[e.status];
    return e.status==='quoted' ? title+' · '+this.money(e.price)+' · '+e.days+' days · valid until '+this.date(millis(e.at)+e.minutes*60000) : title;
  }
  eventDate(e:OrderEvent){return this.date(millis(e.at));}
  download(quote:boolean) {
    const o=this.order;
    const id=o.id!.slice(-6).toUpperCase();
    const lines=[
      'BabaBedding   |   '+(quote?'Quotation v'+this.version:'Order summary')+'   #'+id,
      'LOCAL TEST   •   Simulated payments only   •   Times in IST','',
      o.shopName+'   /   '+o.customerName,quote?'Quotation for the full quantity':orderLabel(o),
      o.mattressType+' mattress · '+(o.size==='Custom'?[o.customLength,o.customWidth,o.customThickness].join(' × ')+' inches':o.size),
      [o.fabricType,o.cottonType+' cotton',o.cottonWeightKg+' kg','Qty '+o.quantity].join(' · '),
      [o.deliveryCity,o.deliveryPincode].join(' '),o.notes||'',''
    ];
    if(o.quotePaise){
      const down=advance(o.quotePaise);
      lines.push('Quoted total including delivery   '+this.money(o.quotePaise),
        '30% advance   '+this.money(down),'70% balance   '+this.money(o.quotePaise-down),
        'Issued '+this.date(millis(o.quotedAt))+' · Valid until '+this.expiry,
        'Delivery within '+o.deliveryDays+' days of advance confirmation',o.terms||'');
      if(o.receivedAt && !this.refund)lines.push('Expected delivery by '+this.delivery);
    }
    if(!quote){
      if(o.balanceReceivedAt)lines.push('Paid in full · Due '+this.money(0));
      if(this.refund)lines.push('Refund amount   '+this.money(o.advancePaise!));
      lines.push('','Activity history',...this.events.map(e=>[this.eventDate(e),this.eventLabel(e),e.detail].filter(Boolean).join('   ·   ')));
    }
    const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;
    a.download='BabaBedding-'+id+(quote?'-quote-v'+this.version:'-order')+'.txt';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  get balance() { return this.total - this.deposit; }
  money(paise:number) { return this.currency.format(paise/100); }
  get total() {
    if (!this.drafting && this.order.quotePaise) return this.order.quotePaise;
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(this.price.trim())) return 0;
    const amount = Math.round(Number(this.price)*100);
    return amount >= 100 && amount <= 1000000000 ? amount : 0;
  }
  get deposit() { return advance(this.total); }
  get canQuote() { return this.total && this.days && Number.isInteger(this.days) && this.days>=1 && this.days<=365; }
  get validRef() { return /^[A-Za-z0-9-]{4,32}$/.test(this.reference.trim()) && ![this.order.paymentRef, this.order.balanceRef].some(ref => ref?.toLowerCase() === this.reference.trim().toLowerCase()); }

  async step(status:OrderStatus) {
    if (this.busy) return;
    const fields: Record<string,unknown> = {};
    const now = serverTimestamp();
    if (status==='quoted') {
      if (!this.canQuote) return;
      Object.assign(fields,{validMinutes:this.validity,quotePaise:this.total,deliveryDays:this.days,terms:this.terms.trim(),quotedAt:now});
    } else if (status==='accepted' && !this.seller) {
      if(this.expired) return;
      fields['acceptedAt']=now;
    } else if(status==='revision'||status==='refund_requested'||status==='refund_issue'){
      if(!this.note.trim())return;
      fields[status==='revision'?'changeNote':status==='refund_requested'?'cancelReason':'refundIssue']=this.note.trim();
    } else if(status==='refund_sent'){
      if(!this.refundValid || !this.refundCheck)return;
      Object.assign(fields,{refundRef:this.reference.trim(),refundPaise:this.order.advancePaise});
    } else if(status==='refunded' && !this.refundCheck)return;
    else if (status==='reported') {
      if (!this.validRef) return;
      Object.assign(fields,{paymentRef:this.reference.trim(),reportedAt:now,advancePaise:this.deposit});
    } else if (status==='balance_reported') {
      if (!this.validRef || this.order.status !== 'ready') return;
      Object.assign(fields,{balanceRef:this.reference.trim(),balanceReportedAt:now,balancePaise:this.balance});
    } else if (status==='paid') {
      if (!this.verifiedRef || this.verifiedRef !== this.order.balanceRef) return;
      fields['balanceReceivedAt']=now;
    } else if (status==='confirmed') {
      if (!this.checked) return;
      fields['receivedAt']=now;
    }
    this.busy = true;
    this.error = '';
    try {
      await this.service.quoteStep(this.order,status,fields);
      void this.saved(status);
      this.note='';this.refundCheck=false;this.cancelling=false;this.editingChange=false;
      this.checked=false;
      this.verifiedRef='';
      this.reference='';
    } catch {
      this.error=this.expired?'This quote expired. Request a revision.':'Could not save. Check your connection and refresh this order before trying again.';
    } finally { this.busy=false; }
  }
}

