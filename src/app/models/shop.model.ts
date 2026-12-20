export interface ShopModel {
  id?: string;
  reviewState?: string;
  reason?: string;
  uid: string;          // Firebase Auth UID of the shop owner
  hours?: string;
  deliveryKm?: number;
  name: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  locality?: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  rating: number;
  reviewCount: number;
  totalOrders: number;
  isActive: boolean;
  imageUrl?: string;
  tags: string[];       // e.g. ['spring', 'foam', 'coir', 'custom']
  minPrice: number;
  maxPrice: number;
  createdAt: Date;
  distance?: number;    // Calculated client-side in km
}
