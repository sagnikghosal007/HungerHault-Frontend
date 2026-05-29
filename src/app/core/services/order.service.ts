import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, from, last, switchMap, concatMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OrderResponse, BackendCart, CartItemRequest } from '../models/order.model';
import { CartItem } from '../models/order.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private http = inject(HttpClient);
  private ordersUrl = `${environment.apiUrl}/api/orders`;
  private cartUrl   = `${environment.apiUrl}/api/cart`;

  // ── Backend Cart API ────────────────────────────────────────────────────────

  /** Adds a single item to the backend cart (creates cart if not exists). */
  addToBackendCart(customerId: string, restaurantId: number, req: CartItemRequest): Observable<BackendCart> {
    const params = new HttpParams()
      .set('customerId', customerId)
      .set('restaurantId', String(restaurantId));
    return this.http.post<BackendCart>(`${this.cartUrl}/add`, req, { params });
  }

  /**
   * Syncs the entire client-side cart to the backend, then returns the cartId.
   * Adds items one-by-one (sequential) so the backend sees the full cart.
   */
  syncCartAndGetId(customerId: string, restaurantId: number, items: CartItem[]): Observable<BackendCart> {
    return from(items).pipe(
      concatMap(item =>
        this.addToBackendCart(customerId, restaurantId, {
          itemId: item.item.itemId,
          quantity: item.quantity,
        })
      ),
      last() // emit only after all items are added; last emission = final Cart state
    );
  }

  // ── Order API ───────────────────────────────────────────────────────────────

  /** Places an order using the backend cartId. */
  placeOrder(cartId: number, firstTimeUser = false): Observable<OrderResponse> {
    const params = new HttpParams()
      .set('cartId', String(cartId))
      .set('firstTimeUser', String(firstTimeUser));
    return this.http.post<OrderResponse>(`${this.ordersUrl}/place`, null, { params });
  }

  getOrderById(orderId: number): Observable<OrderResponse> {
    return this.http.get<OrderResponse>(`${this.ordersUrl}/${orderId}`);
  }

  /** Returns all orders for the currently logged-in customer. */
  getMyOrders(): Observable<OrderResponse[]> {
    const customerId = localStorage.getItem('customerId') || '';
    return this.http.get<OrderResponse[]>(`${this.ordersUrl}/customer/${customerId}`);
  }

  getOrdersByRestaurant(restaurantId: number): Observable<OrderResponse[]> {
    return this.http.get<OrderResponse[]>(`${this.ordersUrl}/restaurant/${restaurantId}`);
  }

  updateOrderStatus(orderId: number, status: string): Observable<OrderResponse> {
    const params = new HttpParams().set('status', status);
    return this.http.put<OrderResponse>(`${this.ordersUrl}/${orderId}/status`, null, { params });
  }

  cancelOrder(orderId: number): Observable<OrderResponse> {
    const params = new HttpParams().set('status', 'CANCELLED');
    return this.http.put<OrderResponse>(`${this.ordersUrl}/${orderId}/status`, null, { params });
  }

  /** Admin: all orders across every restaurant */
  getAllOrdersAdmin(): Observable<OrderResponse[]> {
    return this.http.get<OrderResponse[]>(`${this.ordersUrl}/admin/all`);
  }

  /** Customer: submit a star rating (1–5) for a delivered order */
  rateOrder(orderId: number, rating: number): Observable<OrderResponse> {
    const params = new HttpParams().set('rating', String(rating));
    return this.http.put<OrderResponse>(`${this.ordersUrl}/${orderId}/rate`, null, { params });
  }

  /** Restaurant/Admin: permanently delete an order record */
  deleteOrder(orderId: number): Observable<void> {
    return this.http.delete<void>(`${this.ordersUrl}/${orderId}`);
  }
}
