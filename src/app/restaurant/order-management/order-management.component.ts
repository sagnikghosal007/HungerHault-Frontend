import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { OrderService } from '../../core/services/order.service';
import { OrderResponse } from '../../core/models/order.model';
import { catchError, interval, of, Subscription, switchMap } from 'rxjs';

// ── Backend OrderStatus enum ──────────────────────────────────────────────────
// PENDING → ACCEPTED → PREPARING → DELIVERED  |  CANCELLED (terminal)
// Restaurant can: Accept/Decline PENDING, Start Preparing → PREPARING
// DELIVERED is handled exclusively by the delivery agent via OTP verification.
// Delete: permanently removes an order record

@Component({
  selector: 'app-order-management',
  standalone: true,
  imports: [CommonModule, NavbarComponent],
  templateUrl: './order-management.component.html',
  styleUrl: './order-management.component.css'
})
export class OrderManagementComponent implements OnInit, OnDestroy {
  private orderService = inject(OrderService);

  orders       = signal<OrderResponse[]>([]);
  loading      = signal(true);
  activeFilter = signal('ALL');
  error        = signal('');
  success      = signal('');
  private pollSub?: Subscription;

  readonly tabFilters = [
    { key: 'ALL',       label: 'All' },
    { key: 'NEW',       label: '🆕 New' },
    { key: 'ACCEPTED',  label: '✓ Accepted' },
    { key: 'PREPARING', label: '👨‍🍳 Preparing' },
    { key: 'PREPARED',  label: '🛵 Ready' },
    { key: 'DELIVERED', label: '✅ Delivered' },
    { key: 'CANCELLED', label: '✕ Cancelled' },
  ];

  get filteredOrders(): OrderResponse[] {
    const f = this.activeFilter();
    if (f === 'ALL') return this.orders();
    if (f === 'NEW') return this.orders().filter(o => o.status === 'PENDING');
    return this.orders().filter(o => o.status === f);
  }

  tabCount(key: string): number {
    if (key === 'ALL') return this.orders().length;
    if (key === 'NEW') return this.orders().filter(o => o.status === 'PENDING').length;
    return this.orders().filter(o => o.status === key).length;
  }

  get restaurantId(): number {
    return Number(localStorage.getItem('restaurantId') || '0');
  }

  ngOnInit() {
    if (this.restaurantId > 0) {
      this.loadOrders();
      // Poll every 15 s — new orders come in as PENDING
      this.pollSub = interval(15000).pipe(
        switchMap(() => this.orderService.getOrdersByRestaurant(this.restaurantId)
          .pipe(catchError(() => of(null))))
      ).subscribe(orders => { if (orders) this.orders.set(orders); });
    } else {
      this.error.set('No Restaurant ID found. Set it in the Dashboard or Menu Management page first.');
      this.loading.set(false);
    }
  }

  loadOrders() {
    this.orderService.getOrdersByRestaurant(this.restaurantId)
      .pipe(catchError(() => { this.error.set('Could not load orders.'); return of([]); }))
      .subscribe(orders => { this.orders.set(orders); this.loading.set(false); });
  }

  updateStatus(order: OrderResponse, status: string) {
    this.error.set('');
    this.orderService.updateOrderStatus(order.orderId, status)
      .pipe(catchError(err => {
        if (err.status === 500) {
          this.error.set(
            `Cannot update order #${order.orderId} to "${status}". ` +
            `The status "${status}" may not be configured in the database yet. ` +
            `Please run the SQL migration to add it to the orders status ENUM.`
          );
        } else if (err.status === 400) {
          this.error.set(err.error?.message || `Invalid status transition to "${status}".`);
        } else if (err.status === 401 || err.status === 403) {
          this.error.set('You are not authorised to perform this action.');
        } else {
          this.error.set(err.error?.message || `Failed to update order #${order.orderId} status.`);
        }
        return of(null);
      }))
      .subscribe(updated => {
        if (updated) {
          this.orders.update(list => list.map(o =>
            o.orderId === updated.orderId ? { ...updated, customerName: o.customerName } : o
          ));
          this.showSuccess(`Order #${updated.orderId} → ${updated.status}`);
        }
      });
  }

  deleteOrder(order: OrderResponse) {
    if (!confirm(`Delete order #${order.orderId} permanently? This cannot be undone.`)) return;
    this.orderService.deleteOrder(order.orderId)
      .pipe(catchError(err => {
        this.error.set(err.error?.message || 'Delete failed.');
        return of(null);
      }))
      .subscribe(() => {
        this.orders.update(list => list.filter(o => o.orderId !== order.orderId));
        this.showSuccess(`Order #${order.orderId} deleted.`);
      });
  }

  private showSuccess(msg: string) {
    this.error.set('');
    this.success.set(msg);
    setTimeout(() => this.success.set(''), 3000);
  }

  // ── Status transitions ───────────────────────────────────────────────────────
  // PENDING → ACCEPTED → PREPARING → PREPARED → DELIVERED
  // Restaurant handles up to PREPARED; delivery agent's OTP marks DELIVERED.
  nextStatus(current: string): string | null {
    const flow: Record<string, string> = {
      PENDING:   'ACCEPTED',
      ACCEPTED:  'PREPARING',
      PREPARING: 'PREPARED',
    };
    return flow[current] ?? null;
  }

  nextStatusLabel(current: string): string {
    const labels: Record<string, string> = {
      PENDING:   '✓ Accept Order',
      ACCEPTED:  '👨‍🍳 Mark Preparing',
      PREPARING: '✅ Mark Prepared',
    };
    return labels[current] ?? '';
  }

  nextStatusClass(current: string): string {
    const classes: Record<string, string> = {
      PENDING:   'btn-primary',
      ACCEPTED:  'btn-accent',
      PREPARING: 'btn-success',
    };
    return classes[current] ?? 'btn-primary';
  }

  isNewOrder(status: string): boolean { return status === 'PENDING'; }
  isTerminal(status: string): boolean {
    return status === 'DELIVERED' || status === 'CANCELLED' || status === 'PREPARED';
  }

  statusClass(status: string): string {
    const map: Record<string, string> = {
      PENDING: 'warning', ACCEPTED: 'primary',
      PREPARING: 'accent', PREPARED: 'info',
      DELIVERED: 'success', CANCELLED: 'error'
    };
    return map[status] || 'secondary';
  }

  ngOnDestroy() { this.pollSub?.unsubscribe(); }
}
