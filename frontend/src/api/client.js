import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
const apiOrigin = baseURL.startsWith('http') ? baseURL.replace(/\/api$/, '') : '';

export const resolveFileUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${apiOrigin}${url.startsWith('/') ? url : `/${url}`}`;
};

let csrfTokenMemory = null;

export const setCsrfToken = (token) => {
  if (token) {
    csrfTokenMemory = token;
  }
};

export const getStoredCsrfToken = () => {
  if (csrfTokenMemory) return csrfTokenMemory;
  const match = document.cookie.match(/(?:^|;\s*)cc_csrf_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
};

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (config.data instanceof FormData) {
    delete config.headers['Content-Type'];
  }
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const token = getStoredCsrfToken();
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

let isRefreshing = false;
let refreshQueue = [];

const flushRefreshQueue = (error) => {
  refreshQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve();
  });
  refreshQueue = [];
};

api.interceptors.response.use(
  (response) => {
    const returnedCsrf = response.data?.data?.csrfToken;
    if (returnedCsrf) {
      setCsrfToken(returnedCsrf);
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      !originalRequest?._retry &&
      !originalRequest?.url?.includes('/auth/login') &&
      !originalRequest?.url?.includes('/auth/refresh') &&
      !originalRequest?.url?.includes('/auth/me')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push({ resolve, reject });
        }).then(() => api(originalRequest));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await api.post('/auth/refresh');
        const newCsrf = res.data?.data?.csrfToken;
        if (newCsrf) setCsrfToken(newCsrf);
        flushRefreshQueue(null);
        return api(originalRequest);
      } catch (refreshError) {
        flushRefreshQueue(refreshError);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export const extractErrorMessage = (err, fallback = 'Something went wrong') =>
  err?.response?.data?.message || err?.message || fallback;

export default api;
