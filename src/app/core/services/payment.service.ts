import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PaymentInitiateRequest, PaymentResponse, PaymentUpdateRequest } from '../models/payment.model';

@Injectable({ providedIn: 'root' })
export class PaymentService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/api/v1/payments`;

  createPayment(request: PaymentInitiateRequest): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(`${this.baseUrl}`, request);
  }

  getPaymentById(paymentId: string): Observable<PaymentResponse> {
    return this.http.get<PaymentResponse>(`${this.baseUrl}/${paymentId}`);
  }

  getPaymentsByOrderId(orderId: number): Observable<PaymentResponse[]> {
    return this.http.get<PaymentResponse[]>(`${this.baseUrl}/order/${orderId}`);
  }

  updateStatus(paymentId: string, request: PaymentUpdateRequest): Observable<PaymentResponse[]> {
    return this.http.put<PaymentResponse[]>(`${this.baseUrl}/${paymentId}/status`, request);
  }

  cancelPayment(paymentId: string): Observable<PaymentResponse> {
    return this.http.patch<PaymentResponse>(`${this.baseUrl}/${paymentId}/cancel`, {});
  }

  retryPayment(paymentId: string): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(`${this.baseUrl}/${paymentId}/retry`, {});
  }
}
