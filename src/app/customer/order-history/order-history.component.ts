import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { OrderService } from '../../core/services/order.service';
import { NotificationService } from '../../core/services/notification.service';
import { OrderResponse } from '../../core/models/order.model';
import { catchError, of, interval, Subscription, switchMap } from 'rxjs';

@Component({
  selector: 'app-order-history',
  standalone: true,
  imports: [RouterLink, CommonModule, NavbarComponent, StarRatingComponent],
  templateUrl: './order-history.component.html',
  styleUrl: './order-history.component.css'
})
export class OrderHistoryComponent implements OnInit, OnDestroy {
  private orderService = inject(OrderService);
  private ns           = inject(NotificationService);

  orders  = signal<OrderResponse[]>([]);
  loading = signal(true);

  // Track last known statuses to detect changes for notifications
  private lastStatusMap: Record<number, string> = {};
  private pollSub?: Subscription;

  // Per-order pending rating (before submit)
  pendingRatings: Record<number, number> = {};
  submittedRatings: Record<number, boolean> = {};

  ngOnInit() {
    this.loadOrders();

    // Poll every 15s to detect status changes and fire notifications
    this.pollSub = interval(15000).pipe(
      switchMap(() => this.orderService.getMyOrders().pipe(catchError(() => of(null))))
    ).subscribe(orders => {
      if (!orders) return;
      orders.forEach(order => {
        const prev = this.lastStatusMap[order.orderId];
        if (prev && prev !== order.status) {
          this.notifyStatusChange(order.orderId, prev, order.status);
        }
        this.lastStatusMap[order.orderId] = order.status;
      });
      this.orders.set(orders);
    });
  }

  private loadOrders() {
    this.orderService.getMyOrders().subscribe({
      next: (o) => {
        this.orders.set(o);
        // Build initial status map (no notifications on first load)
        o.forEach(order => { this.lastStatusMap[order.orderId] = order.status; });
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  private notifyStatusChange(orderId: number, from: string, to: string) {
    const msgs: Record<string, string> = {
      ACCEPTED:  `✓ Order #${orderId} accepted by restaurant!`,
      PREPARING: `👨‍🍳 Order #${orderId} is being prepared!`,
      DELIVERED: `🎉 Order #${orderId} delivered! Please rate your experience.`,
      CANCELLED: `❌ Order #${orderId} was cancelled.`,
    };
    const msg = msgs[to] || `Order #${orderId} status: ${to}`;
    const type = to === 'DELIVERED' ? 'success' : to === 'CANCELLED' ? 'error' : 'info';
    this.ns.show(msg, type, 7000);
  }

  submitRating(order: OrderResponse) {
    const rating = this.pendingRatings[order.orderId];
    if (!rating) return;
    this.orderService.rateOrder(order.orderId, rating)
      .pipe(catchError(() => of(null)))
      .subscribe(updated => {
        if (updated) {
          this.submittedRatings[order.orderId] = true;
          this.orders.update(list =>
            list.map(o => o.orderId === order.orderId ? { ...o, rating } : o)
          );
          this.ns.success(`Thanks for rating Order #${order.orderId}! ⭐`.repeat(rating > 3 ? 1 : 1));
        }
      });
  }

  statusClass(status: string) {
    const map: Record<string, string> = {
      DELIVERED: 'success', CANCELLED: 'error',
      PENDING: 'warning',   ACCEPTED: 'primary',
      PREPARING: 'accent', PREPARED: 'info',
    };
    return map[status] || 'secondary';
  }

  ngOnDestroy() { this.pollSub?.unsubscribe(); }
}
