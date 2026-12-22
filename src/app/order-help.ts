import { Component, inject, Input, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Auth } from '@angular/fire/auth';
import { Firestore, addDoc, collection, query, where, onSnapshot, serverTimestamp } from '@angular/fire/firestore';
import { environment } from '../environments/environment';

@Component({selector:'app-order-help',standalone:true,imports:[FormsModule],styleUrls:['./quote-panel.scss'],template:`
  @if(local){
    <details (toggle)="toggle($event)">
      <summary>Order support</summary>
      @for(c of cases;track c.id){
        <p><strong>{{c.status}}</strong> · {{c.message}}</p>
        @if(c.reason){<p>Admin response · {{c.reason}}</p>}
      }
      <label>Describe a problem
        <textarea rows="2" placeholder="Avoid personal or bank details" maxlength="500" [(ngModel)]="message"></textarea>
      </label>
      <button class="secondary" [disabled]="busy || !message.trim()" (click)="submit()">Submit complaint</button>
      @if(error){<p role="alert">{{error}}</p>}
    </details>
  }
`})
export class OrderHelp implements OnDestroy {
  @Input({required:true}) orderId!:string;
  private db=inject(Firestore);
  private auth=inject(Auth);
  private stop?:()=>void;
  local=['demo-cottoncart','cottoncart-dev'].includes(environment.firebase.projectId);
  cases:{id:string;message:string;status:string;reason?:string}[]=[];
  message='';error='';busy=false;
  toggle(event:Event){
    this.stop?.();
    if(!(event.target as HTMLDetailsElement).open || !this.auth.currentUser)return;
    this.stop=onSnapshot(query(collection(this.db,'cases'),where('reporter','==',this.auth.currentUser.uid)),
      s=>this.cases=s.docs.filter(d=>d.get('orderId')===this.orderId).map(d=>({
        id:d.id,status:d.get('status'),message:d.get('message'),reason:d.get('reason')
      })),()=>this.error='Could not load support history.');
  }
  ngOnDestroy(){this.stop?.();}
  async submit(){
    if(!this.message.trim()||!this.auth.currentUser||this.busy)return;
    this.busy=true;this.error='';
    try{
      await addDoc(collection(this.db,'cases'),{orderId:this.orderId,reporter:this.auth.currentUser.uid,
        message:this.message.trim(),status:'Open',createdAt:serverTimestamp()});
      this.message='';
    }catch{this.error='Unable to send. Check your account and try again.';}
    finally{this.busy=false;}
  }
}

