import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { FoodCoverComponent } from '../../shared/components/food-cover/food-cover.component';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { catchError, of } from 'rxjs';

const COUPON_KEY = 'hungerhault_coupon';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule, NavbarComponent, FoodCoverComponent],
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.css'
})
export class CartComponent implements OnInit {
  cart         = inject(CartService);
  orderService = inject(OrderService);

  // Coupon state — restored from localStorage on init
  private savedCoupon = this.loadSavedCoupon();
  couponInput     = this.savedCoupon?.code ?? '';
  couponApplied   = signal(this.savedCoupon?.code ?? '');
  couponError     = signal('');
  discountAmount  = signal(this.savedCoupon?.discount ?? 0);

  
  isFirstOrder = signal(!localStorage.getItem('hasPlacedOrder'));

  // Available coupons (client-side)
  private readonly COUPONS: Record<string, { type: 'pct' | 'flat'; value: number; min: number; desc: string }> = {
    FIRST10: { type: 'pct',  value: 10,  min: 0,   desc: '10% off your first order' },
    SAVE20:  { type: 'pct',  value: 20,  min: 500, desc: '20% off on orders ₹500+' },
    FLAT50:  { type: 'flat', value: 50,  min: 200, desc: '₹50 flat off on orders ₹200+' },
    WELCOME: { type: 'pct',  value: 15,  min: 0,   desc: '15% welcome discount' },
  };

  ngOnInit() {
    // Verify first-time status with the backend — if any prior orders exist, revoke FIRST10
    this.orderService.getMyOrders()
      .pipe(catchError(() => of([])))
      .subscribe(orders => {
        const hasPriorOrders = orders.length > 0;
        if (hasPriorOrders) {
          this.isFirstOrder.set(false);
          localStorage.setItem('hasPlacedOrder', 'true');
          if (this.couponApplied() === 'FIRST10') {
            this.removeCoupon();
          }
        } else {
          this.isFirstOrder.set(true);
          localStorage.removeItem('hasPlacedOrder');
        }
      });
  }

  applyCoupon() {
    const code = this.couponInput.toUpperCase().trim();
    const coupon = this.COUPONS[code];
    const subtotal = this.cart.totalPrice();

    if (!coupon) {
      this.couponError.set('Invalid coupon code. Try SAVE20, FLAT50 or WELCOME.');
      this.discountAmount.set(0);
      this.couponApplied.set('');
      localStorage.removeItem(COUPON_KEY);
      return;
    }

    // FIRST10 is exclusively for first-time customers — verified against backend
    if (code === 'FIRST10' && !this.isFirstOrder()) {
      this.couponError.set('FIRST10 is for first-time customers only. You already have previous orders.');
      this.discountAmount.set(0);
      this.couponApplied.set('');
      localStorage.removeItem(COUPON_KEY);
      return;
    }

    if (subtotal < coupon.min) {
      this.couponError.set(`Minimum order ₹${coupon.min} required for ${code}.`);
      this.discountAmount.set(0);
      this.couponApplied.set('');
      localStorage.removeItem(COUPON_KEY);
      return;
    }

    const disc = coupon.type === 'pct'
      ? Math.round(subtotal * coupon.value / 100)
      : coupon.value;

    this.discountAmount.set(disc);
    this.couponApplied.set(code);
    this.couponError.set('');
    localStorage.setItem(COUPON_KEY, JSON.stringify({ code, discount: disc }));
  }

  removeCoupon() {
    this.couponInput = '';
    this.couponApplied.set('');
    this.couponError.set('');
    this.discountAmount.set(0);
    localStorage.removeItem(COUPON_KEY);
  }

  get subtotal()    { return this.cart.totalPrice(); }
  get deliveryFee() { return this.subtotal >= 500 ? 0 : 30; }
  get taxAmount()   { return Math.round(this.subtotal * 0.05); }
  get finalTotal()  { return this.subtotal + this.deliveryFee + this.taxAmount - this.discountAmount(); }

  private loadSavedCoupon(): { code: string; discount: number } | null {
    try {
      // Support both old and new key names
      const raw = localStorage.getItem(COUPON_KEY) || localStorage.getItem('foodexpress_coupon');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
}
