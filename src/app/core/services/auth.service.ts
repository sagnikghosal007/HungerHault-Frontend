import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, LoginRequest, RegisterRequest, RefreshTokenRequest } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private baseUrl = `${environment.apiUrl}/api/v1/auth`;

  private currentUserSubject = new BehaviorSubject<AuthResponse | null>(this.getStoredUser());
  currentUser$ = this.currentUserSubject.asObservable();

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/register`, request).pipe(
      tap(response => this.storeAuth(response))
    );
  }

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.baseUrl}/login`, request).pipe(
      tap(response => this.storeAuth(response))
    );
  }

  refreshToken(): Observable<AuthResponse> {
    const refreshToken = localStorage.getItem('refreshToken');
    return this.http.post<AuthResponse>(`${this.baseUrl}/refresh-token`, { refreshToken }).pipe(
      tap(response => this.storeAuth(response))
    );
  }

  logout(): void {
    const token = this.getToken();
    if (token) {
      this.http.post(`${this.baseUrl}/logout`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      }).subscribe();
    }
    this.clearAuth();
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem('accessToken');
  }

  getRole(): string | null {
    return localStorage.getItem('role');
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  getCurrentUser(): AuthResponse | null {
    return this.currentUserSubject.value;
  }

  private storeAuth(response: AuthResponse): void {
    localStorage.setItem('accessToken', response.accessToken);
    localStorage.setItem('refreshToken', response.refreshToken);
    localStorage.setItem('role', response.role);
    localStorage.setItem('customerId', response.customerId);
    localStorage.setItem('userName', response.name);
    this.currentUserSubject.next(response);
  }

  private clearAuth(): void {
    // Remove only auth keys — preserve unrelated preferences like theme
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('role');
    localStorage.removeItem('customerId');
    localStorage.removeItem('userName');
    localStorage.removeItem('restaurantId');
    this.currentUserSubject.next(null);
  }

  private getStoredUser(): AuthResponse | null {
    const token = localStorage.getItem('accessToken');
    if (!token) return null;
    return {
      accessToken: token,
      refreshToken: localStorage.getItem('refreshToken') || '',
      role: localStorage.getItem('role') || '',
      customerId: localStorage.getItem('customerId') || '',
      name: localStorage.getItem('userName') || '',
      email: ''
    };
  }

  redirectBasedOnRole(): void {
    const role = this.getRole();
    switch (role) {
      case 'CUSTOMER': this.router.navigate(['/customer/home']); break;
      case 'RESTAURANT_OWNER': this.router.navigate(['/restaurant/dashboard']); break;
      case 'DELIVERY_AGENT': this.router.navigate(['/delivery/orders']); break;
      case 'ADMIN': this.router.navigate(['/admin/dashboard']); break;
      default: this.router.navigate(['/login']);
    }
  }
}
