export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  phone: string;
  address: string;
  pincode: string;
  role: 'CUSTOMER' | 'DELIVERY_AGENT' | 'RESTAURANT_OWNER';
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  role: string;
  customerId: string;
  name: string;
  email: string;
}

export interface RefreshTokenRequest {
  refreshToken: string;
}
