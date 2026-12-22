import { environment } from '../environments/environment';
import { browse, requireRole } from './role.guard';
import { Routes } from '@angular/router';

function inboxRoutes(role:'customer'|'shop'): Routes {
  return ['','/:id'].map(suffix=>({
    path:role+'/inbox'+suffix, canMatch:[()=>!environment.production && ['demo-cottoncart','cottoncart-dev'].includes(environment.firebase.projectId)],
    canActivate:[requireRole(role)], loadComponent:()=>import('./inbox.page').then(m=>m.InboxPage)
  }));
}

export const routes: Routes = [
  {path:'admin',canMatch:[()=>['demo-cottoncart','cottoncart-dev'].includes(environment.firebase.projectId) && ['localhost','127.0.0.1','[::1]'].includes(location.hostname)],loadComponent:()=>import('./admin.page').then(m=>m.AdminPage)},
  ...inboxRoutes('customer'), ...inboxRoutes('shop'),
  // Default redirect
  { path: '', redirectTo: 'splash', pathMatch: 'full' },

  // Splash & Onboarding
  { path: 'splash',      loadComponent: () => import('./pages/splash/splash.page').then(m => m.SplashPage) },
  { path: 'role-select', loadComponent: () => import('./pages/role-select/role-select.page').then(m => m.RoleSelectPage) },

  // Auth
  { path: 'login',       loadComponent: () => import('./pages/auth/login/login.page').then(m => m.LoginPage) },
  { path: 'signup',      loadComponent: () => import('./pages/auth/signup/signup.page').then(m => m.SignupPage) },

  { path:'customer/enquiries', canActivate:[requireRole('customer')], loadComponent:()=>import('./pages/enquiries.page').then(m=>m.EnquiriesPage) },
  { path:'shop/leads', canActivate:[requireRole('shop')], data:{owner:true}, loadComponent:()=>import('./pages/enquiries.page').then(m=>m.EnquiriesPage) },
  // Customer pages
  { path: 'customer', canActivate: [browse],                      loadComponent: () => import('./pages/customer/home/home.page').then(m => m.HomePage) },
  { path: 'customer/shop/:id', canActivate: [browse],             loadComponent: () => import('./pages/customer/shop-detail/shop-detail.page').then(m => m.ShopDetailPage) },
  { path: 'customer/order-form/:shopId', canActivate: [requireRole('customer')],   loadComponent: () => import('./pages/customer/order-form/order-form.page').then(m => m.OrderFormPage) },
  { path: 'customer/my-orders', canActivate: [requireRole('customer')],            loadComponent: () => import('./pages/customer/my-orders/my-orders.page').then(m => m.MyOrdersPage) },
  { path: 'customer/profile', canActivate: [requireRole('customer')],              loadComponent: () => import('./pages/customer/profile/profile.page').then(m => m.ProfilePage) },

  // Shop Owner pages
  { path: 'shop/dashboard', canActivate: [requireRole('shop')], loadComponent: () => import('./pages/shop/dashboard/dashboard.page').then(m => m.DashboardPage) },
  { path: 'shop/orders', canActivate: [requireRole('shop')],    loadComponent: () => import('./pages/shop/orders/orders.page').then(m => m.OrdersPage) },
  { path: 'shop/catalog', canActivate: [requireRole('shop')],   loadComponent: () => import('./pages/shop/catalog/catalog.page').then(m => m.CatalogPage) },
  { path: 'shop/item-form', canActivate: [requireRole('shop')], loadComponent: () => import('./pages/shop/item-form/item-form.page').then(m => m.ItemFormPage) },
  { path: 'shop/profile', canActivate: [requireRole('shop')],   loadComponent: () => import('./pages/shop/shop-profile/shop-profile.page').then(m => m.ShopProfilePage) },

  // Customer item detail
  { path: 'customer/item-detail/:shopId/:itemId', canActivate: [browse], loadComponent: () => import('./pages/customer/item-detail/item-detail.page').then(m => m.ItemDetailPage) },

  // Fallback
  { path: '**', redirectTo: 'splash' }
];
