import { LoadingCards, RetryCard } from '../../../pilot-ui';
import { Auth } from '@angular/fire/auth';
import { LeadService } from '../../../services/lead.service';
import { Component, OnInit } from '@angular/core';
import { NgIf, NgFor, DecimalPipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import {
  IonContent, IonHeader, IonToolbar, IonButtons, IonBackButton,
  IonIcon, 
  NavController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  logoWhatsapp, callOutline, bedOutline, colorPaletteOutline,
  scaleOutline, layersOutline, shieldCheckmarkOutline, cubeOutline,
  starOutline, checkmarkCircleOutline, closeCircleOutline,
  chevronBackOutline, chevronForwardOutline, cartOutline
} from 'ionicons/icons';
import { ItemService } from '../../../services/item.service';
import { ShopService } from '../../../services/shop.service';
import { ShopItem, CATEGORY_MAP, COTTON_OPTIONS } from '../../../models/shop-item.model';
import { ShopModel } from '../../../models/shop.model';

@Component({
  selector: 'app-item-detail',
  templateUrl: './item-detail.page.html',
  styleUrls: ['./item-detail.page.scss'],
  standalone: true,
  imports: [LoadingCards, RetryCard,
    IonContent, IonHeader, IonToolbar, IonButtons, IonBackButton,
    IonIcon, 
    NgIf, NgFor, DecimalPipe
  ],
})
export class ItemDetailPage implements OnInit {

  item: ShopItem | null = null;
  shop: ShopModel | null = null;
  loading = true;

  shopId   = '';
  itemId   = '';

  /** Currently shown photo index */
  photoIndex = 0;

  readonly categoryMap = CATEGORY_MAP;
  readonly cottonMap   = COTTON_OPTIONS.reduce((acc, c) => { acc[c.key] = c; return acc; }, {} as Record<string, any>);

  revealed = false;
  saved = false;
  private saveKey = '';
  async toggleSaved() {
    const ids:string[] = JSON.parse(localStorage.getItem(this.saveKey) || '[]');
    const id = this.shopId + '/' + this.itemId;
    this.saved = !ids.includes(id);
    try {
      localStorage.setItem(this.saveKey,JSON.stringify(this.saved ? [id,...ids] : ids.filter(i=>i!==id)));
    } catch {
      this.saved=!this.saved;
      return (await this.toastCtrl.create({message:'Could not update saved products. Check device storage.',color:'danger',duration:3200,position:'top'})).present();
    }
    return (await this.toastCtrl.create({message:this.saved?'Product saved':'Removed from saved products',color:'success',duration:2000,position:'top'})).present();
  }
  async copyLink() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname + '?utm_source=share');
      (await this.toastCtrl.create({message:'Product link copied',duration:1800})).present();
    } catch { (await this.toastCtrl.create({message:'Copy the link from the address bar',duration:2000})).present(); }
  }
  constructor(
    private auth: Auth,
    private leads: LeadService,
    private route:       ActivatedRoute,
    private itemService: ItemService,
    private shopService: ShopService,
    private navCtrl:     NavController,
    private toastCtrl:   ToastController
  ) {
    addIcons({
      logoWhatsapp, callOutline, bedOutline, colorPaletteOutline,
      scaleOutline, layersOutline, shieldCheckmarkOutline, cubeOutline,
      starOutline, checkmarkCircleOutline, closeCircleOutline,
      chevronBackOutline, chevronForwardOutline, cartOutline
    });
  }

  ngOnInit() {
    this.shopId = this.route.snapshot.paramMap.get('shopId') ?? '';
    this.itemId = this.route.snapshot.paramMap.get('itemId') ?? '';
    this.saveKey = 'products:' + (this.auth.currentUser?.uid || 'guest');
    this.saved = JSON.parse(localStorage.getItem(this.saveKey)||'[]').includes(this.shopId + '/' + this.itemId);
    this.load();
  }

  loadFailed=false;
  async load() {
    this.loadFailed=false;
    this.loading = true;
    try {
      const [item, shop] = await Promise.all([
        this.itemService.getItemById(this.shopId, this.itemId),
        this.shopService.getShopByIdOnce(this.shopId)
      ]);
      this.item = item;
      if (shop && item) void this.leads.visit(this.shopId,this.itemId);
      this.shop = shop;
    } catch {
      this.loadFailed=true;
    } finally {
      this.loading = false;
    }
  }

  // ── Photo carousel ────────────────────────────────────────────────────────

  prevPhoto() {
    if (!this.item?.images?.length) return;
    this.photoIndex = (this.photoIndex - 1 + this.item.images.length) % this.item.images.length;
  }

  nextPhoto() {
    if (!this.item?.images?.length) return;
    this.photoIndex = (this.photoIndex + 1) % this.item.images.length;
  }

  // ── WhatsApp ──────────────────────────────────────────────────────────────

  enquireWhatsApp() { this.connect('whatsapp'); }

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
    try { await this.leads.contact(this.shop,channel,this.item || undefined); }
    catch { (await this.toastCtrl.create({message:'Could not start enquiry. Please retry.',duration:2500})).present(); }
  }

  // ── Discount ──────────────────────────────────────────────────────────────

  discountPct(): number {
    if (!this.item?.mrp || this.item.mrp <= this.item.price) return 0;
    return Math.round(((this.item.mrp - this.item.price) / this.item.mrp) * 100);
  }

  cottonLabel(key: string): string {
    return this.cottonMap[key]?.label ?? key;
  }

  categoryLabel(key: string): string {
    return this.categoryMap[key]?.label ?? key;
  }
}
