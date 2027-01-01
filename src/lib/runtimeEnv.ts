/**
 * Runtime hosting helpers for root full-stack deploys (default) as well as
 * subpath static hosting (e.g., GitHub Pages at /Portal-kecamatan/) paired with
 * an optional external API origin (VITE_API_BASE_URL).
 *
 * When deployed at "/" without VITE_API_BASE_URL, every helper is a zero-cost no-op.
 */

const rawBase =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.BASE_URL || '/'
    : '/';
export const APP_BASE_PATH =
  rawBase === '/' ? '' : rawBase.replace(/\/+$/, '');

const rawApiBase =
  typeof import.meta !== 'undefined' && import.meta.env
    ? import.meta.env.VITE_API_BASE_URL || ''
    : '';
export const API_BASE_URL = rawApiBase.trim().replace(/\/+$/, '');

export function stripBasePath(pathname: string): string {
  if (!APP_BASE_PATH) return pathname || '/';
  if (pathname === APP_BASE_PATH) return '/';
  if (pathname.startsWith(`${APP_BASE_PATH}/`)) {
    return pathname.slice(APP_BASE_PATH.length) || '/';
  }
  return pathname || '/';
}

export function withBasePath(path: string): string {
  if (!APP_BASE_PATH) return path;
  if (!path.startsWith('/')) return `${APP_BASE_PATH}/${path}`;
  if (path === APP_BASE_PATH || path.startsWith(`${APP_BASE_PATH}/`)) return path;
  return `${APP_BASE_PATH}${path}`;
}

let fetchShimInstalled = false;

export function installRuntimeFetchShim(): void {
  if (fetchShimInstalled || typeof window === 'undefined' || !API_BASE_URL) {
    return;
  }
  fetchShimInstalled = true;
  const nativeFetch = window.fetch.bind(window);

  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (typeof input === 'string') {
      if (input.startsWith('/api/') || input.startsWith('/uploads/')) {
        return nativeFetch(`${API_BASE_URL}${input}`, init);
      }
    } else if (input instanceof URL) {
      if (
        input.origin === window.location.origin &&
        (input.pathname.startsWith('/api/') || input.pathname.startsWith('/uploads/'))
      ) {
        return nativeFetch(`${API_BASE_URL}${input.pathname}${input.search}`, init);
      }
    }
    return nativeFetch(input, init);
  };
}
