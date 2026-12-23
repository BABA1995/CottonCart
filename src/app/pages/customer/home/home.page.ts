import { ViewChild } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PilotNav, LoadingCards, RetryCard } from '../../../pilot-ui';
import { featureVisibility } from '../../../feature-visibility';
import { CatalogWatch } from '../../../models/catalog-watch';
import { ThemeToggle } from '../../../appearance';
import { InviteEntry } from '../../../marketing-panel';
import { bengaluruAreas } from '../../../models/marketing';
import { InboxLink } from '../../../inbox-link';
import { Lead, LeadService } from '../../../services/lead.service';
import { OrderService } from '../../../services/order.service';
import { ItemService } from '../../../services/item.service';
import { ITEM_CATEGORIES, ShopItem } from '../../../models/shop-item.model';
import { combineLatest } from 'rxjs';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { NgIf, NgFor, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonContent, IonHeader, IonToolbar, IonButtons, IonButton,
  IonIcon, IonSpinner, IonSearchbar,
  IonRefresher, IonRefresherContent,
  IonChip, IonLabel,
  IonCard, IonCardContent,
  IonSegment, IonSegmentButton,
  NavController, ToastController
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  locationOutline, starOutline, star,
  navigateOutline, logOutOutline, personCircleOutline,
  bedOutline, chevronForwardOutline, storefrontOutline,
  searchOutline, listOutline, receiptOutline, mapOutline
} from 'ionicons/icons';
import * as L from 'leaflet';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../services/auth.service';
import { ShopService } from '../../../services/shop.service';
import { ShopModel } from '../../../models/shop.model';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
  standalone: true,
  imports: [PilotNav, LoadingCards, RetryCard, ThemeToggle,InviteEntry,InboxLink,
    IonContent, IonHeader, IonToolbar, IonButtons, IonButton,
    IonIcon, IonSpinner, IonSearchbar,
    IonRefresher, IonRefresherContent,
    IonChip, IonLabel,
    IonCard, IonCardContent,
    IonSegment, IonSegmentButton,
    NgIf, NgFor, DecimalPipe, FormsModule
  ],
})
export class HomePage implements OnInit, OnDestroy {
  loadFailed=false;
  readonly features = featureVisibility;

  get campaigns(){return this.authService.local || this.authService.online;}
  areas:string[]=[];
  browseArea(area:string){
    this.resetFilters(false);
    this.searchQuery=area;
    this.applyFilter();
  }
  allShops: ShopModel[]      = [];
  filteredShops: ShopModel[] = [];
  searchQuery                = '';
  selectedCategory           = 'all';
  loadingShops               = true;
  loadingLocation            = false;
  cityName                   = 'Set location';
  userName                   = '';
  userLat: number | null     = null;
  userLng: number | null     = null;
  viewMode                   = 'list';   // 'list' | 'map'

  readonly categories = [
    { key: 'all',    label: 'All Types' },
    { key: 'spring', label: 'Spring'    },
    { key: 'foam',   label: 'Foam'      },
    { key: 'coir',   label: 'Coir'      },
    { key: 'custom', label: 'Custom'    },
  ];

  private catalogWatch=new CatalogWatch();
  private filterFrame=0;
  shopKey=(_:number,shop:ShopModel)=>shop.id;
  private queueFilter(){
    if(!this.filterFrame) this.filterFrame=requestAnimationFrame(()=>{
      this.filterFrame=0;
      this.applyFilter();
    });
  }
  catalog: Record<string,ShopItem[]> = {};
  matches: Record<string,ShopItem[]> = {};
  productTypes = ITEM_CATEGORIES;
  type = '';
  budget: number|null = null;
  stock = false;
  radius = 50;
  shelf = '';
  private scope = 'guest';
  saved: string[] = [];
  recent: string[] = [];
  savedProducts: string[] = [];
  comparing: string[] = [];
  get comparedShops() { return this.allShops.filter(shop=>this.comparing.includes(shop.id!)); }
  compare(event: Event,id:string) {
    event.stopPropagation();
    if (this.comparing.includes(id)) this.comparing = this.comparing.filter(v=>v!==id);
    else if (this.comparing.length < 3) this.comparing.push(id);
    else this.showToast('Compare up to three shops at a time','warning');
  }

