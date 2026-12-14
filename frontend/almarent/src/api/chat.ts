import { apiFetch } from './client';
import type { Chat, Message } from '../types';

export const startChat = (listingId: string, token: string) =>
  apiFetch<Chat>('/chats', { method: 'POST', body: JSON.stringify({ listing_id: listingId }) }, token);

export const getMyChats = (token: string) => apiFetch<Chat[]>('/chats', {}, token);

export const getMessages = (chatId: string, token: string, limit = 50, offset = 0) =>
  apiFetch<Message[]>(`/chats/${chatId}/messages?limit=${limit}&offset=${offset}`, {}, token);

export const sendMessage = (chatId: string, content: string, token: string) =>
  apiFetch<Message>(`/chats/${chatId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  }, token);
