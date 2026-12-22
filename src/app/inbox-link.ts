import { Component, Input, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular/standalone';
import { notificationsOutline } from 'ionicons/icons';
import { InboxService } from './services/inbox.service';

@Component({
  selector:'app-inbox-link', standalone:true, imports:[AsyncPipe,RouterLink,IonIcon],
  template:`
    @if (inbox.local) {
      @if (inbox.feed | async; as feed) {
        <a [attr.title]="orderId ? 'Order messages' : 'Notifications and messages'" [routerLink]="orderId ? ['/',feed.role,'inbox',orderId] : ['/',feed.role,'inbox']"
           [attr.aria-label]="'Notifications and messages, '+count(feed)+' unread'">
          @if (orderId) { Messages } @else { <ion-icon [icon]="bell" /> }
          @if (count(feed); as n) { <b>{{ n }}</b> }
        </a>
      }
    }`,
  styles:[`a{display:inline-flex;align-items:center;gap:4px;padding:10px;color:inherit;text-decoration:none;font-weight:600}
    ion-icon{font-size:23px;color:white} b{background:#ae2038;color:white;padding:3px 6px;border-radius:16px;font-size:12px}`]
})
export class InboxLink {
  @Input() orderId?:string;
  inbox = inject(InboxService);
  bell = notificationsOutline;
  count(feed:{count:number,threads:{order:{id?:string},unread:number}[]}) {
    return this.orderId ? feed.threads.find(t=>t.order.id===this.orderId)?.unread ?? 0 : feed.count;
  }
}
