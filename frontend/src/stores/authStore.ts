import { create } from 'zustand';
import type { User } from '../types';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
}

const storedToken = localStorage.getItem('receiptiq_token');
const storedUserRaw = localStorage.getItem('receiptiq_user');
const storedUser: User | null = storedUserRaw ? JSON.parse(storedUserRaw) : null;

export const useAuthStore = create<AuthState>((set) => ({
  user: storedUser,
  token: storedToken,
  isAuthenticated: Boolean(storedToken),
  setAuth: (user, token) => {
    localStorage.setItem('receiptiq_token', token);
    localStorage.setItem('receiptiq_user', JSON.stringify(user));
    set({ user, token, isAuthenticated: true });
  },
  setUser: (user) => {
    localStorage.setItem('receiptiq_user', JSON.stringify(user));
    set({ user });
  },
  logout: () => {
    localStorage.removeItem('receiptiq_token');
    localStorage.removeItem('receiptiq_user');
    set({ user: null, token: null, isAuthenticated: false });
  },
}));
