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
  created_at: string;
}

export const getBooking = (id: string, token: string) =>
  apiFetch<Booking>(`/bookings/${id}`, {}, token);

export const createBooking = (data: {
  listing_id: string;
  date_from: string;
  date_to: string;
  total: number;
  deposit: number;
}, token: string) =>
  apiFetch<Booking>('/bookings', { method: 'POST', body: JSON.stringify(data) }, token);

export const bookingAction = (id: string, action: string, token: string, comment = '') =>
  apiFetch<{ status: string }>(`/bookings/${id}/actions/${action}`, {
    method: 'POST',
    body: JSON.stringify({ comment }),
  }, token);

export const uploadInspection = (id: string, _type: 'checkin' | 'checkout', form: FormData, token: string) =>
  apiFetch(`/bookings/${id}/inspections`, { method: 'POST', body: form }, token);

export const compareInspection = (id: string, token: string) =>
  apiFetch<{ rooms: string[]; checkin: Record<string, string>; checkout: Record<string, string> }>(`/bookings/${id}/compare`, {}, token);

export const openDispute = (id: string, reason: string, amount: number, photoIds: string[], token: string) =>
  apiFetch(`/bookings/${id}/disputes`, {
    method: 'POST',
    body: JSON.stringify({ reason, amount_claimed: amount, photo_ids: photoIds }),
  }, token);

export const resolveDispute = (id: string, resolution: string, token: string) =>
  apiFetch(`/disputes/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolution }),
  }, token);

export const addReview = (id: string, targetId: string, rating: number, text: string, token: string) =>
  apiFetch(`/bookings/${id}/reviews`, {
    method: 'POST',
    body: JSON.stringify({ target_id: targetId, rating, text }),
  }, token);

export const getBookingEvents = (id: string, token: string) =>
  apiFetch<Array<{ id: string; from_status: string; to_status: string; comment: string; created_at: string }>>(`/bookings/${id}/events`, {}, token);
