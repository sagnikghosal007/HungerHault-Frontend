import { Component, inject, signal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { CustomerService } from '../../core/services/customer.service';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, NavbarComponent],
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.css'
})
export class CheckoutComponent implements OnInit {
  private fb = inject(FormBuilder);
  private cart = inject(CartService);
  private orderService = inject(OrderService);
  private customerService = inject(CustomerService);
  private router = inject(Router);

  loading = signal(false);
  error = signal('');
  cart$ = this.cart;

  form = this.fb.group({
    deliveryAddress: ['', Validators.required],
    pincode: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
  });

  ngOnInit() {
    if (this.cart.cartItems().length === 0) { this.router.navigate(['/customer/cart']); return; }
    this.customerService.getMyProfile().subscribe({
      next: (p) => this.form.patchValue({ deliveryAddress: p.address, pincode: p.pincode }),
      error: () => {} // non-critical
    });
  }

  placeOrder() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true);
    this.error.set('');

    const customerId  = localStorage.getItem('customerId') || '';
    const restaurantId = this.cart.restaurantId()!;
    const cartItems   = this.cart.cartItems();
    const isFirstOrder = !localStorage.getItem('hasPlacedOrder');

    // Step 1: sync client-side cart to backend cart API
    // Step 2: place order using the returned cartId
    this.orderService.syncCartAndGetId(customerId, restaurantId, cartItems).subscribe({
      next: (backendCart) => {
        this.orderService.placeOrder(backendCart.cartId, isFirstOrder).subscribe({
          next: (order) => {
            this.cart.clearCart();
            localStorage.removeItem('foodexpress_coupon'); // clear persisted coupon
            localStorage.setItem('hasPlacedOrder', 'true');
            this.router.navigate(['/customer/payment', order.orderId]);
          },
          error: (err) => {
            this.loading.set(false);
            this.error.set(err.error?.message || 'Failed to place order. Please try again.');
          }
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message || 'Failed to prepare cart. Please try again.');
      }
    });
  }
}
