import { apiFetch } from './client';
import type { User } from '../types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: 'tenant' | 'landlord';
}

export interface AuthResponse {
  token: string;
  user: User;
}

export const register = (data: RegisterPayload) =>
  apiFetch<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(data) });

export const login = (data: LoginPayload) =>
  apiFetch<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(data) });

export const getMe = (token: string) => apiFetch<User>('/me', {}, token);
