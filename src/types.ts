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

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  avatar_url: string;
  created_at: string;
}

export interface Shop {
  id: string;
  owner_id: string;
  name: string;
  owner_name: string;
  phone: string;
  email: string;
  address: string;
  lat: number;
  lng: number;
  delivery_radius_km: number;
  image_url: string;
  opening_hours: string;
  closing_hours: string;
  is_open: number;
  category: string;
  rating: number;
  eta_mins: number;
  distance_km?: number;
  can_deliver?: boolean;
  product_count?: number;
  bank_account_name?: string;
  bank_account_number?: string;
  bank_ifsc?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  product_count?: number;
  total_products?: number;
  my_shop_products?: number;
}

export interface Product {
  id: string;
  shop_id: string;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  shop_name?: string;
  shop_is_open?: number;
  shop_eta_mins?: number;
  name: string;
  description: string;
  selling_price: number;
  original_price: number;
  stock_qty: number;
  is_available: number;
  variants_json: string;
  images_json: string;
  sales_count: number;
}

export interface Coupon {
  id: string;
  shop_id: string;
  shop_name?: string;
  code: string;
  type: 'general' | 'personalized';
  target_customer_id: string | null;
  target_customer_name?: string | null;
  target_customer_email?: string | null;
  discount_percent: number;
  max_discount: number;
  min_order_value: number;
  expiry_date: string;
  usage_limit: number;
  used_count: number;
  redemption_count?: number;
  my_redemptions?: number;
  is_active: number;
}

export interface CustomerAddress {
  id: string;
  customer_id: string;
  label: string;
  address_line: string;
  landmark: string;
  lat: number;
  lng: number;
  is_default: number;
}

export interface Driver {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string;
  avatar_url: string;
  license_number: string;
  vehicle_type: string;
  vehicle_number: string;
  verification_status: 'pending' | 'verified' | 'rejected';
  is_online: number;
  today_earnings: number;
  total_deliveries: number;
  current_lat: number;
  current_lng: number;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_name: string;
  variant: string;
  quantity: number;
  unit_price: number;
  original_price: number;
  total_price: number;
}

export interface Order {
  id: string;
  order_code: string;
  customer_id: string;
  customer_name?: string;
  customer_email?: string;
  shop_id: string;
  shop_name?: string;
  shop_address?: string;
  shop_phone?: string;
  shop_lat?: number;
  shop_lng?: number;
  shop_image?: string;
  driver_id: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  driver_avatar?: string | null;
  driver_vehicle_type?: string | null;
  driver_vehicle_number?: string | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
  driver_accepted: number;
  subtotal: number;
  delivery_fee: number;
  tax_amount: number;
  discount_amount: number;
  coupon_id: string | null;
  coupon_code: string;
  final_amount: number;
  payment_method: 'cod' | 'upi' | 'razorpay';
  payment_status: 'pending' | 'paid' | 'failed';
  razorpay_payment_id: string;
  order_status: OrderStatus;
  delivery_address: string;
  delivery_lat: number;
  delivery_lng: number;
  customer_phone: string;
  delivery_proof_url: string;
  proof_verified: number;
  eta_mins?: number | null;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
}

export interface AppNotification {
  id: string;
  user_id: string;
  role: UserRole;
  title: string;
  message: string;
  type: string;
  related_order_id: string;
  is_read: number;
  created_at: string;
}

export interface CartItem {
  product: Product;
  variant: string;
  quantity: number;
}
