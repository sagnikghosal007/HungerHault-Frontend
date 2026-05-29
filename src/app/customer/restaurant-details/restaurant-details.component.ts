import { Component, inject, signal, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { LoadingComponent } from '../../shared/components/loading/loading.component';
import { StarRatingComponent } from '../../shared/components/star-rating/star-rating.component';
import { MenuService } from '../../core/services/menu.service';
import { RestaurantService } from '../../core/services/restaurant.service';
import { CartService } from '../../core/services/cart.service';
import { MenuResponseDTO } from '../../core/models/menu.model';
import { Restaurant } from '../../core/models/restaurant.model';
import { FoodCoverComponent } from '../../shared/components/food-cover/food-cover.component';

@Component({
  selector: 'app-restaurant-details',
  standalone: true,
  imports: [CommonModule, NavbarComponent, LoadingComponent, StarRatingComponent, FoodCoverComponent],
  templateUrl: './restaurant-details.component.html',
  styleUrl: './restaurant-details.component.css'
})
export class RestaurantDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private menuService = inject(MenuService);
  private restaurantService = inject(RestaurantService);
  private cart = inject(CartService);

  loading = signal(false);
  restaurant = signal<Restaurant | null>(null);
  menuItems = signal<MenuResponseDTO[]>([]);
  userRating = signal(0);
  activeCategory = signal('All');

  get categories() {
    const cats = new Set(['All', ...this.menuItems().map(i => i.cuisineType)]);
    return Array.from(cats);
  }

  get filteredItems() {
    const cat = this.activeCategory();
    return cat === 'All' ? this.menuItems() : this.menuItems().filter(i => i.cuisineType === cat);
  }

  ngOnInit() {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.loading.set(true);

    this.restaurantService.getRestaurantById(id).subscribe({
      next: (r) => this.restaurant.set(r),
      error: () => {}
    });

    this.menuService.getMenuByRestaurant(id).subscribe({
      next: (page) => { this.menuItems.set(page.content); this.loading.set(false); },
      error: () => this.loading.set(false)
    });
  }

  addToCart(item: MenuResponseDTO) { this.cart.addItem(item); }

  cartQty(item: MenuResponseDTO): number {
    return this.cart.cartItems().find(i => i.item.itemId === item.itemId)?.quantity ?? 0;
  }

  increment(item: MenuResponseDTO) { this.cart.addItem(item); }

  decrement(item: MenuResponseDTO) {
    const qty = this.cartQty(item);
    this.cart.updateQuantity(item.itemId, qty - 1);
  }

  rateRestaurant(rating: number) {
    this.userRating.set(rating);
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.restaurantService.rateRestaurant(id, rating).subscribe();
  }
}
