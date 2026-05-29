export interface PaymentInitiateRequest {
  orderId: number;
  amount: number;
  paymentMethod: string;
}

export interface PaymentResponse {
  paymentId: string;
  orderId: number;
  amount: number;
  paymentMethod: string;
  paymentStatus: string;
  message: string;
  createdAt: string;
}

export interface PaymentUpdateRequest {
  paymentStatus: string;
}
