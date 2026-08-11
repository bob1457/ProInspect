declare global {
  interface ImportMetaEnv {
    readonly VITE_API_BASE_URL?: string;
  }

  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8001';

const TOKEN_KEY = 'proinspect_token';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

export interface ApiUser {
  id: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  image?: string | null;
  push_token?: string | null;
  created_at?: string | null;
}

export interface ApiAuthResponse {
  user: ApiUser;
  token: string;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let detail = `Request failed (${response.status})`;
    try {
      const body = await response.json();
      if (typeof body.detail === 'string') {
        detail = body.detail;
      }
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export function login(email: string, password: string): Promise<ApiAuthResponse> {
  return request<ApiAuthResponse>('/api/v1/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function register(name: string, email: string, password: string): Promise<ApiAuthResponse> {
  return request<ApiAuthResponse>('/api/v1/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function fetchMe(): Promise<ApiUser> {
  return request<ApiUser>('/api/v1/users/me');
}

export function updateProfile(payload: { name?: string; image?: string }): Promise<ApiUser> {
  return request<ApiUser>('/api/v1/users/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function changePassword(current_password: string, new_password: string): Promise<{ message: string }> {
  return request<{ message: string }>('/api/v1/users/me/change-password', {
    method: 'POST',
    body: JSON.stringify({ current_password, new_password }),
  });
}
