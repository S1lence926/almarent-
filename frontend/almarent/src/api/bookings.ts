import { apiFetch } from './client';

export interface Booking {
  id: string;
  listing_id: string;
  guest_id: string;
  host_id: string;
  date_from: string;
  date_to: string;
  total: number;
  deposit: number;
  status: string;
  cancelled_at?: string | null;
  created_at: string;
  listing_title?: string;
  listing_city?: string;
  listing_address?: string;
  price_per_month?: number;
  nights?: number;
}

export interface CreateBookingPayload {
  listing_id: string;
  date_from: string;
  date_to: string;
}

export interface BookingEvent {
  id: string;
  booking_id: string;
  from_status: string;
  to_status: string;
  actor_id: string;
  comment: string;
  created_at: string;
}

export interface InspectionCompare {
  rooms: string[];
  checkin: Record<string, string>;
  checkout: Record<string, string>;
}

export const getBooking = (id: string, token: string) =>
  apiFetch<Booking>(`/bookings/${id}`, {}, token);

export const createBooking = (data: CreateBookingPayload, token: string) =>
  apiFetch<Booking>('/bookings', { method: 'POST', body: JSON.stringify(data) }, token);

export const bookingAction = (id: string, action: string, token: string, comment = '') =>
  apiFetch<{ status: string }>(`/bookings/${id}/actions/${action}`, {
    method: 'POST',
    body: JSON.stringify({ comment }),
  }, token);

export const uploadInspection = (id: string, form: FormData, token: string) =>
  apiFetch<{ message: string }>(`/bookings/${id}/inspections`, { method: 'POST', body: form }, token);

export const compareInspection = (id: string, token: string) =>
  apiFetch<InspectionCompare>(`/bookings/${id}/compare`, {}, token);

export const openDispute = (id: string, reason: string, amount: number, photoIds: string[], token: string) =>
  apiFetch<{ message: string; dispute_id: string }>(`/bookings/${id}/disputes`, {
    method: 'POST',
    body: JSON.stringify({ reason, amount_claimed: amount, photo_ids: photoIds }),
  }, token);

export const resolveDispute = (bookingOrDisputeId: string, resolution: string, token: string) =>
  apiFetch<{ message: string }>(`/disputes/${bookingOrDisputeId}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolution }),
  }, token);

export const addReview = (id: string, rating: number, text: string, token: string) =>
  apiFetch<{ message: string }>(`/bookings/${id}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ rating, text }),
  }, token);

export const getBookingEvents = (id: string, token: string) =>
  apiFetch<BookingEvent[]>(`/bookings/${id}/events`, {}, token);
