export interface AccountUser {
  id: string;
  email: string;
  name: string | null;
  plan: 'starter' | 'pro' | null;
  subscriptionStatus: string | null;
  currentPeriodEnd: string | null;
  billingConfigured: boolean;
}

const TOKEN_KEY = 'estatepulse_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

/**
 * Attach the bearer token to same-origin /api requests so the existing tool
 * components keep working unchanged behind login.
 */
export function installAuthFetch() {
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const token = getToken();
    if (token && (url.startsWith('/api/') || url.includes('/api/'))) {
      const headers = new Headers(init?.headers);
      if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
      return original(input, { ...init, headers });
    }
    return original(input, init);
  };
}

async function postJson(path: string, body: unknown) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function signup(email: string, password: string, name?: string) {
  const data = await postJson('/api/auth/signup', { email, password, name });
  setToken(data.token);
  return data.user as AccountUser;
}

export async function login(email: string, password: string) {
  const data = await postJson('/api/auth/login', { email, password });
  setToken(data.token);
  return data.user as AccountUser;
}

export async function fetchMe(): Promise<AccountUser | null> {
  if (!getToken()) return null;
  const res = await fetch('/api/auth/me');
  if (!res.ok) {
    clearToken();
    return null;
  }
  const data = await res.json();
  return data.user as AccountUser;
}

export async function startCheckout(plan: 'starter' | 'pro') {
  const data = await postJson('/api/billing/checkout', { plan });
  if (data.url) window.location.href = data.url;
}

export async function openBillingPortal() {
  const data = await postJson('/api/billing/portal', {});
  if (data.url) window.location.href = data.url;
}
