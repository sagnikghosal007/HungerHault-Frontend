import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Restaurant, RestaurantRequest } from '../models/restaurant.model';

@Injectable({ providedIn: 'root' })
export class RestaurantService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/api/v1/restaurants`;

  getAllRestaurants(): Observable<Restaurant[]> {
    return this.http.get<Restaurant[]>(`${this.baseUrl}`);
  }

  getRestaurantById(id: number): Observable<Restaurant> {
    return this.http.get<Restaurant>(`${this.baseUrl}/${id}`);
  }

  getRestaurantsByPincode(pincode: string): Observable<Restaurant[]> {
    const params = new HttpParams().set('pincode', pincode);
    return this.http.get<Restaurant[]>(`${this.baseUrl}/search`, { params });
  }

  createRestaurant(request: RestaurantRequest): Observable<Restaurant> {
    return this.http.post<Restaurant>(`${this.baseUrl}`, request);
  }

  updateRestaurant(id: number, request: RestaurantRequest): Observable<Restaurant> {
    return this.http.put<Restaurant>(`${this.baseUrl}/${id}`, request);
  }

  getMyRestaurant(): Observable<Restaurant> {
    return this.http.get<Restaurant>(`${this.baseUrl}/my`);
  }

  approveRestaurant(id: number): Observable<Restaurant> {
    return this.http.put<Restaurant>(`${this.baseUrl}/${id}/approve`, {});
  }

  getPendingRestaurants(): Observable<Restaurant[]> {
    return this.http.get<Restaurant[]>(`${this.baseUrl}/pending`);
  }

  rateRestaurant(id: number, rating: number): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/${id}/rate`, { rating });
  }
}
