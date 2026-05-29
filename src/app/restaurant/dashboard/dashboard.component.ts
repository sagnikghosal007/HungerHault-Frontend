import { Component, inject, signal, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { MenuService } from '../../core/services/menu.service';
import { OrderService } from '../../core/services/order.service';
import { OrderResponse } from '../../core/models/order.model';
import { MenuResponseDTO } from '../../core/models/menu.model';
import { catchError, forkJoin, of } from 'rxjs';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, CommonModule, FormsModule, NavbarComponent],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  private orderService = inject(OrderService);
  private menuService  = inject(MenuService);

  restaurantId       = signal<number>(Number(localStorage.getItem('restaurantId') || '0'));
  restaurantIdInput  = String(this.restaurantId() || '');
  showIdPrompt       = signal(this.restaurantId() === 0);

  recentOrders = signal<OrderResponse[]>([]);
  menuItems    = signal<MenuResponseDTO[]>([]);
  loading      = signal(true);
  error        = signal('');

  get totalRevenue() {
    return this.recentOrders()
      .filter(o => o.status === 'DELIVERED')
      .reduce((s, o) => s + o.totalAmount, 0);
  }

  get pendingCount() {
    return this.recentOrders().filter(o => o.status === 'PENDING').length;
  }

  get activeCount() {
    return this.recentOrders().filter(o =>
      ['PENDING','ACCEPTED','PREPARING'].includes(o.status)
    ).length;
  }

  ngOnInit() {
    if (this.restaurantId() > 0) {
      this.loadData();
    } else {
      this.loading.set(false);
    }
  }

  saveRestaurantId() {
    const id = Number(this.restaurantIdInput);
    if (!id || id <= 0) { this.error.set('Enter a valid Restaurant ID'); return; }
    localStorage.setItem('restaurantId', String(id));
    this.restaurantId.set(id);
    this.showIdPrompt.set(false);
    this.error.set('');
    this.loading.set(true);
    this.loadData();
  }

  loadData() {
    forkJoin({
      orders: this.orderService.getOrdersByRestaurant(this.restaurantId()).pipe(catchError(() => of([]))),
      menu:   this.menuService.getMenuByRestaurant(this.restaurantId()).pipe(catchError(() => of({ content: [] })))
    }).subscribe(({ orders, menu }) => {
      this.recentOrders.set(orders as OrderResponse[]);
      this.menuItems.set((menu as any).content ?? []);
      this.loading.set(false);
    });
  }

  statusClass(status: string) {
    const map: Record<string, string> = {
      PENDING: 'warning', ACCEPTED: 'primary',
      PREPARING: 'accent', PREPARED: 'info', DELIVERED: 'success', CANCELLED: 'error'
    };
    return map[status] || 'secondary';
  }
}