  private history(scope:string) {
    this.scope = scope;
    this.savedProducts = JSON.parse(localStorage.getItem('products:'+scope) || '[]');
    this.saved = JSON.parse(localStorage.getItem('saved:'+scope) || '[]');
    this.recent = this.features.viewingHistory ? JSON.parse(localStorage.getItem('recent:'+scope) || '[]') : [];
    this.applyFilter();
  }

  toggleSaved(event:Event,id:string) {
    event.stopPropagation();
    const previous=this.saved;
    this.saved = this.saved.includes(id) ? this.saved.filter(x=>x!==id) : [id,...this.saved];
    try {
      localStorage.setItem('saved:'+this.scope,JSON.stringify(this.saved));
    } catch {
      this.saved=previous;
      void this.showToast('Could not update saved shops. Check device storage.');
      return;
    }
    this.applyFilter();
    void this.showToast(this.saved.includes(id)?'Shop saved':'Removed from saved shops','success');
  }
  goToEnquiries() { this.navCtrl.navigateForward('/customer/enquiries'); }
  get hasFilters() {
    return !!(this.type || this.budget != null || this.shelf || this.stock ||
      this.selectedCategory !== 'all' || (this.userLat !== null && this.radius !== 50));
  }

  resetFilters(refresh=true) {
    this.searchQuery=''; this.selectedCategory='all'; this.type=''; this.budget=null;
    this.shelf=''; this.stock=false; this.radius=50;
    if(refresh)this.applyFilter();
  }
  clearLocation() {
    this.userLat=this.userLng=null;
    this.cityName='Set location';
    this.map?.remove(); this.map=null;
    this.viewMode='list';
    this.loadShops();
  }
  private map: L.Map | null  = null;
  private shopsSub?: Subscription;
  private userSub?: Subscription;
  private followUpSub?: Subscription;
  followUps = 0;

  constructor(
    private homeRoute: ActivatedRoute,
    private authService: AuthService,
    private leads: LeadService,
    private orders: OrderService,
    private items: ItemService,
    private shopService: ShopService,
    private navCtrl: NavController,
    private toastCtrl: ToastController
  ) {
    addIcons({
      locationOutline, starOutline, star,
      navigateOutline, logOutOutline, personCircleOutline,
      bedOutline, chevronForwardOutline, storefrontOutline,
      searchOutline, listOutline, receiptOutline, mapOutline
    });
  }

  ngOnInit() {
    if(this.homeRoute.snapshot.queryParamMap.has('saved')) this.shelf='saved';
    this.loadShops();
  }

  ngOnDestroy() {
    this.catalogWatch.destroy();
    cancelAnimationFrame(this.filterFrame);
    this.followUpSub?.unsubscribe();
    this.map?.remove();
    this.shopsSub?.unsubscribe();
    this.userSub?.unsubscribe();
  }

  // ─── User ─────────────────────────────────────────────────────────────────

  ionViewWillEnter() { this.loadUserName(); }

  loadUserName() {
    this.userSub?.unsubscribe();
    this.userSub = this.authService.currentUser$.subscribe(async u => {
      this.followUpSub?.unsubscribe();
      this.followUps = 0;
      this.history(u?.uid || 'guest');
      if (!u) this.userName = '';
      if (u) {
        this.followUpSub = combineLatest([
          this.leads.list<Lead>('leads',false,u.uid),this.orders.getCustomerOrders(u.uid)
        ]).subscribe(([leads,orders])=>{
          const done = new Set(orders.filter(o=>o.status==='delivered').map(o=>o.leadId));
          this.followUps = leads.filter(l=>!done.has(l.id) && (!l.outcome || l.outcome==='Still discussing') &&
            Date.now()-(l.lastAt?.toMillis()||Date.now())>=48*3600000).length;
        });
        const profile = await this.authService.getUserProfile(u.uid);
        this.userName = profile?.name?.trim() || u.displayName || 'there';
      }
    });
  }

  // ─── Location ─────────────────────────────────────────────────────────────

  detectLocation() {
    this.loadingLocation = true;
    if (!navigator.geolocation) {
      this.cityName        = 'Location unavailable';
      this.loadingLocation = false;
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async pos => {
        this.userLat = pos.coords.latitude;
        this.userLng = pos.coords.longitude;
        await this.reverseGeocode(this.userLat, this.userLng);
        this.loadingLocation = false;
        this.loadShops();
      },
      () => {
        this.cityName        = 'Set location';
        this.loadingLocation = false;
      },
      { timeout: 8000 }
    );
  }

