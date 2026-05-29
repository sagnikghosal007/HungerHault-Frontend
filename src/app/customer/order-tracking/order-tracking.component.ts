import { Component, inject, signal, computed, OnInit, OnDestroy, AfterViewInit, ElementRef, ViewChild, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { OrderService } from '../../core/services/order.service';
import { DeliveryService } from '../../core/services/delivery.service';
import { CustomerService } from '../../core/services/customer.service';
import { NotificationService } from '../../core/services/notification.service';
import { OrderResponse } from '../../core/models/order.model';
import { DeliveryResponse } from '../../core/models/delivery.model';
import { interval, Subscription } from 'rxjs';
import { switchMap, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
import * as L from 'leaflet';

@Component({
  selector: 'app-order-tracking',
  standalone: true,
  imports: [RouterLink, CommonModule, NavbarComponent],
  templateUrl: './order-tracking.component.html',
  styleUrl: './order-tracking.component.css'
})
export class OrderTrackingComponent implements OnInit, OnDestroy {
  private route           = inject(ActivatedRoute);
  private orderService    = inject(OrderService);
  private deliveryService = inject(DeliveryService);
  private customerService = inject(CustomerService);
  private ns              = inject(NotificationService);
  private platformId      = inject(PLATFORM_ID);
  private lastOrderStatus = '';

  @ViewChild('mapContainer') mapContainer!: ElementRef;

  order     = signal<OrderResponse | null>(null);
  delivery  = signal<DeliveryResponse | null>(null);
  loading   = signal(true);
  agentName = signal<string>('');
  agentLocation = signal<{ lat: number; lng: number } | null>(null);
  mapReady  = signal(false);

  /** Ticks every 30 s so the ETA countdown stays current */
  now = signal(new Date());
  private clockTick?: ReturnType<typeof setInterval>;

  private pollSub?: Subscription;
  private locationPollSub?: Subscription;
  private map?: L.Map;
  private agentMarker?: L.Marker;

  // ── Exact statuses from backend OrderStatus enum ──────────────────────────
  // PENDING → ACCEPTED → PREPARING → PREPARED → DELIVERED  (CANCELLED is terminal)
  readonly statuses = ['PENDING', 'ACCEPTED', 'PREPARING', 'PREPARED', 'DELIVERED'];

  get currentStatusIndex(): number {
    const s = this.order()?.status || '';
    return this.statuses.indexOf(s);
  }

  /** Human-readable status label */
  get displayStatus(): string {
    return (this.order()?.status || '').replace(/_/g, ' ');
  }

  /**
   * Dynamic ETA label — recomputes every time `now` ticks (every 30 s) OR order changes.
   * Priority:
   *   1. If delivery has an agent-set estimatedTimeOfArrival → show that
   *   2. Otherwise compute from order.createdAt + 45 min and show remaining minutes
   */
  etaLabel = computed<string | null>(() => {
    const status = this.order()?.status;
    if (!status || status === 'DELIVERED' || status === 'CANCELLED' || status === 'PREPARED') return null;

    // Priority 1: agent-set ETA from delivery record
    const agentEta = this.delivery()?.estimatedTimeOfArrival;
    if (agentEta) {
      const d = new Date(agentEta);
      const remainingMs = d.getTime() - this.now().getTime();
      const timeStr = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
      if (remainingMs <= 0) return `${timeStr} · Arriving now`;
      const mins = Math.ceil(remainingMs / 60_000);
      return `${timeStr} (~${mins} min)`;
    }

    // Priority 2: order.createdAt + 45 min
    const createdAt = this.order()?.createdAt;
    if (!createdAt) return null;
    const arrivalMs = new Date(createdAt).getTime() + 45 * 60_000;
    const remainingMs = arrivalMs - this.now().getTime();
    const timeStr = new Date(arrivalMs).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
    if (remainingMs <= 0) return `${timeStr} · Arriving now`;
    const mins = Math.ceil(remainingMs / 60_000);
    return `${timeStr} (~${mins} min)`;
  });

  ngOnInit() {
    const orderId = Number(this.route.snapshot.paramMap.get('orderId'));
    this.loadData(orderId);

    // Tick the clock every 30 s so etaLabel() recomputes and the countdown stays current
    this.clockTick = setInterval(() => this.now.set(new Date()), 30_000);

    // Poll order status every 12s — fire notifications on status changes
    this.pollSub = interval(12000).pipe(
      switchMap(() => this.orderService.getOrderById(orderId).pipe(catchError(() => of(null))))
    ).subscribe(o => {
      if (o) {
        if (this.lastOrderStatus && this.lastOrderStatus !== o.status) {
          this.notifyStatusChange(o.orderId, o.status);
        }
        this.lastOrderStatus = o.status;
        this.order.set(o);
        if (['ACCEPTED', 'PREPARING', 'PREPARED', 'DELIVERED'].includes(o.status)) {
          this.loadDelivery(orderId);
        }
      }
    });

    // Poll agent location every 5s when delivery is active
    this.locationPollSub = interval(5000).pipe(
      switchMap(() => this.deliveryService.getAgentLocation(orderId).pipe(catchError(() => of(null))))
    ).subscribe(loc => {
      if (loc) {
        this.agentLocation.set(loc);
        this.updateMapMarker(loc.lat, loc.lng);
      }
    });
  }

  private notifyStatusChange(orderId: number, status: string) {
    const msgs: Record<string, string> = {
      ACCEPTED:  `✓ Your order #${orderId} has been accepted!`,
      PREPARING: `👨‍🍳 Your order #${orderId} is being prepared!`,
      PREPARED:  `✅ Your order #${orderId} is ready — agent is on the way!`,
      DELIVERED: `🎉 Order #${orderId} delivered! Enjoy your meal!`,
      CANCELLED: `❌ Order #${orderId} was cancelled.`,
    };
    const type = status === 'DELIVERED' ? 'success' : status === 'CANCELLED' ? 'error' : 'info';
    this.ns.show(msgs[status] || `Order #${orderId}: ${status}`, type, 7000);
  }

  loadData(orderId: number) {
    this.orderService.getOrderById(orderId).subscribe({
      next: (o) => {
        this.lastOrderStatus = o.status;
        this.order.set(o);
        this.loading.set(false);
        if (['ACCEPTED', 'PREPARING', 'PREPARED', 'DELIVERED'].includes(o.status)) {
          this.loadDelivery(orderId);
          // Fetch initial location
          this.deliveryService.getAgentLocation(orderId)
            .pipe(catchError(() => of(null)))
            .subscribe(loc => {
              if (loc) {
                this.agentLocation.set(loc);
                setTimeout(() => this.initMap(loc.lat, loc.lng), 100);
              } else {
                // Default to Chennai city center until agent shares live location
                setTimeout(() => this.initMap(13.0827, 80.2707), 100);
              }
            });
        }
      },
      error: () => this.loading.set(false)
    });
  }

  loadDelivery(orderId: number) {
    this.deliveryService.trackDelivery(orderId)
      .pipe(catchError(() => of(null)))
      .subscribe(d => {
        if (d) {
          this.delivery.set(d);
          // Fetch agent's display name if we have an agentId and haven't loaded it yet
          if (d.agentId && !this.agentName()) {
            this.customerService.getCustomerById(d.agentId)
              .pipe(catchError(() => of(null)))
              .subscribe(agent => {
                if (agent) {
                  this.agentName.set(agent.name || agent.email || 'Delivery Agent');
                }
              });
          }
        }
      });
  }

  /** Initialise the Leaflet map centred on the given coords */
  initMap(lat: number, lng: number) {
    if (!isPlatformBrowser(this.platformId) || this.map) return;
    const el = document.getElementById('agent-map');
    if (!el) return;

    // Fix Leaflet default icon path issue with webpack
    const iconDefault = L.icon({
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34],
    });

    // Use zoom 12 when centering on Chennai (city-wide view); tighter when agent location known
    const zoom = (lat === 13.0827 && lng === 80.2707) ? 12 : 14;
    this.map = L.map('agent-map', { zoomControl: true }).setView([lat, lng], zoom);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    }).addTo(this.map);

    // Agent marker with custom emoji icon
    const agentIcon = L.divIcon({
      html: '<div class="agent-map-pin">🛵</div>',
      className: '',
      iconSize: [40, 40],
      iconAnchor: [20, 20]
    });

    this.agentMarker = L.marker([lat, lng], { icon: agentIcon })
      .addTo(this.map)
      .bindPopup('🛵 Delivery Agent — Chennai')
      .openPopup();

    this.mapReady.set(true);
  }

  /** Smoothly move the agent marker to new coords */
  updateMapMarker(lat: number, lng: number) {
    if (!this.map) {
      this.initMap(lat, lng);
      return;
    }
    if (this.agentMarker) {
      this.agentMarker.setLatLng([lat, lng]);
      this.map.panTo([lat, lng], { animate: true, duration: 1 });
    }
  }

  /** True when delivery is in progress and map should be shown */
  get showMap(): boolean {
    const orderStatus = this.order()?.status ?? '';
    const deliveryStatus = this.delivery()?.status ?? '';
    // Show map if order is active and delivery agent is en route
    return ['ACCEPTED', 'PREPARING'].includes(orderStatus) ||
           ['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(deliveryStatus);
  }

  /** Human-readable delivery stage label */
  get deliveryStageLabel(): string {
    const s = this.delivery()?.status;
    if (!s) return '';
    const labels: Record<string, string> = {
      ASSIGNED:         '🚴 Agent assigned — heading to restaurant',
      PICKED_UP:        '📦 Agent picked up your order',
      OUT_FOR_DELIVERY: '🛵 Out for delivery — almost there!',
      DELIVERED:        '✅ Delivered',
    };
    return labels[s] || s;
  }

  ngOnDestroy() {
    this.pollSub?.unsubscribe();
    this.locationPollSub?.unsubscribe();
    clearInterval(this.clockTick);
    if (this.map) { this.map.remove(); this.map = undefined; }
  }
}
