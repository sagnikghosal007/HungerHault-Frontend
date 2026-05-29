import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/landing/landing.component').then(m => m.LandingComponent) },
  { path: 'login', loadComponent: () => import('./auth/login/login.component').then(m => m.LoginComponent) },
  { path: 'register', loadComponent: () => import('./auth/register/register.component').then(m => m.RegisterComponent) },

  {
    path: 'customer',
    canActivate: [roleGuard(['CUSTOMER'])],
    children: [
      { path: 'home', loadComponent: () => import('./customer/home/home.component').then(m => m.HomeComponent) },
      { path: 'restaurants', loadComponent: () => import('./customer/restaurant-listing/restaurant-listing.component').then(m => m.RestaurantListingComponent) },
      { path: 'restaurants/:id', loadComponent: () => import('./customer/restaurant-details/restaurant-details.component').then(m => m.RestaurantDetailsComponent) },
      { path: 'cart', loadComponent: () => import('./customer/cart/cart.component').then(m => m.CartComponent) },
      { path: 'checkout', loadComponent: () => import('./customer/checkout/checkout.component').then(m => m.CheckoutComponent) },
      { path: 'payment/:orderId', loadComponent: () => import('./customer/payment/payment.component').then(m => m.PaymentComponent) },
      { path: 'track/:orderId', loadComponent: () => import('./customer/order-tracking/order-tracking.component').then(m => m.OrderTrackingComponent) },
      { path: 'orders', loadComponent: () => import('./customer/order-history/order-history.component').then(m => m.OrderHistoryComponent) },
      { path: 'profile', loadComponent: () => import('./customer/profile/profile.component').then(m => m.ProfileComponent) },
      { path: '', redirectTo: 'home', pathMatch: 'full' }
    ]
  },

  {
    path: 'restaurant',
    canActivate: [roleGuard(['RESTAURANT_OWNER'])],
    children: [
      { path: 'dashboard', loadComponent: () => import('./restaurant/dashboard/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'menu', loadComponent: () => import('./restaurant/menu-management/menu-management.component').then(m => m.MenuManagementComponent) },
      { path: 'orders', loadComponent: () => import('./restaurant/order-management/order-management.component').then(m => m.OrderManagementComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },

  {
    path: 'delivery',
    canActivate: [roleGuard(['DELIVERY_AGENT'])],
    children: [
      { path: 'orders', loadComponent: () => import('./delivery/assigned-orders/assigned-orders.component').then(m => m.AssignedOrdersComponent) },
      { path: 'otp/:orderId', loadComponent: () => import('./delivery/otp-verification/otp-verification.component').then(m => m.OtpVerificationComponent) },
      { path: 'earnings', loadComponent: () => import('./delivery/earnings/earnings.component').then(m => m.EarningsComponent) },
      { path: '', redirectTo: 'orders', pathMatch: 'full' }
    ]
  },

  {
    path: 'admin',
    canActivate: [roleGuard(['ADMIN'])],
    children: [
      { path: 'dashboard', loadComponent: () => import('./admin/dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent) },
      { path: 'users', loadComponent: () => import('./admin/user-management/user-management.component').then(m => m.UserManagementComponent) },
      { path: 'restaurants', loadComponent: () => import('./admin/restaurant-approval/restaurant-approval.component').then(m => m.RestaurantApprovalComponent) },
      { path: 'orders', loadComponent: () => import('./admin/order-management/admin-orders.component').then(m => m.AdminOrdersComponent) },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },

  { path: '**', redirectTo: '' }
];
