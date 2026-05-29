import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MenuRequestDTO, MenuResponseDTO, MenuFilterParams, PageResponse } from '../models/menu.model';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}`;

  addMenuItem(restaurantId: number, request: MenuRequestDTO): Observable<MenuResponseDTO> {
    return this.http.post<MenuResponseDTO>(`${this.baseUrl}/restaurants/${restaurantId}/menu`, request);
  }

  getMenuByRestaurant(restaurantId: number, page = 0, size = 10): Observable<PageResponse<MenuResponseDTO>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<MenuResponseDTO>>(`${this.baseUrl}/restaurants/${restaurantId}/menu`, { params });
  }

  updateMenuItem(restaurantId: number, itemId: number, request: MenuRequestDTO): Observable<MenuResponseDTO> {
    return this.http.put<MenuResponseDTO>(`${this.baseUrl}/restaurants/${restaurantId}/menu/${itemId}`, request);
  }

  deleteMenuItem(restaurantId: number, itemId: number): Observable<string> {
    return this.http.delete<string>(`${this.baseUrl}/restaurants/${restaurantId}/menu/${itemId}`);
  }

  getMenuItemById(itemId: number): Observable<MenuResponseDTO> {
    return this.http.get<MenuResponseDTO>(`${this.baseUrl}/menu/${itemId}`);
  }

  getMenuByPincode(pincode: string): Observable<MenuResponseDTO[]> {
    return this.http.get<MenuResponseDTO[]>(`${this.baseUrl}/menu/pincode/${pincode}`);
  }

  getNearbyMenu(pincode: string): Observable<MenuResponseDTO[]> {
    const params = new HttpParams().set('pincode', pincode);
    return this.http.get<MenuResponseDTO[]>(`${this.baseUrl}/menu/nearby`, { params });
  }

  searchByName(name: string): Observable<MenuResponseDTO[]> {
    const params = new HttpParams().set('name', name);
    return this.http.get<MenuResponseDTO[]>(`${this.baseUrl}/menu/search`, { params });
  }

  filterMenu(filters: MenuFilterParams): Observable<MenuResponseDTO[]> {
    let params = new HttpParams();
    if (filters.minPrice != null) params = params.set('minPrice', filters.minPrice);
    if (filters.maxPrice != null) params = params.set('maxPrice', filters.maxPrice);
    if (filters.isVeg != null) params = params.set('isVeg', filters.isVeg);
    if (filters.cuisineType) params = params.set('cuisineType', filters.cuisineType);
    if (filters.available != null) params = params.set('available', filters.available);
    if (filters.pincode) params = params.set('pincode', filters.pincode);
    return this.http.get<MenuResponseDTO[]>(`${this.baseUrl}/menu/filter`, { params });
  }

  updateAvailability(itemId: number, status: boolean): Observable<MenuResponseDTO> {
    const params = new HttpParams().set('status', status);
    return this.http.put<MenuResponseDTO>(`${this.baseUrl}/menu/${itemId}/availability`, {}, { params });
  }

  getAllAvailable(): Observable<MenuResponseDTO[]> {
    return this.http.get<MenuResponseDTO[]>(`${this.baseUrl}/menu/available`);
  }

  getPopularItems(): Observable<MenuResponseDTO[]> {
    return this.http.get<MenuResponseDTO[]>(`${this.baseUrl}/menu/popular`);
  }

  getAllMenuPaged(page = 0, size = 10): Observable<PageResponse<MenuResponseDTO>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PageResponse<MenuResponseDTO>>(`${this.baseUrl}/menu`, { params });
  }
}
