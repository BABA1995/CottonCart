import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonContent, NavController } from '@ionic/angular/standalone';
import { AuthService } from '../../../services/auth.service';
import { ShopService } from '../../../services/shop.service';
import { firstValueFrom } from 'rxjs';
import qrcode from 'qrcode-generator';

@Component({
  selector:'app-shop-profile', standalone:true, imports:[IonContent,FormsModule],
  templateUrl:'./shop-profile.page.html', styleUrls:['../../account.scss']
})
export class ShopProfilePage {
  nav = inject(NavController);
  service = inject(AuthService);
  shops = inject(ShopService);
  uid = '';
  upi = '';
  reviewed = false;
  paymentMessage = '';

  async savePayment() {
    try {
      await this.shops.savePayment(this.uid,this.upi);
      this.reviewed = false;
      this.paymentMessage = 'Saved for local review';
    } catch { this.paymentMessage = 'Enter a fictional ID ending in @demo'; }
  }

  async requestDeletion() {
    if (!confirm('Request manual account deletion?')) return;
    try {
      await this.service.requestDeletion();
      this.message = 'Deletion requested. The account stays active until reviewed.';
    } catch { this.message = 'Request already submitted or unavailable.'; }
  }
  active = false;
  message = '';
  link = '';
  qr = '';
  form = {name:'',phone:'',address:'',locality:'',city:'',state:'',pincode:'',hours:'',deliveryKm:0};
  async ngOnInit() {
    const account = await this.service.restore();
    if (!account) return;
    const shop = await firstValueFrom(this.shops.getMyShop(account.uid));
    if (!shop?.uid) return;
    this.uid = account.uid;
    const {name,phone,address,locality='',city,state,pincode,hours='',deliveryKm=0} = shop;
    this.form = {name,phone,address,locality,city,state,pincode,hours,deliveryKm};
    this.active = shop.isActive;
    this.link = location.origin + '/customer/shop/' + this.uid;
    const qr = qrcode(0,'M');
    qr.addData(this.link + '?utm_source=qr');
    qr.make();
    this.qr = qr.createDataURL(5);
    const payment = await this.shops.paymentInfo(this.uid);
    this.upi = payment?.upi || '';
    this.reviewed = !!payment?.reviewed;
    this.paymentMessage = payment?.reason || (payment?'Awaiting review':'');
  }
  async save() {
    try {
      await this.shops.revise(this.uid,this.form);
      this.active = this.service.online;
      this.message = this.active ? 'Published to the test shop.' : 'Saved for review. The listing is hidden until approved.';
    } catch { this.message = 'Unable to save. Check your connection.'; }
  }
}
