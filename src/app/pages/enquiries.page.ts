import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, NavController, ToastController } from '@ionic/angular/standalone';
import { ActivatedRoute } from '@angular/router';
import { combineLatest, of, Subscription } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { Lead, Visit, LeadService, stages, channels, outcomes, Channel } from '../services/lead.service';
import { OrderService } from '../services/order.service';

@Component({
  standalone:true, imports:[CommonModule,FormsModule,IonContent],
  templateUrl:'./enquiries.page.html', styleUrls:['./enquiries.page.scss']
})
export class EnquiriesPage implements OnInit, OnDestroy {
  private service = inject(LeadService);
  private auth = inject(AuthService);
  private orders = inject(OrderService);
  private toast = inject(ToastController);
  nav = inject(NavController);
  owner = inject(ActivatedRoute).snapshot.data['owner'] === true;
  stages = stages;
  outcomes = outcomes;
  channels = channels;
  keys = Object.keys(channels) as Channel[];
  leads: Lead[] = [];
  views: Visit[] = [];
  completed = new Map<string,number>();
  period = 'All time';
  filter = '';
  term = '';
  loading = true;
  failure = false;
  selected = '';
  draft = {stage:'New', followUp:'', outcome:'Still discussing', amount:0, feedback:''};
  private sub?: Subscription;
  private clock = setInterval(()=>this.now = Date.now(),60000);
  now = Date.now();
  day(time: number) {
    return new Date(time + 19800000).toISOString().slice(0,10);
  }
  async ngOnInit() {
    const profile = await this.auth.restore();
    if (!profile) return;
    const uid = profile.uid;
    this.sub = combineLatest([
      this.service.list<Lead>('leads',this.owner,uid),
      this.owner ? this.service.list<Visit>('visits',true,uid) : of([] as Visit[]),
      this.owner ? this.orders.getShopOrders(uid) : this.orders.getCustomerOrders(uid)
    ]).subscribe({
      next: ([leads,visits,orders]) => {
        this.completed.clear();
        for (const o of orders) if (o.leadId && o.status === 'delivered') {
          this.completed.set(o.leadId,(this.completed.get(o.leadId)||0)+1);
        }
        this.leads = leads.sort((a,b)=>this.time(b)-this.time(a));
        this.views = visits;
        this.loading = false;
      },
      error:()=>{this.failure=true;this.loading=false;}
    });
  }
  ngOnDestroy() { this.sub?.unsubscribe(); clearInterval(this.clock); }
  time(l: Lead) { return l.lastAt?.toMillis() || this.now; }
  inPeriod(time: number) {
    return this.period === 'All time' || this.day(time).startsWith(this.day(this.now).slice(0,this.period==='Today'?10:7));
  }
  get active() { return this.leads.filter(l=>this.inPeriod(this.time(l))); }
  get rows() {
    return this.active.filter(l=>(!this.filter || (this.filter==='Due' ? this.due(l) : this.status(l)===this.filter))
      && [l.reference,l.product,l.shopName,l.source].join(' ').toLowerCase().includes(this.term.toLowerCase().trim()));
  }
  status(l: Lead) { return this.completed.has(l.id) ? 'Delivered' : (l.stage || 'New'); }
  due(l: Lead) {
    if (this.owner) return !!l.followUp && l.followUp <= this.day(this.now) && !['Converted','Lost','Closed','Delivered'].includes(this.status(l));
    return !this.completed.has(l.id) && (!l.outcome || l.outcome==='Still discussing') && this.now-this.time(l)>=48*3600000;
  }
  count(kind: string) { return this.views.filter(v=>v.kind===kind && this.inPeriod(v.createdAt?.toMillis()||this.now)).length; }
  channelCount(k: Channel) { return this.active.filter(l=>l.actions[k] && this.inPeriod(l.actions[k]!.toMillis())).length; }
  get delivered() { return this.active.filter(l=>this.completed.has(l.id)).length; }
  get offline() { return this.active.filter(l=>l.outcome==='Purchased offline'); }
  get sellerCount() { return this.active.filter(l=>l.stage==='Converted').length; }
  get lost() { return this.active.filter(l=>this.status(l)==='Lost').length; }
  get followUps() { return this.active.filter(l=>this.due(l)).length; }
  get offlineTotal() { return this.offline.reduce((sum,l)=>sum+(l.amount||0),0); }
  get deliveredOrders() { return this.active.reduce((sum,l)=>sum+(this.completed.get(l.id)||0),0); }
  edit(l: Lead) {
    this.selected = this.selected===l.id ? '' : l.id;
    this.draft = {stage:l.stage||'New',followUp:l.followUp||'',outcome:l.outcome||'Still discussing',
      amount:l.amount||0,feedback:l.feedback||''};
  }
  async notify(message:string) { (await this.toast.create({message,duration:2400})).present(); }
  async save(l:Lead) {
    const {stage,followUp,outcome,amount,feedback} = this.draft;
    try {
      await this.service.update(l,this.owner ? {stage,followUp:followUp||''} :
        {outcome,amount:outcome==='Purchased offline' ? Number(amount) : 0,feedback:feedback.trim()});
      this.selected='';
      this.notify('Enquiry updated');
    } catch { this.notify('Could not save. Check the details and try again.'); }
  }
  async share(l:Lead) {
    try { await this.service.share(l,!l.contact); }
    catch { this.notify('Could not update sharing.'); }
  }
}
