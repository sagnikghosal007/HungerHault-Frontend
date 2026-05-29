import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CustomerProfileResponse, UpdateProfileRequest } from '../models/customer.model';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/api/v1/customers`;

  getMyProfile(): Observable<CustomerProfileResponse> {
    return this.http.get<CustomerProfileResponse>(`${this.baseUrl}/me`);
  }

  updateProfile(request: UpdateProfileRequest): Observable<CustomerProfileResponse> {
    return this.http.put<CustomerProfileResponse>(`${this.baseUrl}/me`, request);
  }

  deactivateAccount(): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/me`);
  }

  getAllCustomers(): Observable<CustomerProfileResponse[]> {
    return this.http.get<CustomerProfileResponse[]>(`${this.baseUrl}/admin/all`);
  }

  getDeliveryAgents(): Observable<CustomerProfileResponse[]> {
    return this.http.get<CustomerProfileResponse[]>(`${this.baseUrl}/internal/delivery-agents`);
  }

  /** Fetch any customer profile by ID (used to show agent name on tracking page) */
  getCustomerById(customerId: string): Observable<CustomerProfileResponse> {
    return this.http.get<CustomerProfileResponse>(`${this.baseUrl}/internal/${customerId}`);
  }

  /** [Admin] Soft-delete (deactivate) any user */
  deleteUserByAdmin(customerId: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/admin/${customerId}`);
  }

  /** [Admin] Update any user's profile */
  updateUserByAdmin(customerId: string, request: UpdateProfileRequest): Observable<CustomerProfileResponse> {
    return this.http.put<CustomerProfileResponse>(`${this.baseUrl}/admin/${customerId}`, request);
  }
}
