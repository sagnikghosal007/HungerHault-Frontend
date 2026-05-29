import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { OrderService } from '../../core/services/order.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { CustomerService } from '../../core/services/customer.service';
import { OrderResponse } from '../../core/models/order.model';
import { CustomerProfileResponse } from '../../core/models/customer.model';
import { catchError, forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './admin-orders.component.html',
  styleUrl: './admin-orders.component.css'
})
export class AdminOrdersComponent implements OnInit {
  private orderService    = inject(OrderService);
  private deliveryService = inject(DeliveryService);
  private customerService = inject(CustomerService);

  orders          = signal<OrderResponse[]>([]);
  agents          = signal<CustomerProfileResponse[]>([]);
  customerNameMap  = signal<Record<string, string>>({});    // customerId → name
  deliveryStatusMap = signal<Record<number, string>>({});   // orderId → delivery status
  loading         = signal(true);
  activeFilter    = signal('ALL');
  error           = signal('');
  success         = signal('');

  // Per-order assignment dropdowns
  assigningMap: Record<number, string> = {};   // orderId → selected agentId
  etaMap:       Record<number, string> = {};   // orderId → datetime-local string

  /** Resolve a customerId to a display name */
  customerName(customerId: string): string {
    return this.customerNameMap()[customerId] || customerId.slice(0, 8) + '…';
  }

  /** True if a delivery agent is already assigned to this order */
  isAgentAssigned(orderId: number): boolean {
    return !!this.deliveryStatusMap()[orderId];
  }

  /** Human-readable delivery status label */
  deliveryStatusLabel(orderId: number): string {
    const s = this.deliveryStatusMap()[orderId];
    const labels: Record<string, string> = {
      ASSIGNED:         '🚴 Agent Assigned',
      PICKED_UP:        '📦 Picked Up',
      OUT_FOR_DELIVERY: '🛵 Out for Delivery',
      DELIVERED:        '✅ Delivered',
    };
    return labels[s] || s;
  }

  readonly tabFilters = [
    { key: 'ALL',       label: 'All' },
    { key: 'PENDING',   label: '⏳ Pending' },
    { key: 'ACCEPTED',  label: '✓ Accepted' },
    { key: 'PREPARING', label: '👨‍🍳 Preparing' },
    { key: 'DELIVERED', label: '✅ Delivered' },
    { key: 'CANCELLED', label: '❌ Cancelled' },
  ];

  get filteredOrders(): OrderResponse[] {
    const f = this.activeFilter();
    if (f === 'ALL') return this.orders();
    return this.orders().filter(o => o.status === f);
  }

  tabCount(key: string): number {
    if (key === 'ALL') return this.orders().length;
    return this.orders().filter(o => o.status === key).length;
  }

  ngOnInit() {
    // Load orders and all customers in parallel.
    // Delivery agents are derived by filtering customers — avoids a separate
    // /internal/ endpoint call that can silently fail on direct navigation.
    forkJoin({
      orders:    this.orderService.getAllOrdersAdmin().pipe(catchError(() => of([]))),
      customers: this.customerService.getAllCustomers().pipe(catchError(() => of([]))),
    }).subscribe(({ orders, customers }) => {
      this.orders.set(orders);

      // Build customerId → name lookup map and extract delivery agents in one pass
      const nameMap: Record<string, string> = {};
      const agents: CustomerProfileResponse[] = [];
      for (const c of customers) {
        if (c.customerId) {
          nameMap[c.customerId] = c.name || c.email || c.customerId.slice(0, 8);
        }
        if (c.role === 'DELIVERY_AGENT' && c.active) {
          agents.push(c);
        }
      }
      this.customerNameMap.set(nameMap);
      this.agents.set(agents);

      if (orders.length === 0) {
        this.error.set('Could not load orders. Verify the backend is running.');
      }
      this.loading.set(false);

      // For PREPARING orders, try to fetch existing delivery status
      const preparingOrders = orders.filter(o => o.status === 'PREPARING');
      if (preparingOrders.length > 0) {
        this.fetchDeliveryStatuses(preparingOrders.map(o => o.orderId));
      }
    });
  }

