import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { CustomerService } from '../../core/services/customer.service';
import { MenuService } from '../../core/services/menu.service';
import { OrderService } from '../../core/services/order.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { CustomerProfileResponse } from '../../core/models/customer.model';
import { MenuResponseDTO } from '../../core/models/menu.model';
import { OrderResponse } from '../../core/models/order.model';
import { catchError, forkJoin, of } from 'rxjs';

export interface RestaurantSummary {
  restaurantId: number;
  menus: MenuResponseDTO[];
  orders: OrderResponse[];
  owner?: CustomerProfileResponse;
  expanded: boolean;
  activeTab: 'menu' | 'orders';
}

@Component({
  selector: 'app-restaurant-approval',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './restaurant-approval.component.html',
  styleUrl: './restaurant-approval.component.css'
})
export class RestaurantApprovalComponent implements OnInit {
  private customerService = inject(CustomerService);
  private menuService     = inject(MenuService);
  private orderService    = inject(OrderService);
  private deliveryService = inject(DeliveryService);

  restaurants = signal<RestaurantSummary[]>([]);
  agents      = signal<CustomerProfileResponse[]>([]);
  loading     = signal(true);
  error       = signal('');
  success     = signal('');
  searchQuery = '';

  // per-order assignment state
  assigningMap: Record<number, string> = {};
  etaMap:       Record<number, string> = {};

  get filteredRestaurants() {
    const q = this.searchQuery.toLowerCase().trim();
    if (!q) return this.restaurants();
    return this.restaurants().filter(r =>
      String(r.restaurantId).includes(q) ||
      r.owner?.name.toLowerCase().includes(q) ||
      r.owner?.email.toLowerCase().includes(q) ||
      r.menus.some(m => m.name.toLowerCase().includes(q) || m.cuisineType.toLowerCase().includes(q))
    );
  }

  preparingOrders(r: RestaurantSummary) {
    return r.orders.filter(o => o.status === 'PREPARING');
  }

  ngOnInit() {
    forkJoin({
      menus:     this.menuService.filterMenu({}).pipe(catchError(() => of([] as MenuResponseDTO[]))),
      customers: this.customerService.getAllCustomers().pipe(catchError(() => of([] as CustomerProfileResponse[]))),
      orders:    this.orderService.getAllOrdersAdmin().pipe(catchError(() => of([] as OrderResponse[])))
    }).subscribe(({ menus, customers, orders }) => {

      // Separate owners & agents
      const owners  = customers.filter(c => c.role === 'RESTAURANT_OWNER');
      const agents  = customers.filter(c => c.role === 'DELIVERY_AGENT');
      this.agents.set(agents);

      // Group menus by restaurantId
      const menuMap: Record<number, MenuResponseDTO[]> = {};
      menus.forEach(m => {
        if (!menuMap[m.restaurantId]) menuMap[m.restaurantId] = [];
        menuMap[m.restaurantId].push(m);
      });

      // Group orders by restaurantId
      const orderMap: Record<number, OrderResponse[]> = {};
      orders.forEach(o => {
        if (!orderMap[o.restaurantId]) orderMap[o.restaurantId] = [];
        orderMap[o.restaurantId].push(o);
      });

      // Union of all restaurant IDs (from menus or orders)
      const allIds = new Set([
        ...Object.keys(menuMap).map(Number),
        ...Object.keys(orderMap).map(Number)
      ]);

      const summaries: RestaurantSummary[] = Array.from(allIds).map(rid => {
        const owner = owners.find(o => (o as any).restaurantId === rid);
        return {
          restaurantId: rid,
          menus:   menuMap[rid]  || [],
          orders:  orderMap[rid] || [],
          owner,
          expanded:  false,
          activeTab: 'menu'
        };
      });

      summaries.sort((a, b) => a.restaurantId - b.restaurantId);
      this.restaurants.set(summaries);
      this.loading.set(false);
    });
  }

  toggle(r: RestaurantSummary) {
    this.restaurants.update(list =>
      list.map(x => x.restaurantId === r.restaurantId
        ? { ...x, expanded: !x.expanded }
        : x)
    );
  }

  setTab(r: RestaurantSummary, tab: 'menu' | 'orders') {
    this.restaurants.update(list =>
      list.map(x => x.restaurantId === r.restaurantId
        ? { ...x, activeTab: tab, expanded: true }
        : x)
    );
  }

  assignAgent(order: OrderResponse) {
    const agentId = this.assigningMap[order.orderId];
    if (!agentId) return;
    this.error.set('');

    let etaIso: string;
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
      this.error.set(err.error?.message || err.error?.error || 'Failed to assign agent.');
      return of(null);
    })).subscribe(delivery => {
      if (delivery) {
        this.success.set(`✅ Agent assigned to Order #${order.orderId}`);
        delete this.assigningMap[order.orderId];
        delete this.etaMap[order.orderId];
        setTimeout(() => this.success.set(''), 4000);
        this.refreshOrders();
      }
    });
  }

  private refreshOrders() {
    this.orderService.getAllOrdersAdmin()
      .pipe(catchError(() => of(null)))
      .subscribe(orders => {
        if (!orders) return;
        const orderMap: Record<number, OrderResponse[]> = {};
        orders.forEach(o => {
          if (!orderMap[o.restaurantId]) orderMap[o.restaurantId] = [];
          orderMap[o.restaurantId].push(o);
        });
        this.restaurants.update(list =>
          list.map(r => ({ ...r, orders: orderMap[r.restaurantId] || [] }))
        );
      });
  }

  vegCount(r: RestaurantSummary)      { return r.menus.filter(m => (m.veg ?? m.isVeg)).length; }
  nonVegCount(r: RestaurantSummary)   { return r.menus.filter(m => !(m.veg ?? m.isVeg)).length; }
  availableCount(r: RestaurantSummary){ return r.menus.filter(m => m.available).length; }

  statusClass(s: string): string {
    const m: Record<string, string> = {
      PENDING: 'warning', ACCEPTED: 'primary',
      PREPARING: 'accent', PREPARED: 'info', DELIVERED: 'success', CANCELLED: 'error'
    };
    return m[s] || 'secondary';
  }
}
