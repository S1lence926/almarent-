import { apiFetch } from './client';
import type { BusyRange, Listing } from '../types';

export interface ListingFilters {
  city?: string;
  district?: string;
  q?: string;
  price_min?: number;
  price_max?: number;
  rooms?: number;
  sort?: string;
}

export interface ListingPayload {
  title: string;
  description: string;
  price: number;
  city: string;
  district: string;
  address: string;
  rooms: number;
  floor?: number;
  has_furniture: boolean;
  has_wifi: boolean;
  has_washer: boolean;
  latitude?: number;
  longitude?: number;
}

const toQuery = (filters: ListingFilters): string => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 0) return;
    params.append(key, String(value));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : '';
};

/** Бэкенд может вернуть null вместо пустого массива — приводим к предсказуемому виду. */
const normalizeListing = (listing: Listing): Listing => ({
  ...listing,
  photos: Array.isArray(listing.photos) ? listing.photos : [],
});

const normalizeListings = (listings: Listing[]): Listing[] =>
  Array.isArray(listings) ? listings.map(normalizeListing) : [];

export const getListings = (filters: ListingFilters = {}) =>
  apiFetch<Listing[]>(`/listings${toQuery(filters)}`).then(normalizeListings);

export const getListing = (id: string) =>
  apiFetch<Listing>(`/listings/${id}`).then(normalizeListing);

export const createListing = (data: ListingPayload, token: string) =>
  apiFetch<Listing>('/listings', { method: 'POST', body: JSON.stringify(data) }, token).then(normalizeListing);

export const updateListing = (id: string, data: ListingPayload, token: string) =>
  apiFetch<{ message: string }>(`/listings/${id}`, { method: 'PUT', body: JSON.stringify(data) }, token);

export const deleteListing = (id: string, token: string) =>
  apiFetch<{ message: string }>(`/listings/${id}`, { method: 'DELETE' }, token);

export const getMyListings = (token: string) =>
  apiFetch<Listing[]>('/my-listings', {}, token).then(normalizeListings);

export const getMapListings = (city?: string) =>
  apiFetch<Listing[]>(`/listings/map${city ? `?city=${encodeURIComponent(city)}` : ''}`).then(normalizeListings);

export const getAvailability = (listingId: string) =>
  apiFetch<{ busy: BusyRange[] }>(`/listings/${listingId}/availability`);

export const archiveListing = (id: string, token: string) =>
  apiFetch<{ message: string }>(`/listings/${id}/archive`, { method: 'POST' }, token);

export const restoreListing = (id: string, token: string) =>
  apiFetch<{ message: string }>(`/listings/${id}/restore`, { method: 'POST' }, token);

export const hardDeleteListing = (id: string, token: string) =>
  apiFetch<{ message: string }>(`/listings/${id}/hard`, { method: 'DELETE' }, token);

export const attachPhotoToListing = (id: string, url: string, isMain: boolean, token: string) =>
  apiFetch<{ message: string }>(
    `/listings/${id}/photos`,
    { method: 'POST', body: JSON.stringify({ url, is_main: isMain }) },
    token,
  );

// Алиас под старое имя, которым пользуется MapView.
export const getListingsForMap = getMapListings;
