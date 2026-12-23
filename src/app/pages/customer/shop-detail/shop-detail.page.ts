import { LoadingCards, RetryCard } from '../../../pilot-ui';
import { featureVisibility } from '../../../feature-visibility';
import { MarketingPanel } from '../../../marketing-panel';
import { ShopReviews } from '../../../review-panel';
import { LeadService } from '../../../services/lead.service';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { NgIf, NgFor, DecimalPipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import {
  IonContent, IonHeader, IonToolbar, IonButtons, IonBackButton,
  IonButton, IonIcon,  IonChip, IonLabel,
  NavController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  locationOutline, callOutline, star, starOutline,
  bedOutline, storefrontOutline, cartOutline, cubeOutline,
  logoWhatsapp
} from 'ionicons/icons';
import { Subscription } from 'rxjs';
import { ShopService } from '../../../services/shop.service';
import { ItemService } from '../../../services/item.service';
import { ShopModel } from '../../../models/shop.model';
import { ShopItem, CATEGORY_MAP } from '../../../models/shop-item.model';

@Component({
  selector: 'app-shop-detail',
  templateUrl: './shop-detail.page.html',
  styleUrls: ['./shop-detail.page.scss'],
  standalone: true,
  imports: [LoadingCards, RetryCard, MarketingPanel,ShopReviews,
    IonContent, IonHeader, IonToolbar, IonButtons, IonBackButton,
    IonButton, IonIcon,  IonChip, IonLabel,
    NgIf, NgFor, DecimalPipe
  ],
})
export class ShopDetailPage implements OnInit, OnDestroy {
  loadFailed=false;
  readonly features = featureVisibility;

  shop: ShopModel | null = null;
  loading               = true;

  shopItems:    ShopItem[] = [];
  itemsLoading  = true;

  readonly categoryMap = CATEGORY_MAP;

  private sub?:      Subscription;
  private itemsSub?: Subscription;

  revealed = false;
  constructor(
    private leads: LeadService,
    private route:       ActivatedRoute,
    private shopService: ShopService,
    private itemService: ItemService,
    private navCtrl:     NavController,
    private toastCtrl:   ToastController
  ) {
    addIcons({
      locationOutline, callOutline, star, starOutline,
      bedOutline, storefrontOutline, cartOutline, cubeOutline,
      logoWhatsapp
    });
  }

  productsFailed=false;
  ngOnInit(){ this.reloadShop(); }
  reloadShop() {
    this.sub?.unsubscribe();
    this.itemsSub?.unsubscribe();
    this.loadFailed=this.productsFailed=false;
    this.loading=this.itemsLoading=true;
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) { this.navCtrl.back(); return; }

    this.sub = this.shopService.ratedShop(id).subscribe({
      next: shop => {
        if (shop && this.shop?.id !== id) void this.leads.visit(id);
        this.shop = shop;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.loadFailed=true;
      }
    });

    this.itemsSub = this.itemService.getActiveShopItems(id).subscribe({
      next: items => {
        this.shopItems   = items;
        this.itemsLoading = false;
      },
      error: () => { this.productsFailed=true; this.itemsLoading = false; }
    });
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
    this.itemsSub?.unsubscribe();
  }

  /** Show stats row only when shop has real data */
  get hasStats(): boolean {
    return !!(this.shop &&
      ((this.shop.totalOrders  ?? 0) > 0 ||
       (this.shop.reviewCount  ?? 0) > 0 ||
       (this.shop.minPrice     ?? 0) > 0));
  }

  async reveal() {
    if (!this.shop || this.requireLogin()) return;
    try {
      await this.leads.record(this.shop.id!,this.shop.name,'reveal');
      this.revealed = true;
    } catch { this.showToast('Could not open contact details. Please retry.'); }
  }

  async placeCustomOrder() {
    if (this.requireLogin()) return;
    try { await this.leads.record(this.shop!.id!,this.shop!.name,'custom'); }
    catch { return this.showToast('Could not start enquiry. Please retry.'); }
    this.navCtrl.navigateForward(`/customer/order-form/${this.shop!.id}`);
  }

  goToItemDetail(item: ShopItem) {
    this.navCtrl.navigateForward(`/customer/item-detail/${this.shop!.id}/${item.id}`);
  }

  discountPct(item: ShopItem): number {
    if (!item.mrp || item.mrp <= item.price) return 0;
    return Math.round(((item.mrp - item.price) / item.mrp) * 100);
  }

  requireLogin() {
    if (this.shop?.phone) return false;
    localStorage.setItem('selectedRole', 'customer');
    sessionStorage.setItem('resumeShop', location.pathname);
    location.assign('/login');
    return true;
  }

  callShop() { this.connect('call'); }

  async connect(channel: 'call'|'whatsapp'|'directions') {
    if (!this.shop || this.requireLogin()) return;
    try { await this.leads.contact(this.shop,channel); }
    catch { (await this.toastCtrl.create({message:'Could not start enquiry. Please retry.',duration:2500})).present(); }
  }

  whatsAppShop() { this.connect('whatsapp'); }

  goBack() { this.navCtrl.navigateBack('/customer'); }

  getInitials(name: string): string {
    return (name || '??').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  }

  getStarArray(rating: number): boolean[] {
    return Array.from({ length: 5 }, (_, i) => i < Math.round(rating));
  }

  async showToast(message: string, color = 'danger') {
    const t = await this.toastCtrl.create({ message, duration: 3000, position: 'bottom', color });
    t.present();
  }
}
