import {Component, Input, Output, EventEmitter, inject} from '@angular/core';
import {IonIcon, NavController} from '@ionic/angular/standalone';
import {homeOutline, heartOutline, receiptOutline, personOutline, gridOutline, cubeOutline, storefrontOutline} from 'ionicons/icons';

const customer = [
  ['Home',homeOutline,'/customer'],['Saved',heartOutline,'/customer?saved=1'],
  ['Orders',receiptOutline,'/customer/my-orders'],['Profile',personOutline,'/customer/profile']
];
const owner = [
  ['Dashboard',gridOutline,'/shop/dashboard'],['Orders',receiptOutline,'/shop/orders'],
  ['Products',cubeOutline,'/shop/catalog'],['Shop',storefrontOutline,'/shop/profile']
];

@Component({
  selector:'bb-nav',standalone:true,imports:[IonIcon],
  template:`<nav aria-label="Main">
    @for(tab of tabs; track tab[0]){
      <button type="button" [attr.aria-current]="active===tab[0]?'page':null" (click)="go(tab)">
        <ion-icon aria-hidden="true" [icon]="tab[1]"/>{{tab[0]}}
      </button>
    }
  </nav>`,
  styles:[`
    :host{display:block;flex:none;background:var(--cc-surface);border-top:1px solid var(--cc-line);box-shadow:0 -4px 20px #112f2408;padding-bottom:env(safe-area-inset-bottom,0px)}
    nav{max-width:680px;margin:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:4px}
    button{color:var(--cc-muted);background:transparent;font-size:clamp(11px,3vw,13px);font-weight:650;min-height:56px;display:grid;justify-items:center;align-content:center;gap:3px;padding:3px 0;border-radius:14px}
    ion-icon{font-size:21px;padding:3px 12px;border-radius:18px}
    [aria-current]{color:var(--cc-accent);font-weight:800}
    [aria-current] ion-icon{background:var(--cc-tint)}
    @media(max-height:440px){button{min-height:44px}ion-icon{font-size:16px;padding:0 8px}}
  `]
})
export class PilotNav {
  @Input({required:true}) active='';
  @Input() owner=false;
  @Input() browsing=false;
  @Input() signedIn=true;
  @Output() shelfChange=new EventEmitter<boolean>();
  private nav=inject(NavController);
  get tabs(){return this.owner ? owner : customer;}
  go([name,,url]:string[]){
    if(this.browsing && (name==='Home'||name==='Saved')){
      this.shelfChange.emit(name==='Saved');
    } else if(!this.signedIn) {
      localStorage.setItem('selectedRole','customer');
      this.nav.navigateForward('/login');
    } else if(name!==this.active) this.nav.navigateRoot(url);
  }
}

@Component({
  selector:'bb-loading',standalone:true,
  template:`<div role="status" aria-live="polite"><span>Loading {{label}}…</span>
    @for (n of [1,2,3]; track n) { <article aria-hidden="true"><i></i><i></i><i></i></article> }
  </div>`,
  styles:[`
    :host{display:block;padding:18px 16px;max-width:680px;margin:auto}
    span{color:var(--cc-muted);font-size:14px}
    article{padding:14px;display:grid;grid-template-columns:25% 1fr;gap:10px 16px;margin-top:12px;border-radius:18px;background:var(--cc-surface);border:1px solid var(--cc-line)}
    i{height:14px;background:var(--cc-tint);border-radius:8px;align-self:center;animation:breathe 1s ease-in-out infinite alternate}
    i:first-child{grid-row:span 2;height:74px} i:last-child{width:60%}
    @keyframes breathe{to{opacity:.42}}
  `]
})
export class LoadingCards { @Input() label=''; }

@Component({
  selector:'bb-retry',standalone:true,
  template:`<div class="bb-failure" role="alert"><strong>Couldn’t load {{label}}.</strong>
    <p>Check your connection and try again.</p>
    <button type="button" (click)="retry.emit()">Try again</button></div>`
})
export class RetryCard {
  @Input() label='';
  @Output() retry=new EventEmitter<void>();
}
