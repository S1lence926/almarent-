import { apiFetch } from './client';

export const addToFavorites = (listingId: string, token: string) =>
  apiFetch(`/listings/${listingId}/favorite`, { method: 'POST' }, token);

export const removeFromFavorites = (listingId: string, token: string) =>
  apiFetch(`/listings/${listingId}/favorite`, { method: 'DELETE' }, token);

export const getMyFavorites = (token: string) => apiFetch('/favorites', {}, token);

export const checkFavorite = (listingId: string, token: string) =>
  apiFetch<{ is_favorite: boolean }>(`/listings/${listingId}/favorite`, {}, token);

// Алиасы под старые имена (ListingCard.tsx и другие компоненты их используют)
export const addFavorite = addToFavorites;
export const removeFavorite = removeFromFavorites;