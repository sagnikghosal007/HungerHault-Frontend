import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { PaymentService } from '../../core/services/payment.service';
import { OrderService } from '../../core/services/order.service';
import { OrderResponse } from '../../core/models/order.model';

@Component({
  selector: 'app-payment',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './payment.component.html',
  styleUrl: './payment.component.css'
})
export class PaymentComponent implements OnInit {
  private route          = inject(ActivatedRoute);
  private router         = inject(Router);
  private paymentService = inject(PaymentService);
  private orderService   = inject(OrderService);

  loading    = signal(false);
  success    = signal(false);
  successMsg = signal('');
  error      = signal('');
  order      = signal<OrderResponse | null>(null);

  // Payment method selection — values match backend PaymentMethod enum
  selectedMethod = signal('CREDIT_CARD');

  paymentMethods = [
    { id: 'CREDIT_CARD',      label: 'Credit / Debit Card', icon: '💳', desc: 'Visa, Mastercard, Rupay' },
    { id: 'CASH_ON_DELIVERY', label: 'Cash on Delivery',    icon: '💵', desc: 'Pay when order arrives · No extra charges' },
  ];

  // Card form fields
  cardNumber  = signal('');
  cardExpiry  = signal('');
  cardCvv     = signal('');
  cardName    = signal('');
  cardError   = signal('');

  // Hint panel visibility
  showHint = signal(true);

  ngOnInit() {
    const orderId = Number(this.route.snapshot.paramMap.get('orderId'));
    this.orderService.getOrderById(orderId).subscribe({
      next: (o) => this.order.set(o),
      error: () => this.error.set('Failed to load order details')
    });
  }

  // ── Card number formatter: 4-digit groups ───────────────────────────────
  onCardNumberInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').substring(0, 16);
    const formatted = digits.replace(/(.{4})/g, '$1 ').trim();
    this.cardNumber.set(formatted);
    input.value = formatted;
  }

  // ── Expiry formatter: MM/YY ──────────────────────────────────────────────
  onExpiryInput(event: Event) {
    const input = event.target as HTMLInputElement;
    let digits = input.value.replace(/\D/g, '').substring(0, 4);
    if (digits.length > 2) digits = digits.substring(0, 2) + '/' + digits.substring(2);
    this.cardExpiry.set(digits);
    input.value = digits;
  }

  // ── CVV ──────────────────────────────────────────────────────────────────
  onCvvInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').substring(0, 4);
    this.cardCvv.set(digits);
    input.value = digits;
  }

  // ── Use test card hint ───────────────────────────────────────────────────
  fillTestCard() {
    this.cardNumber.set('4242 4242 4242 4242');
    this.cardExpiry.set('12/26');
    this.cardCvv.set('123');
    this.cardName.set('Test User');
    this.cardError.set('');
    this.showHint.set(false);
  }

  // ── Pay button ───────────────────────────────────────────────────────────
  pay() {
    const order = this.order();
    if (!order) return;
    this.cardError.set('');

    if (this.selectedMethod() === 'CASH_ON_DELIVERY') {
      this.loading.set(true);
      this.callPaymentApi(order, 'CASH_ON_DELIVERY');
      return;
    }

    // Validate card fields
    const num = this.cardNumber().replace(/\s/g, '');
    if (num.length < 13 || num.length > 19) {
      this.cardError.set('Enter a valid card number (13–19 digits).');
      return;
    }
    if (!/^\d{2}\/\d{2}$/.test(this.cardExpiry())) {
      this.cardError.set('Enter expiry as MM/YY.');
      return;
    }
    if (this.cardCvv().length < 3) {
      this.cardError.set('Enter a valid CVV (3–4 digits).');
      return;
    }
    if (!this.cardName().trim()) {
      this.cardError.set('Enter the name on card.');
      return;
    }

    this.loading.set(true);
    this.callPaymentApi(order, 'CREDIT_CARD');
  }

  private callPaymentApi(order: OrderResponse, method: string) {
    this.paymentService.createPayment({
      orderId:       order.orderId,
      amount:        order.totalAmount,
      paymentMethod: method
    }).subscribe({
      next: () => {
        this.loading.set(false);
        this.success.set(true);
        this.successMsg.set(
          method === 'CASH_ON_DELIVERY'
            ? `Order confirmed! Pay ₹${order.totalAmount} on delivery.`
            : `Payment of ₹${order.totalAmount} successful! Redirecting…`
        );
        setTimeout(() => this.router.navigate(['/customer/track', order.orderId]), 2000);
      },
      error: (err) => {
        this.loading.set(false);
        const msg = err?.error?.message || err?.message || 'Payment failed. Please try again.';
        if (method === 'CASH_ON_DELIVERY') {
          this.error.set(msg);
        } else {
          this.cardError.set(msg);
        }
      }
    });
  }
}
