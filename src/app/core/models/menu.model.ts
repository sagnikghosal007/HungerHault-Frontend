// Matches MenuRequestDTO.java (imageUrl added — requires backend change below)
export interface MenuRequestDTO {
  name: string;
  description: string;
  price: number;
  restaurantId: number;
  pincode: string;
  isVeg: boolean;   // sent as "isVeg" — backend setter setIsVeg() picks this up
  veg?: boolean;    // also sent as "veg" — covers backends where Jackson uses getter name
  cuisineType: string;
  available: boolean;
  imageUrl?: string;     // optional — base64 data URL or hosted image URL
}

// Matches MenuResponseDTO.java (imageUrl added — requires backend change below)
export interface MenuResponseDTO {
  itemId: number;
  name: string;
  description: string;
  price: number;
  restaurantId: number;
  pincode: string;
  veg?: boolean;        // actual JSON field from backend (Jackson strips "is" from isVeg() getter)
  isVeg?: boolean;      // kept for backward compat; always read as: item.veg ?? item.isVeg ?? false
  cuisineType: string;
  available: boolean;
  imageUrl?: string;     // null if not set
  createdAt: string;
  updatedAt: string;
}

export interface MenuFilterParams {
  minPrice?: number;
  maxPrice?: number;
  isVeg?: boolean;
  cuisineType?: string;
  available?: boolean;
  pincode?: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}
