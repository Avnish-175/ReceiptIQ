import { create } from 'zustand';

const storedToken = localStorage.getItem('receiptiq_token');
const storedUserRaw = localStorage.getItem('receiptiq_user');
const storedUser = storedUserRaw ? JSON.parse(storedUserRaw) : null;

export const useAuthStore = create((set) => ({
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
