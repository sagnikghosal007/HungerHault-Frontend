import { Injectable, signal, computed } from '@angular/core';
import { MenuResponseDTO } from '../models/menu.model';
import { CartItem } from '../models/order.model';

const CART_KEY = 'foodexpress_cart';

@Injectable({ providedIn: 'root' })
export class CartService {

  /** Restore cart from localStorage on service creation (survives page refresh) */
  private items = signal<CartItem[]>(this.loadFromStorage());

  cartItems = this.items.asReadonly();

  totalItems = computed(() => this.items().reduce((sum, i) => sum + i.quantity, 0));

  totalPrice = computed(() => this.items().reduce((sum, i) => sum + i.item.price * i.quantity, 0));

  restaurantId = computed(() => this.items().length > 0 ? this.items()[0].item.restaurantId : null);

  addItem(item: MenuResponseDTO): void {
    const current = this.items();
    if (current.length > 0 && current[0].item.restaurantId !== item.restaurantId) {
      if (!confirm('Adding from a different restaurant will clear your cart. Continue?')) return;
      this.setAndPersist([]);   // clear storage too, not just the signal
    }
    const existing = this.items().find(i => i.item.itemId === item.itemId);
    if (existing) {
      this.setAndPersist(this.items().map(i => i.item.itemId === item.itemId ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      this.setAndPersist([...this.items(), { item, quantity: 1 }]);
    }
  }

  removeItem(itemId: number): void {
    this.setAndPersist(this.items().filter(i => i.item.itemId !== itemId));
  }

  updateQuantity(itemId: number, quantity: number): void {
    if (quantity <= 0) { this.removeItem(itemId); return; }
    this.setAndPersist(this.items().map(i => i.item.itemId === itemId ? { ...i, quantity } : i));
  }

  clearCart(): void {
    this.setAndPersist([]);
  }

  // ── Private helpers ────────────────────────────────────────

  /** Update signal AND write to localStorage atomically */
  private setAndPersist(items: CartItem[]): void {
    this.items.set(items);
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(items));
    } catch {
      // Storage quota exceeded or private browsing — silently ignore
    }
  }

  /** Read persisted cart from localStorage; returns [] on any error */
  private loadFromStorage(): CartItem[] {
    try {
      const raw = localStorage.getItem(CART_KEY);
      if (!raw) return [];
      const parsed: CartItem[] = JSON.parse(raw);
      // Validate basic shape to avoid crashes from stale/corrupt data
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(entry =>
        entry && entry.item && typeof entry.item.itemId === 'number' && typeof entry.quantity === 'number'
      );
    } catch {
      return [];
    }
  }
}
