export interface Restaurant {
  restaurantId: number;
  name: string;
  description: string;
  address: string;
  pincode: string;
  cuisineType: string;
  imageUrl: string;
  approved: boolean;
  active: boolean;
  ownerId: string;
  rating: number;
  openingTime: string;
  closingTime: string;
}

export interface RestaurantRequest {
  name: string;
  description: string;
  address: string;
  pincode: string;
  cuisineType: string;
  imageUrl: string;
  openingTime: string;
  closingTime: string;
}
