import axios from 'axios';

const api = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let isRefreshing = false;
let failedQueue: Array<{ resolve: (v: unknown) => void; reject: (e: unknown) => void }> = [];

const processQueue = (error: unknown) => {
  failedQueue.forEach(p => { error ? p.reject(error) : p.resolve(undefined); });
  failedQueue = [];
};

// ── CSRF token management ──────────────────────────────────────────────────
let csrfToken: string | null = null;

export async function fetchCsrfToken(): Promise<string> {
  try {
    const { data } = await axios.get('/api/v1/auth/csrf', { withCredentials: true });
    csrfToken = data.data?.token || data.token || null;
    return csrfToken || '';
  } catch {
    return '';
  }
}

// Fetch CSRF token on load
fetchCsrfToken();

// ── Request interceptor ────────────────────────────────────────────────────
const MUTATING_METHODS = ['post', 'put', 'patch', 'delete'];

api.interceptors.request.use((config) => {
  // Attach auth token & org ID
  const authState = JSON.parse(localStorage.getItem('nyife-auth') || '{}');
  const token = authState?.state?.accessToken;
  const orgId = authState?.state?.currentOrganizationId;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  if (orgId) config.headers['X-Organization-Id'] = orgId;

  // Attach CSRF token for mutating requests
  if (csrfToken && MUTATING_METHODS.includes(config.method || '')) {
    config.headers['X-CSRF-Token'] = csrfToken;
  }

  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(() => api(originalRequest));
      }
      originalRequest._retry = true;
      isRefreshing = true;
      try {
        await axios.post('/api/v1/auth/refresh', {}, { withCredentials: true });
        processQueue(null);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError);
        localStorage.removeItem('nyife-auth');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.error?.message || error.response?.data?.message || error.message;
  }
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred';
}
