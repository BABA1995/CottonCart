import { Component, Input, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AsyncPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Observable, catchError, map, of } from 'rxjs';
import { OrderModel, millis } from './models/order.model';
import { criteria, Review } from './models/review';
import { ReviewService } from './services/review.service';

@Component({
  standalone:true,selector:'app-review-panel',imports:[FormsModule,AsyncPipe],
  styleUrls:['./quote-panel.scss'],
  styles:[`
    .line{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap}
    .stars button{background:transparent;color:var(--cc-muted, #687778);font-size:24px;padding:4px;margin:0;min-width:28px}
    .stars button.gold{color:var(--cc-warn, #a66300)}
  `],
  template:`
  @if (state | async; as data) {
    @if (data.failed) { <p>Could not load review.</p> }
    @else if (!seller || data.review) {
      <section>
        @if (data.review; as r) {
          <header>Verified purchase · {{r.overall}} ★ <small>{{r.visible ? 'Public' : 'Hidden by admin'}}</small></header>
          <p>{{r.comment}}</p>
          @if (r.reply) { <p><b>Shop reply</b> · {{r.reply}}</p> }
        } @else {
          <header>Rate your purchase</header>
          @for (c of criteria; track c.key) {
            <div class="line">
              <span>{{c.label}}</span>
              <div class="stars" role="group" [attr.aria-label]="c.label">
                @for (n of [1,2,3,4,5]; track n) {
                  <button type="button" [attr.aria-label]="c.label+' '+n+' of 5'"
                    [attr.aria-pressed]="scores[c.key]===n" [class.gold]="scores[c.key]>=n"
                    (click)="scores[c.key]=n">{{scores[c.key]>=n ? '★' : '☆'}}</button>
                }
              </div>
            </div>
          }
        }
        @if ((!seller && !data.review) || (seller && data.review?.visible && !data.review?.reply)) {
          <label>{{seller ? 'Shop reply' : 'Your review'}}
            <textarea rows="3" placeholder="Keep personal and payment details private" maxlength="500" [(ngModel)]="text"></textarea>
          </label>
          <p>Public on the shop page. You can post once per order.</p>
          <button type="button" [disabled]="busy || !text.trim() || (!seller && !complete)" (click)="save()">
            {{seller ? 'Publish reply' : 'Publish review'}}
          </button>
        }
        @if(error){<p role="alert">{{error}}</p>}
      </section>
    }
  }`
})
export class ReviewPanel implements OnInit {
  @Input({required:true}) order!:OrderModel;
  @Input({required:true}) seller!:boolean;
  private service = inject(ReviewService);
  criteria=criteria;
  scores={overall:0,quality:0,delivery:0,service:0};
  text=''; error=''; busy=false;
  state?:Observable<{review?:Review,failed:boolean}>;
  ngOnInit(){
    if(this.service.local) this.state=this.service.forOrder(this.order.id!).pipe(
      map(review=>({review,failed:false})),catchError(()=>of({failed:true})));
  }
  get complete(){return criteria.every(c=>this.scores[c.key]>0);}
  async save(){
    if(this.busy || !this.text.trim() || (!this.seller && !this.complete)) return;
    this.busy=true; this.error='';
    try {
      if(this.seller) await this.service.reply(this.order.id!,this.text);
      else await this.service.submit(this.order.id!,this.order.shopId,this.scores,this.text);
      this.text='';
    } catch { this.error='Could not publish. Check your account and order status.'; }
    finally {this.busy=false;}
  }
}

@Component({
  standalone:true,selector:'app-shop-reviews',imports:[AsyncPipe,DecimalPipe,DatePipe],
  styleUrls:['./quote-panel.scss'],
  styles:[`article{border-top:1px solid var(--cc-line, #c8dedb);margin-top:14px;padding-top:12px}
    blockquote{margin:10px 0 0;padding:10px 14px;border-left:3px solid #36827b;background:var(--cc-surface, white)}`],
  template:`
    @if(service.local) {
      @if(stats | async; as s) {
        <section>
          <header>Verified reviews <small>{{s.reviewCount}}</small></header>
          @if(s.reviewCount){
            <p><b>{{s.rating | number:'1.1-1'}} ★ overall</b> · Quality {{s.quality | number:'1.1-1'}}
              · Delivery {{s.delivery | number:'1.1-1'}} · Service {{s.service | number:'1.1-1'}}</p>
          }
          @for(r of s.reviews; track r.id){
            <article>
              <b>{{r.overall}} ★ · Verified purchase</b> · {{millis(r.createdAt) | date:'mediumDate'}}
              <p>{{r.comment}}</p>
              @if(r.reply){<blockquote><b>Shop reply</b><p>{{r.reply}}</p></blockquote>}
            </article>
          } @empty { <p>No reviews yet. Only customers with delivered orders can review this shop.</p> }
        </section>
      }
    }`
})
export class ShopReviews {
  service=inject(ReviewService);
  millis=millis;
  stats?:ReturnType<ReviewService['forShop']>;
  @Input({required:true}) set shopId(id:string){this.stats=this.service.forShop(id);}
}

