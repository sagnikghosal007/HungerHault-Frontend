import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { CustomerService } from '../../core/services/customer.service';
import { OrderService } from '../../core/services/order.service';
import { CustomerProfileResponse } from '../../core/models/customer.model';
import { OrderResponse } from '../../core/models/order.model';
import { catchError, forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [RouterLink, CommonModule, NavbarComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css'
})
export class AdminDashboardComponent implements OnInit {
  private customerService = inject(CustomerService);
  private orderService    = inject(OrderService);

  customers  = signal<CustomerProfileResponse[]>([]);
  orders     = signal<OrderResponse[]>([]);
  loading    = signal(true);
  error      = signal('');

  // User stats
  get totalUsers()         { return this.customers().length; }
  get deliveryAgents()     { return this.customers().filter(c => c.role === 'DELIVERY_AGENT').length; }
  get restaurantOwners()   { return this.customers().filter(c => c.role === 'RESTAURANT_OWNER').length; }
  get activeCustomers()    { return this.customers().filter(c => c.role === 'CUSTOMER' && c.active).length; }
  get recentUsers()        { return this.customers().slice(0, 8); }
  get restaurantOwnersList() { return this.customers().filter(c => c.role === 'RESTAURANT_OWNER'); }

  // Order stats
  get totalOrders()       { return this.orders().length; }
  get pendingOrders()     { return this.orders().filter(o => o.status === 'PENDING').length; }
  get activeOrders()      { return this.orders().filter(o => ['ACCEPTED','PREPARING'].includes(o.status)).length; }
  get deliveredOrders()   { return this.orders().filter(o => o.status === 'DELIVERED').length; }
  get cancelledOrders()   { return this.orders().filter(o => o.status === 'CANCELLED').length; }
  get recentOrders()      { return [...this.orders()].reverse().slice(0, 6); }

  ngOnInit() {
    forkJoin({
      customers: this.customerService.getAllCustomers().pipe(catchError(() => { this.error.set('Could not load users.'); return of([]); })),
      orders:    this.orderService.getAllOrdersAdmin().pipe(catchError(() => of([])))
    }).subscribe(({ customers, orders }) => {
      this.customers.set(customers);
      this.orders.set(orders);
      this.loading.set(false);
    });
  }

  statusClass(active: boolean) { return active ? 'success' : 'error'; }

  roleClass(role: string) {
    const m: Record<string, string> = { CUSTOMER: 'primary', RESTAURANT_OWNER: 'warning', DELIVERY_AGENT: 'secondary', ADMIN: 'error' };
    return m[role] || 'secondary';
  }

  orderStatusClass(s: string) {
    const m: Record<string, string> = {
      PENDING: 'warning', ACCEPTED: 'primary',
      PREPARING: 'accent', PREPARED: 'info', DELIVERED: 'success', CANCELLED: 'error'
    };
    return m[s] || 'secondary';
  }
}
