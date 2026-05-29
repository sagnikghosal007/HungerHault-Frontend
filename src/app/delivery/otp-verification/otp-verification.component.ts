import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { DeliveryService } from '../../core/services/delivery.service';
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-otp-verification',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './otp-verification.component.html',
  styleUrl: './otp-verification.component.css'
})
export class OtpVerificationComponent implements OnInit {
  private route           = inject(ActivatedRoute);
  private router          = inject(Router);
  private deliveryService = inject(DeliveryService);

  orderId  = signal(0);
  otpCode  = '';
  loading  = signal(false);
  error    = signal('');
  success  = signal(false);

  ngOnInit() {
    this.orderId.set(Number(this.route.snapshot.paramMap.get('orderId')));
  }

  /**
   * The OTP was auto-generated and sent to the customer when the admin assigned
   * this delivery agent. The agent asks the customer for their OTP, enters it here,
   * and this call marks the delivery + order as DELIVERED.
   */
  verifyAndDeliver() {
    const otp = this.otpCode.trim();
    if (!otp) { this.error.set('Please enter the 6-digit OTP from the customer.'); return; }
    if (otp.length !== 6) { this.error.set('OTP must be exactly 6 digits.'); return; }

    this.error.set('');
    this.loading.set(true);

    // PUT /api/delivery/{orderId}/status  { status: 'DELIVERED', otp: '123456' }
    // Backend validates OTP and marks both delivery + order as DELIVERED
    this.deliveryService.updateStatus(this.orderId(), { status: 'DELIVERED', otp })
      .pipe(catchError(err => {
        const msg = err.error?.message || err.error?.error || 'OTP verification failed. Please check the code and try again.';
        this.error.set(msg);
        this.loading.set(false);
        return of(null);
      }))
      .subscribe(result => {
        if (result) {
          this.success.set(true);
          setTimeout(() => this.router.navigate(['/delivery/orders']), 2500);
        }
      });
  }
}
