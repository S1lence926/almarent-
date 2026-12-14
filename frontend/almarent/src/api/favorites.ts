import { apiFetch } from './client';
import type { Listing } from '../types';

export const addToFavorites = (listingId: string, token: string) =>
  apiFetch<{ message: string }>(`/listings/${listingId}/favorite`, { method: 'POST' }, token);

export const removeFromFavorites = (listingId: string, token: string) =>
  apiFetch<{ message: string }>(`/listings/${listingId}/favorite`, { method: 'DELETE' }, token);

export const getMyFavorites = (token: string) => apiFetch<Listing[]>('/favorites', {}, token);

export const checkFavorite = (listingId: string, token: string) =>
  apiFetch<{ is_favorite: boolean }>(`/listings/${listingId}/favorite`, {}, token);

// Алиасы под старые имена, которые используются в карточке объявления.
export const addFavorite = addToFavorites;
export const removeFavorite = removeFromFavorites;
