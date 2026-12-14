export type UserRole = 'tenant' | 'landlord' | 'moderator';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone?: string | null;
  avatar_url?: string | null;
  is_premium?: boolean;
  created_at?: string;
}

export interface Listing {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  price: number;
  city: string;
  district: string;
  address: string;
  rooms: number;
  floor: number | null;
  has_furniture: boolean;
  has_wifi: boolean;
  has_washer: boolean;
  is_active: boolean;
  status: string;
  latitude: number | null;
  longitude: number | null;
  photos: string[];
  created_at: string;
  updated_at?: string;
}

export interface BusyRange {
  from: string;
  to: string;
}

export interface Chat {
  id: string;
  tenant_id: string;
  landlord_id: string;
  listing_id: string;
  listing_title?: string;
  listing_address?: string;
  created_at?: string;
}

export interface Message {
  id: string;
  chat_id: string;
  sender_id: string;
  content: string;
  created_at: string;
}
