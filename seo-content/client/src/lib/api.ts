import type { City, ArticleSummary, ArticleDetail, HealthStatus } from './types';

const BASE = import.meta.env.VITE_API_URL || '/api';

// Auth token — stored in memory after login, persisted in sessionStorage
let authToken: string | null = sessionStorage.getItem('admin_token');

export function setAuthToken(token: string) {
  authToken = token;
  sessionStorage.setItem('admin_token', token);
}

export function getAuthToken() {
  return authToken;
}

export function clearAuthToken() {
  authToken = null;
  sessionStorage.removeItem('admin_token');
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  const res = await fetch(`${BASE}${url}`, { headers, ...options });

  if (res.status === 401) {
    clearAuthToken();
    throw new Error('UNAUTHORIZED');
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  health: () => request<HealthStatus>('/health'),

  getCities: () => request<City[]>('/cities'),

  getArticles: (city: string) => request<ArticleSummary[]>(`/articles?city=${city}`),

  getArticle: (city: string, slug: string) => request<ArticleDetail>(`/articles/${city}/${slug}`),

  saveArticle: (city: string, slug: string, frontmatter: Record<string, any>, body: string) =>
    request<{ success: boolean; seoScore: number; seo: any; stats: any; git: { pushed: boolean; commitHash?: string; error?: string } }>(
      `/articles/${city}/${slug}`,
      { method: 'PUT', body: JSON.stringify({ frontmatter, body }) },
    ),

  exportCity: (city: string) => {
    window.open(`${BASE}/export/${city}`, '_blank');
  },
};
