// auth.ts
import { apiFetch } from './client';

export const register = (data: any) => apiFetch('/auth/register', { method: 'POST', body: JSON.stringify(data) });
export const login = (data: any) => apiFetch('/auth/login', { method: 'POST', body: JSON.stringify(data) });
export const getMe = (token: string) => apiFetch('/me', {}, token);