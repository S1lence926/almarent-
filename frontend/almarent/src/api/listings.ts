import { apiFetch } from './client';

export interface ListingFilters {
  district?: string;
  price_min?: number;
  price_max?: number;
  rooms?: number;
  sort?: string;
}

export const getListings = (filters: ListingFilters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== '' && v !== undefined && v !== null) params.append(k, String(v));
  });
  const qs = params.toString();
  return apiFetch(`/listings${qs ? `?${qs}` : ''}`);
};

export const getListing = (id: string) => apiFetch(`/listings/${id}`);

export const createListing = (data: any, token: string) =>
  apiFetch('/listings', { method: 'POST', body: JSON.stringify(data) }, token);

export const updateListing = (id: string, data: any, token: string) =>
  apiFetch(`/listings/${id}`, { method: 'PUT', body: JSON.stringify(data) }, token);

export const deleteListing = (id: string, token: string) =>
  apiFetch(`/listings/${id}`, { method: 'DELETE' }, token);

export const getMyListings = (token: string) => apiFetch('/my-listings', {}, token);

export const getMapListings = () => apiFetch('/listings/map');

export const archiveListing = (id: string, token: string) =>
  apiFetch(`/listings/${id}/archive`, { method: 'POST' }, token);

export const restoreListing = (id: string, token: string) =>
  apiFetch(`/listings/${id}/restore`, { method: 'POST' }, token);

export const hardDeleteListing = (id: string, token: string) =>
  apiFetch(`/listings/${id}/hard`, { method: 'DELETE' }, token);

export const attachPhotoToListing = (id: string, url: string, isMain: boolean, token: string) =>
  apiFetch(`/listings/${id}/photos`,
    { method: 'POST', body: JSON.stringify({ url, is_main: isMain }) }, token);
    // Алиас под старое имя (MapView.tsx его использует)
export const getListingsForMap = getMapListings;