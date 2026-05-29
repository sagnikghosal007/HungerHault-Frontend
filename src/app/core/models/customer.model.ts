export interface CustomerProfileResponse {
  customerId: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  pincode: string;
  role: string;
  active: boolean;
}

export interface UpdateProfileRequest {
  name: string;
  phone: string;
  address: string;
  pincode: string;
}
