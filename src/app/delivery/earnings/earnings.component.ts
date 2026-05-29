import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { DeliveryService } from '../../core/services/delivery.service';
import { OrderService } from '../../core/services/order.service';
import { DeliveryResponse } from '../../core/models/delivery.model';
import { OrderResponse } from '../../core/models/order.model';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

export interface DeliveryRecord {
  delivery: DeliveryResponse;
  order:    OrderResponse | null;
}

@Component({
  selector: 'app-earnings',
  standalone: true,
  imports: [CommonModule, NavbarComponent, StarRatingComponent],
  templateUrl: './earnings.component.html',
  styleUrl: './earnings.component.css'
})
export class EarningsComponent implements OnInit {
  private deliveryService = inject(DeliveryService);
  private orderService    = inject(OrderService);

  records  = signal<DeliveryRecord[]>([]);
  loading  = signal(true);
  error    = signal('');

  private agentId = localStorage.getItem('customerId') || '';

  // ── Computed stats ───────────────────────────────────────────────────────────
  deliveredRecords = computed(() =>
    this.records().filter(r => r.delivery.status === 'DELIVERED')
  );

  totalDeliveries = computed(() => this.deliveredRecords().length);

  totalEarnings = computed(() =>
    this.deliveredRecords().reduce((sum, r) => sum + (r.order?.deliveryCharge ?? 30), 0)
  );

  avgPerDelivery = computed(() =>
    this.totalDeliveries() > 0
      ? Math.round(this.totalEarnings() / this.totalDeliveries())
      : 0
  );

  ratedDeliveries = computed(() =>
    this.deliveredRecords().filter(r => r.order?.rating && r.order.rating > 0)
  );

  avgRating = computed(() => {
    const rated = this.ratedDeliveries();
    if (rated.length === 0) return 0;
    const sum = rated.reduce((s, r) => s + (r.order?.rating ?? 0), 0);
    return Math.round((sum / rated.length) * 10) / 10; // 1 decimal place
  });

  // ── Helpers ──────────────────────────────────────────────────────────────────
  stars(n: number): number[] {
    return [1, 2, 3, 4, 5];
  }

  ratingLabel(rating: number | undefined): string {
    if (!rating) return 'Not rated';
    const labels: Record<number, string> = {
      1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Great', 5: 'Excellent'
    };
    return labels[rating] ?? '';
  }

  ngOnInit() {
    if (!this.agentId) {
      this.error.set('Agent ID not found. Please log in again.');
      this.loading.set(false);
      return;
    }

    // Step 1: Get all deliveries assigned to this agent
    this.deliveryService.getDeliveriesByAgent(this.agentId)
      .pipe(catchError(err => {
        this.error.set('Could not load delivery history. Make sure the Delivery Service is running.');
        this.loading.set(false);
        return of([]);
      }))
      .subscribe(deliveries => {
        if (deliveries.length === 0) {
          this.records.set([]);
          this.loading.set(false);
          return;
        }

        // Step 2: Fetch each order in parallel to get rating + amount details
        const orderFetches = deliveries.map(d =>
          this.orderService.getOrderById(d.orderId)
            .pipe(catchError(() => of(null)))
        );

        forkJoin(orderFetches).subscribe(orders => {
          const combined: DeliveryRecord[] = deliveries.map((d, i) => ({
            delivery: d,
            order:    orders[i]
          }));
          this.records.set(combined);
          this.loading.set(false);
        });
      });
  }
}
