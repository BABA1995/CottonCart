import { Component, inject } from '@angular/core';
import { AsyncPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonHeader,IonToolbar,IonTitle,IonButtons,IonBackButton,IonContent } from '@ionic/angular/standalone';
import { map } from 'rxjs';
import { InboxService } from './services/inbox.service';
import { millis, orderLabel } from './models/order.model';
import { Thread } from './models/inbox';

@Component({
  standalone:true,
  imports:[AsyncPipe,DatePipe,FormsModule,RouterLink,IonHeader,IonToolbar,IonTitle,IonButtons,IonBackButton,IonContent],
  template:`
    <ion-header><ion-toolbar color="primary">
      <ion-buttons slot="start"><ion-back-button [defaultHref]="back" /></ion-buttons>
      <ion-title>{{ id ? 'Order messages' : 'Notifications' }}</ion-title>
    </ion-toolbar></ion-header>
    <ion-content><main>
      @if (view | async; as v) {
        @if (!id) {
          <h2>{{v.count}} unread</h2>
          @for (t of v.threads; track t.order.id) {
            <a class="card" [routerLink]="['/',v.role,'inbox',t.order.id]" [class.new]="t.unread">
              @if (t.unread) { <strong>{{t.unread}} new</strong> }
              <b>{{t.name}} · #{{t.order.id!.slice(-6).toUpperCase()}}</b>
              <p>{{t.latest.message ? (t.latest.incoming ? 'Message · ' : 'You · ') : ''}}{{t.latest.text}}</p>
              <small>{{millis(t.latest.at) | date:'medium'}}</small>
            </a>
          } @empty { <p>Your order updates and messages will appear here.</p> }
        } @else if (v.selected; as t) {
          <h2>{{t.name}} · #{{id.slice(-6).toUpperCase()}}</h2>
          <p>{{label(t.order)}} · <a [routerLink]="t.seller ? '/shop/orders' : '/customer/my-orders'">View orders</a></p>
          @if (t.unread) {
            <button [disabled]="busy" (click)="mark(v.uid,t)">Mark {{t.unread}} as read</button>
          }
          @if (!t.seller) {
            <button [disabled]="busy" (click)="open(t)">Open WhatsApp draft</button>
          }
          <form (ngSubmit)="send(v.uid,t)">
            <textarea name="message" [(ngModel)]="draft" rows="3" maxlength="500" [disabled]="busy"
              aria-label="Order message" placeholder="Write a message about this order"></textarea>
            <button [disabled]="busy || !draft.trim()">Send message</button> {{draft.length}}/500
          </form>
          <div role="alert">{{error}}</div>
          @for (e of t.events; track $index) {
            <article class="card" [class.mine]="e.message && !e.incoming">
              <small>{{e.message ? (e.incoming ? t.name : 'You') : 'Order update'}} · {{millis(e.at) | date:'medium'}}</small>
              <div>{{e.text}}</div>
            </article>
          }
        } @else { <p>Order unavailable.</p> }
      } @else { <p>Connecting to your inbox… If this continues, check your connection and sign in again.</p> }
    </main></ion-content>`,
  styles:[`main{margin:auto;max-width:640px;padding:18px;overflow-wrap:anywhere}
    .card,textarea{display:block;width:100%;border:1px solid #929eaa66;padding:14px;border-radius:14px;margin:12px 0;color:inherit;background:transparent;text-decoration:none}
    .card div{white-space:pre-wrap;margin-top:6px}.card p{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .new{border-left:5px solid var(--ion-color-primary)}.mine{background:#38ba9d1c;margin-left:10%;width:90%}
    strong{float:right;color:var(--cc-accent, var(--ion-color-primary))}button{padding:13px;border-radius:10px;margin:4px 8px 4px 0;background:var(--ion-color-primary);color:white}
    button:disabled{opacity:.55}small{opacity:.8}h2{font-size:20px}`]
})
export class InboxPage {
  private route = inject(ActivatedRoute);
  private service = inject(InboxService);
  id = this.route.snapshot.paramMap.get('id');
  role = this.route.snapshot.url[0].path;
  back = this.id ? '/'+this.role+'/inbox' : this.role==='shop' ? '/shop/dashboard' : '/customer';
  view = this.service.feed.pipe(map(v=>v?.role===this.role ?
    {...v,selected:v.threads.find(t=>t.order.id===this.id)} : null));
  millis = millis;
  label = orderLabel;
  draft = '';
  busy = false;
  error = '';
  ionViewWillLeave(){ this.draft=''; this.error=''; }
  private async run(action:()=>Promise<unknown>) {
    if (this.busy) return;
    this.busy=true;
    this.error='';
    try { await action(); }
    catch { this.error='Action unavailable. Check your connection and try again.'; }
    finally { this.busy=false; }
  }
  send(uid:string,t:Thread) {
    if (!this.draft.trim()) return;
    return this.run(async()=>{await this.service.send(uid,t.order,this.draft); this.draft='';});
  }
  mark(uid:string,t:Thread) { return this.run(()=>this.service.mark(uid,t)); }
  open(t:Thread) { return this.run(()=>this.service.whatsapp(t.order)); }
}