  async reverseGeocode(lat: number, lng: number) {
    try {
      const res  = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
        { headers: { 'Accept-Language': 'en' } }
      );
      const data = await res.json();
      this.cityName =
        data.address?.city    ||
        data.address?.town    ||
        data.address?.village ||
        data.address?.county  ||
        'Your Location';
    } catch {
      this.cityName = 'Your Location';
    }
  }

  // ─── Shops ────────────────────────────────────────────────────────────────

  @ViewChild(IonContent) content?:IonContent;
  chooseShelf(saved:boolean){
    void this.content?.scrollToTop(0);
    this.resetFilters(false);
    this.shelf=saved?(this.saved.length||!this.savedProducts.length?'saved':'products'):'';
    this.applyFilter();
  }

  loadShops() {
    this.loadFailed=false;
    this.loadingShops = true;
    this.shopsSub?.unsubscribe();

    const src$ =
      this.userLat !== null && this.userLng !== null
        ? this.shopService.getNearbyShops(this.userLat, this.userLng, 50)
        : this.shopService.getActiveShops();

    this.shopsSub = src$.subscribe({
      next: shops => {
        this.allShops = shops;
        this.areas=bengaluruAreas(shops);
        this.catalogWatch.sync(shops.map(s=>s.id!),id=>this.items.getActiveShopItems(id).subscribe({
          next:items=>{this.catalog[id]=items;this.queueFilter();},
          error:()=>{delete this.catalog[id];this.queueFilter();}
        }),id=>delete this.catalog[id]);
        this.applyFilter();
        this.loadingShops = false;
          },
      error: () => {
        this.loadingShops = false;
        this.loadFailed=true;
      }
    });
  }

  applyFilter() {
    let shops = [...this.allShops];
    if (this.selectedCategory !== 'all') {
      shops = shops.filter(s =>
        s.tags?.some(t => t.toLowerCase() === this.selectedCategory)
      );
    }
    const q = this.searchQuery.trim().toLowerCase();
    this.matches = {};
    shops = shops.filter(shop => {
      const id = shop.id!;
      if (this.shelf==='saved' && !this.saved.includes(id)) return false;
      if (this.shelf==='recent' && !this.recent.includes(id)) return false;
      if (shop.distance !== undefined && shop.distance > this.radius) return false;
      const match = [shop.name,shop.locality,shop.city,shop.pincode,...(shop.tags||[])].join(' ').toLowerCase().includes(q);
      const items = (this.catalog[id]||[]).filter(i=>
        (this.shelf!=='products' || this.savedProducts.includes(id+'/'+i.id))
        && (!this.type || i.category===this.type) && (!this.stock || i.stockCount>0)
        && (this.budget===null || i.price<=this.budget)
        && (match || [i.name,i.category,i.fabricType,i.sizeLabel].join(' ').toLowerCase().includes(q))
      ).sort((a,b)=>a.price-b.price);
      this.matches[id]=items;
      return items.length>0 || (this.shelf!=='products' && match && !this.type && !this.stock &&
        (this.budget===null || (shop.minPrice>0 && shop.minPrice<=this.budget)));
    });
    if (this.shelf==='recent') shops.sort((a,b)=>this.recent.indexOf(a.id!)-this.recent.indexOf(b.id!));
    this.filteredShops = shops;
    if (this.viewMode==='map') this.refreshMapMarkers();
  }

  onSearch()               { this.applyFilter(); }
  selectCategory(k: string){ this.selectedCategory = k; this.applyFilter(); }

  // ─── View Toggle (List / Map) ─────────────────────────────────────────────

  onViewChange(event: any) {
    this.viewMode = event.detail.value;
    if (this.viewMode === 'map') {
      // Give DOM time to render the map container
      setTimeout(() => this.initMap(), 150);
    }
  }

  // ─── Leaflet Map ──────────────────────────────────────────────────────────

  initMap() {
    const container = document.getElementById('map-container');
    if (!container) return;

    // If already initialized, just refresh size and markers
    if (this.map) {
      this.map.invalidateSize();
      this.refreshMapMarkers();
      return;
    }

    const center: L.LatLngTuple =
      this.userLat !== null && this.userLng !== null
        ? [this.userLat, this.userLng]
        : [20.5937, 78.9629]; // Centre of India fallback

    this.map = L.map('map-container', { zoomControl: true }).setView(center, 12);

    // OpenStreetMap tiles — free, no API key
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://openstreetmap.org">OpenStreetMap</a>',
      maxZoom: 19
    }).addTo(this.map);

    // Blue pulsing dot for user's location
    if (this.userLat !== null && this.userLng !== null) {
      L.marker([this.userLat, this.userLng], {
        icon: L.divIcon({
          className: '',
          html: '<div class="user-location-marker"></div>',
          iconSize:   [20, 20],
          iconAnchor: [10, 10]
        })
      }).addTo(this.map).bindPopup('<b>You are here</b>');
    }

    this.refreshMapMarkers();
  }

  refreshMapMarkers() {
    if (!this.map) return;

    // Remove old shop layers (keep tile + user marker)
    this.map.eachLayer(layer => {
      if ((layer as any)._isShopMarker) {
        this.map!.removeLayer(layer);
      }
    });

    this.filteredShops.forEach(shop => {
      if (!shop.lat || !shop.lng) return;

      const escape = (v: unknown) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const initials = escape(this.getInitials(shop.name));

      const marker = L.marker([shop.lat, shop.lng], {
        icon: L.divIcon({
          className: '',
          html: `
            <div class="shop-map-pin">
              <span>${initials}</span>
            </div>
            <div class="shop-map-label">${escape(shop.name)}</div>
          `,
          iconSize:   [48, 60],
          iconAnchor: [24, 60]
        })
      });

      (marker as any)._isShopMarker = true;

      marker.bindPopup(`
        <div class="map-popup">
          <strong>${escape(shop.name)}</strong><br>
          ${escape(shop.city)} · ${escape(shop.pincode)}<br>
          ${shop.rating ? '⭐ ' + escape(shop.rating) : ''}
          <br><button class="popup-view-btn">View shop</button>
          ${shop.minPrice ? ' · From ₹' + escape(shop.minPrice) : ''}
        </div>
      `);

      marker.on('click', () => {
        marker.openPopup();
      });

      // Navigate on popup button click (handled via global click)
      marker.on('popupopen', () => {
        setTimeout(() => {
          const btn = marker.getPopup()?.getElement()?.querySelector('.popup-view-btn') as HTMLElement;
          if (btn) btn.onclick = () => this.goToShop(shop);
        }, 50);
      });

      marker.addTo(this.map!);
    });
  }

  // ─── Navigation ───────────────────────────────────────────────────────────

  shopSignIn() {
    localStorage.setItem('selectedRole','shop');
    this.navCtrl.navigateRoot('/login');
  }
  signIn() {
    localStorage.setItem('selectedRole','customer');
    this.navCtrl.navigateRoot('/login');
  }
  goToShop(shop:ShopModel, item?:ShopItem, event?:Event) {
    event?.stopPropagation();
    if (this.features.viewingHistory) {
      this.recent=[shop.id!,...this.recent.filter(id=>id!==shop.id)].slice(0,20);
      localStorage.setItem('recent:'+this.scope,JSON.stringify(this.recent));
    }
    const path=item ? '/customer/item-detail/'+shop.id+'/'+item.id : '/customer/shop/'+shop.id;
    const source = this.searchQuery || this.type ? 'search' : this.shelf || this.viewMode;
    this.navCtrl.navigateForward(path+'?utm_source='+source);
  }



  async logout() {
    await this.authService.logout();
    this.navCtrl.navigateRoot('/role-select');
  }

  // ─── Pull-to-refresh ──────────────────────────────────────────────────────

  doRefresh(event: any) {
    this.loadShops();
    setTimeout(() => event.target.complete(), 1500);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  getInitials(name: string): string {
    return (name || '??')
      .split(' ')
      .map(w => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }

  formatDistance(km: number | undefined): string {
    if (km === undefined || km === null) return '';
    return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
  }

  async showToast(message: string, color = 'danger') {
    const t = await this.toastCtrl.create({ message, duration: 3000, position: 'top', color });
    t.present();
  }
}
