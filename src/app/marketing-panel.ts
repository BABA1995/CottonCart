import { Component, Input, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AsyncPipe } from '@angular/common';
import { Router } from '@angular/router';
import qrcode from 'qrcode-generator';
import { channels, campaignSource, draft, shopLink } from './models/marketing';
import { ShopModel } from './models/shop.model';
import { AuthService } from './services/auth.service';
import { ReferralService } from './services/referral.service';

@Component({
  standalone:true, selector:'app-marketing', imports:[FormsModule,AsyncPipe],
  styleUrls:['./quote-panel.scss'],
  styles:[`select{padding:10px;border-radius:8px;background:var(--cc-surface, white);color:var(--cc-accent, #173c39)}
    img{display:block;max-width:100%;margin:12px auto}a{display:inline-block;padding:10px;color:var(--cc-accent, #135953);text-decoration:underline}
    summary{cursor:pointer;font-weight:bold} textarea{resize:vertical}`],
  template:`
    @if(referrals.local && shop.isActive) {
      <section><details (toggle)="toggle($event)">
        <summary>{{owner ? 'Promote your shop' : 'Refer a friend'}}</summary>
        @if(owner) {
          <label>Campaign channel
            <select [(ngModel)]="channel" (ngModelChange)="build()">
              @for(c of channels;track c){<option [value]="c">{{c}}</option>}
            </select>
          </label>
          <label>Campaign tag
            <input placeholder="e.g. jayanagar_apartments" maxlength="18" [(ngModel)]="tag" (ngModelChange)="build()">
          </label>
          <p>Track this source in Shop performance · {{source}}</p>
        } @else if(auth.currentUser$ | async) {
          @if(!source){<button type="button" [disabled]="busy" (click)="issue()">Get referral code</button>}
          @else{<p>Referral code · <strong>{{source.slice(4)}}</strong></p>}
          <p>For new customer leads at this shop. No discounts or cash rewards.</p>
        } @else { <p>Sign in as a customer to get a referral code.</p> }
        @if(source && link){
          <label><input type="checkbox" [(ngModel)]="kannada" (ngModelChange)="build()"> ಕನ್ನಡ · Kannada</label>
          <textarea readonly rows="5" aria-label="Share preview" [value]="message"></textarea>
          <p>{{auth.online ? 'APK test · Use the referral code in BabaBedding. Web links and QR codes need a hosted site.' : 'Local test only. Links work on the computer running BabaBedding.'}}</p>
          <button type="button" (click)="copy()">Copy link</button>
          <a [href]="whatsapp" target="_blank" rel="noopener noreferrer">Open WhatsApp draft</a>
          <img [src]="qr" alt="Shop link QR code">
          <a [href]="qr" [download]="source+'.gif'">Download QR</a>
        }
        <p role="status">{{notice}}</p>
      </details></section>
    }`
})
export class MarketingPanel {
  @Input({required:true}) shop!:ShopModel;
  @Input() owner=false;
  auth=inject(AuthService);
  referrals=inject(ReferralService);
  channels=channels;
  channel:typeof channels[number]='whatsapp';
  tag=''; source=''; link=''; message=''; qr=''; whatsapp=''; notice='';
  busy=false; kannada=false;
  toggle(event:Event) {
    if((event.target as HTMLDetailsElement).open && this.owner) this.build();
    else if(!this.owner){this.source='';this.link='';this.notice='';}
  }
  async issue(){
    if(this.busy)return;
    this.busy=true;
    try{this.source=await this.referrals.issue(this.shop.id!);this.build();}
    catch{this.notice='Code unavailable. Check your sign-in and try again.';}
    finally{this.busy=false;}
  }
  build(){
    this.notice='';
    if(this.owner)this.source=campaignSource(this.channel,this.tag);
    this.link=shopLink(location.origin,this.shop.id || this.shop.uid,this.source);
    const area=[this.shop.locality,this.shop.city].filter(Boolean).join(', ');
    this.message=draft(this.shop.name,area,this.link,this.kannada,this.owner?'':this.source.slice(4));
    this.whatsapp='https://wa.me/?text='+encodeURIComponent(this.message);
    const qr=qrcode(0,'M');
    qr.addData(this.link);qr.make();this.qr=qr.createDataURL(5);
  }
  async copy(){
    try{await navigator.clipboard.writeText(this.link);this.notice='Link copied.';}
    catch{this.notice='Select and copy the link in the preview.';}
  }
}

@Component({
  selector:'app-invite-entry',standalone:true,imports:[FormsModule],styleUrls:['./quote-panel.scss'],
  template:`
    @if(referrals.local){
      <details><summary>Have a referral code?</summary>
        <label>Shop referral code<input maxlength="12" autocomplete="off" [(ngModel)]="code" placeholder="CC…"></label>
        <button type="button" [disabled]="busy || !code.trim()" (click)="open()">Visit shop</button>
        <p role="alert">{{error}}</p>
      </details>
    }`
})
export class InviteEntry {
  referrals=inject(ReferralService);
  private router=inject(Router);
  code='';error='';busy=false;
  async open(){
    if(this.busy)return;
    this.busy=true;this.error='';
    try{
      const {shopId,source}=await this.referrals.resolve(this.code);
      await this.router.navigate(['/customer/shop',shopId],{queryParams:{utm_source:source}});
      this.code='';
    }catch{this.error='Check the code. The shop may be unavailable.';}
    finally{this.busy=false;}
  }
}

