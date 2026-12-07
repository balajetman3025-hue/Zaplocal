export type UserRole = 'customer' | 'shop_owner' | 'driver';

export type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready_for_pickup'
  | 'driver_assigned'
  | 'picked_up'
  | 'out_for_delivery'
  | 'reached_customer'
  | 'delivered'
  | 'cancelled'
  | 'rejected';

export type PaymentMethod = 'cod' | 'upi' | 'razorpay';
export type PaymentStatus = 'pending' | 'paid' | 'failed';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatar_url: string;
  created_at: string;
}

export interface JwtPayload {
  sub: string;
  role: UserRole;
  email: string;
  jti?: string;
  exp?: number;
}