  /** Batch-fetch delivery status for a list of orderIds */
  private fetchDeliveryStatuses(orderIds: number[]) {
    orderIds.forEach(orderId => {
      this.deliveryService.trackDelivery(orderId)
        .pipe(catchError(() => of(null)))
        .subscribe(delivery => {
          if (delivery) {
            this.deliveryStatusMap.update(m => ({ ...m, [orderId]: delivery.status }));
          }
        });
    });
  }

  /**
   * Admin assigns a delivery agent to a PREPARING order.
   * Flow: food is ready (PREPARING) → admin picks agent → POST /api/delivery
   * The order stays PREPARING; it moves to DELIVERED only after OTP verification.
   */
  assignAgent(order: OrderResponse) {
    const agentId = this.assigningMap[order.orderId];
    if (!agentId) return;
    this.error.set('');

    // Default ETA: 30 min from now
    let etaIso: string | null = null;
    const etaInput = this.etaMap[order.orderId];
    if (etaInput) {
      etaIso = new Date(etaInput).toISOString().slice(0, 19);
    } else {
      const d = new Date();
      d.setMinutes(d.getMinutes() + 30);
      etaIso = d.toISOString().slice(0, 19);
    }

    this.deliveryService.createDelivery({
      orderId: order.orderId,
      agentId,
      estimatedTimeOfArrival: etaIso
    }).pipe(catchError(err => {
      this.error.set(err.error?.message || err.error?.error || 'Failed to assign agent. Try again.');
      return of(null);
    })).subscribe(delivery => {
      if (delivery) {
        this.success.set(`✅ Agent assigned to Order #${order.orderId} — delivery agent will be notified.`);
        delete this.assigningMap[order.orderId];
        delete this.etaMap[order.orderId];
        // Immediately show "Agent Assigned" so the assign form hides
        this.deliveryStatusMap.update(m => ({ ...m, [order.orderId]: 'ASSIGNED' }));
        setTimeout(() => this.success.set(''), 4000);
        this.refreshOrders();
      }
    });
  }

  /** Admin manually updates order status (PENDING→ACCEPTED, ACCEPTED→PREPARING) */
  updateStatus(order: OrderResponse, status: string) {
    this.orderService.updateOrderStatus(order.orderId, status)
      .pipe(catchError(err => {
        this.error.set(err.error?.message || 'Failed to update status.');
        return of(null);
      }))
      .subscribe(updated => {
        if (updated) {
          this.orders.update(list =>
            list.map(o => o.orderId === order.orderId ? updated : o));
        }
      });
  }

  private refreshOrders() {
    this.orderService.getAllOrdersAdmin()
      .pipe(catchError(() => of(null)))
      .subscribe(orders => {
        if (orders) {
          this.orders.set(orders);
          const preparingOrders = orders.filter(o => o.status === 'PREPARING');
          if (preparingOrders.length > 0) {
            this.fetchDeliveryStatuses(preparingOrders.map(o => o.orderId));
          }
        }
      });
  }

  /**
   * Delivery agent assignment is only shown when order is PREPARING.
   * PENDING → ACCEPTED → PREPARING (food ready) → assign delivery agent
   */
  canAssign(status: string): boolean {
    return status === 'PREPARING';
  }

  getEta(order: OrderResponse): string {
    const map: Record<string, number> = {
      PENDING: 45, ACCEPTED: 35, PREPARING: 20, DELIVERED: 0, CANCELLED: 0
    };
    const mins = map[order.status] ?? 45;
    if (mins === 0) return order.status === 'DELIVERED' ? '✓ Delivered' : '—';
    return `~${mins} min`;
  }

  statusClass(s: string): string {
    const m: Record<string, string> = {
      PENDING: 'warning', ACCEPTED: 'primary',
      PREPARING: 'accent', PREPARED: 'info', DELIVERED: 'success', CANCELLED: 'error'
    };
    return m[s] || 'secondary';
  }
}
