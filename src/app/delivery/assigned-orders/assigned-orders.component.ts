import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { OrderService } from '../../core/services/order.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { OrderResponse } from '../../core/models/order.model';
import { DeliveryResponse } from '../../core/models/delivery.model';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';

const LOCATION_SESSION_KEY = 'hh_sharing_location_for';

/** Combined view of a delivery + its order details */
export interface AgentOrderView {
  delivery: DeliveryResponse;
  order: OrderResponse | null;
}

@Component({
  selector: 'app-assigned-orders',
  standalone: true,
  imports: [RouterLink, CommonModule, NavbarComponent],
  templateUrl: './assigned-orders.component.html',
  styleUrl: './assigned-orders.component.css'
})
export class AssignedOrdersComponent implements OnInit, OnDestroy {
  private orderService    = inject(OrderService);
  private deliveryService = inject(DeliveryService);

  agentOrders = signal<AgentOrderView[]>([]);
  loading     = signal(true);
  error       = signal('');

  /** Which orderId is currently sharing live GPS location */
  sharingLocationFor = signal<number | null>(null);
  locationError      = signal('');
  private watchId?: number;

  ngOnInit() {
    const agentId = localStorage.getItem('customerId') || '';
    if (!agentId) {
      this.error.set('Agent ID not found. Please log in again.');
      this.loading.set(false);
      return;
    }

    // 1. Get all deliveries assigned to this agent
    this.deliveryService.getDeliveriesByAgent(agentId)
      .pipe(catchError(() => {
        this.error.set('Failed to load assigned deliveries.');
        return of([]);
      }))
      .subscribe(deliveries => {
        if (deliveries.length === 0) {
          this.agentOrders.set([]);
          this.loading.set(false);
          return;
        }

        // 2. Fetch order details for each delivery in parallel
        const orderCalls = deliveries.map(d =>
          this.orderService.getOrderById(d.orderId).pipe(catchError(() => of(null)))
        );

        forkJoin(orderCalls).subscribe(orders => {
          const views: AgentOrderView[] = deliveries
            .map((d, i) => ({ delivery: d, order: orders[i] }))
            // Only show active deliveries (exclude already delivered / cancelled)
            .filter(v => v.delivery.status !== 'DELIVERED' && v.order?.status !== 'CANCELLED');

          this.agentOrders.set(views);
          this.loading.set(false);

          // 3. Restore location sharing if the agent was sharing before navigating away
          this.restoreLocationSharing(views);
        });
      });
  }

  /**
   * If the agent was sharing location before leaving the page, resume automatically.
   * We persist the active orderId in sessionStorage so navigation doesn't lose state.
   */
  private restoreLocationSharing(views: AgentOrderView[]) {
    const stored = sessionStorage.getItem(LOCATION_SESSION_KEY);
    if (!stored) return;

    const orderId = Number(stored);
    // Only resume if the order is still in the active list
    const stillActive = views.some(v => v.delivery.orderId === orderId);
    if (stillActive) {
      this.startSharingLocation(orderId);
    } else {
      // Order was delivered or removed — clear stale state
      sessionStorage.removeItem(LOCATION_SESSION_KEY);
    }
  }

  // ── Status helpers ───────────────────────────────────────────────────────

  deliveryStatusClass(status: string): string {
    const map: Record<string, string> = {
      ASSIGNED:        'primary',
      PICKED_UP:       'accent',
      OUT_FOR_DELIVERY:'warning',
      DELIVERED:       'success'
    };
    return map[status] || 'secondary';
  }

  deliveryStatusLabel(status: string): string {
    return status.replace(/_/g, ' ');
  }

  // ── Status transitions ───────────────────────────────────────────────────

  markPickedUp(view: AgentOrderView) {
    this.deliveryService.updateStatus(view.delivery.orderId, { status: 'PICKED_UP' })
      .pipe(catchError(() => of(null)))
      .subscribe(updated => {
        if (updated) {
          this.agentOrders.update(list =>
            list.map(v => v.delivery.orderId === view.delivery.orderId
              ? { ...v, delivery: { ...v.delivery, status: 'PICKED_UP' } }
              : v)
          );
        }
      });
  }

  markOutForDelivery(view: AgentOrderView) {
    this.deliveryService.updateStatus(view.delivery.orderId, { status: 'OUT_FOR_DELIVERY' })
      .pipe(catchError(() => of(null)))
      .subscribe(updated => {
        if (updated) {
          this.agentOrders.update(list =>
            list.map(v => v.delivery.orderId === view.delivery.orderId
              ? { ...v, delivery: { ...v.delivery, status: 'OUT_FOR_DELIVERY' } }
              : v)
          );
        }
      });
  }

  // ── Live location sharing ────────────────────────────────────────────────

  startSharingLocation(orderId: number) {
    if (!navigator.geolocation) {
      this.locationError.set('Geolocation is not supported by your browser');
      return;
    }

    // Stop any existing watch before starting a new one
    if (this.watchId !== undefined) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = undefined;
    }

    this.locationError.set('');
    this.sharingLocationFor.set(orderId);

    // Persist so that returning to this page resumes sharing automatically
    sessionStorage.setItem(LOCATION_SESSION_KEY, String(orderId));

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        this.deliveryService.updateLocation(orderId, lat, lng).subscribe();
      },
      () => this.locationError.set('Unable to get GPS. Check browser permissions.'),
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
  }

  stopSharingLocation() {
    if (this.watchId !== undefined) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = undefined;
    }
    this.sharingLocationFor.set(null);
    // Clear persisted state — agent explicitly stopped
    sessionStorage.removeItem(LOCATION_SESSION_KEY);
  }

  ngOnDestroy() {
    // Clear the geolocation watch to free browser resources,
    // but do NOT call stopSharingLocation() — that would clear sessionStorage
    // and prevent auto-resume when the agent navigates back.
    if (this.watchId !== undefined) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = undefined;
    }
  }
}
