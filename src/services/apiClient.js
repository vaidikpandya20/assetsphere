/**
 * API Client (Express + PostgreSQL Backend)
 * ---------------------------------------------------------------------------
 * Uses Vite proxy `/api/v1` -> `http://localhost:5000/api/v1` in development
 * so HTTP-only SameSite=Lax cookies and CSRF tokens work securely same-origin.
 */

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

let inMemoryCsrfToken = null;

export function setCsrfToken(token) {
  inMemoryCsrfToken = token || null;
}

function readCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export class ApiError extends Error {
  constructor(message, status, code = 'ERROR', details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(endpoint, options = {}) {
  const { method = 'GET', headers = {}, body, ...rest } = options;
  const isUnsafe = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method.toUpperCase());
  const csrfToken = inMemoryCsrfToken || readCookie('assetsphere_csrf');

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    credentials: 'include',
    ...rest,
    headers: {
      'Content-Type': 'application/json',
      ...(isUnsafe && csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    throw new ApiError(
      data?.message || `Request failed with status ${response.status}`,
      response.status,
      data?.error || 'REQUEST_ERROR',
      data?.details || null
    );
  }

  return data;
}

export { API_BASE_URL };
