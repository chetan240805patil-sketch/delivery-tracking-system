import axios from 'axios';
import { clearStoredAuth, getStoredToken } from '../utils/authStorage.js';

const apiBaseUrl = import.meta.env.VITE_API_URL
  ?.replace(/\/+$/, '')
  .replace(/\/api$/i, '');

const api = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearStoredAuth();
      if (window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }
    return Promise.reject(error);
  },
);

export function getErrorMessage(error) {
  const response = error?.response?.data;
  if (response?.success === false && typeof response.message === 'string') {
    return response.message;
  }
  return error?.message || 'Something went wrong. Please try again.';
}

export default api;
