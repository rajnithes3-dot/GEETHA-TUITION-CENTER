// Auth token is kept strictly in JS memory (never stored in localStorage/sessionStorage)
let authToken: string | null = null;
let sessionExpiry: number | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setSessionToken(token: string | null, expiresAt: number | null = null) {
  authToken = token;
  sessionExpiry = expiresAt;
}

export function getSessionToken(): string | null {
  if (sessionExpiry && Date.now() > sessionExpiry) {
    authToken = null;
    sessionExpiry = null;
    return null;
  }
  return authToken;
}

export function setOnUnauthorized(cb: () => void) {
  onUnauthorizedCallback = cb;
}

export async function apiFetch<T = unknown>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  const token = getSessionToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  if (res.status === 401 && token && onUnauthorizedCallback) {
    onUnauthorizedCallback();
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as {error: unknown}).error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }

  return data as T;
}

export function getSafeAssetUrl(url: string | undefined | null): string {
  if (!url) return '';
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  return '';
}
