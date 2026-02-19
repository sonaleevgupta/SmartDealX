// frontend/src/lib/auth.ts
// Central auth helpers used across the whole frontend

export function getToken(): string | null {
  return localStorage.getItem("sdx_token");
}

export function setToken(token: string) {
  localStorage.setItem("sdx_token", token);
}

export function removeToken() {
  localStorage.removeItem("sdx_token");
  localStorage.removeItem("sdx_user");
}

export function getUser(): { id: string; username: string; email: string; role: string } | null {
  const u = localStorage.getItem("sdx_user");
  return u ? JSON.parse(u) : null;
}

export function setUser(user: object) {
  localStorage.setItem("sdx_user", JSON.stringify(user));
}

export function isAdmin(): boolean {
  return getUser()?.role === "admin";
}

export function isLoggedIn(): boolean {
  return !!getToken();
}

/** Build auth headers for fetch calls */
export function authHeaders(isJson = true): Record<string, string> {
  const token = getToken();
  const h: Record<string, string> = {};
  if (isJson) h["Content-Type"] = "application/json";
  if (token)  h["Authorization"] = `Bearer ${token}`;
  return h;
}

/** Generic API helper – throws on non-ok responses */
export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string> || {}),
  };
  if (!(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { ...options, headers });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}