import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  CreateDeliveryRequest,
  DeliveryResponse,
  UpdateDeliveryStatusRequest,
  DeliveryApiResponse,
  OtpVerifyRequest
} from '../models/delivery.model';

@Injectable({ providedIn: 'root' })
export class DeliveryService {
  private http    = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/api/delivery`;
  private otpUrl  = `${environment.apiUrl}/api/otp`;

  /** Admin: assign a delivery agent — POST /api/delivery */
  createDelivery(request: CreateDeliveryRequest): Observable<DeliveryResponse> {
    return this.http.post<DeliveryApiResponse<DeliveryResponse>>(this.baseUrl, request)
      .pipe(map(r => r.data));
  }

  /** Delivery agent: update delivery status — PUT /api/delivery/{orderId}/status */
  updateStatus(orderId: number, request: UpdateDeliveryStatusRequest): Observable<DeliveryResponse> {
    return this.http.put<DeliveryApiResponse<DeliveryResponse>>(
      `${this.baseUrl}/${orderId}/status`, request
    ).pipe(map(r => r.data));
  }

  /** Any authenticated user: track by orderId — GET /api/delivery/track/{orderId} */
  trackDelivery(orderId: number): Observable<DeliveryResponse> {
    return this.http.get<DeliveryApiResponse<DeliveryResponse>>(
      `${this.baseUrl}/track/${orderId}`
    ).pipe(map(r => r.data));
  }

  /** Generate OTP for an order — POST /api/otp/generate?orderId=X */
  generateOtp(orderId: number): Observable<{ otpCode: string; orderId: number; expiryTime: string }> {
    const params = new HttpParams().set('orderId', orderId);
    return this.http.post<DeliveryApiResponse<{ otpCode: string; orderId: number; expiryTime: string }>>(
      `${this.otpUrl}/generate`, {}, { params }
    ).pipe(map(r => r.data));
  }

  /** Verify OTP — POST /api/otp/verify */
  verifyOtp(request: OtpVerifyRequest): Observable<boolean> {
    return this.http.post<DeliveryApiResponse<boolean>>(
      `${this.otpUrl}/verify`, request
    ).pipe(map(r => r.data));
  }

  /** Delivery agent: push live GPS location — PUT /api/delivery/{orderId}/location */
  updateLocation(orderId: number, lat: number, lng: number): Observable<any> {
    return this.http.put(`${this.baseUrl}/${orderId}/location`, { lat, lng });
  }

  /** Customer: get agent's current location — GET /api/delivery/{orderId}/location */
  getAgentLocation(orderId: number): Observable<{ lat: number; lng: number } | null> {
    return this.http.get<{ lat: number; lng: number }>(`${this.baseUrl}/${orderId}/location`);
  }

  /** Delivery agent: get all deliveries assigned to this agent — GET /api/delivery/agent/{agentId} */
  getDeliveriesByAgent(agentId: string): Observable<DeliveryResponse[]> {
    return this.http.get<DeliveryApiResponse<DeliveryResponse[]>>(`${this.baseUrl}/agent/${agentId}`)
      .pipe(map(r => r.data));
  }
}
