import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api/v1';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('enterprise_ai_token') || sessionStorage.getItem('enterprise_ai_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const orgId = localStorage.getItem('enterprise_ai_organization_id');
    if (orgId) {
      config.headers['X-Organization-Id'] = orgId;
    }
  }
  return config;
});
