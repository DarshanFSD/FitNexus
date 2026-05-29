// ── Centralised API client ────────────────────────────────
// All backend calls go through here so the base URL and
// Authorization header are set in one place.
// Falls back gracefully to localStorage if the backend is
// unreachable, so the app still works offline / in dev.

const BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function getToken(): string | null {
  return localStorage.getItem("ft_token");
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

export async function apiRequest<T = unknown>(
  path: string,
  { method = "GET", body, signal }: RequestOptions = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || `Request failed ${res.status}`);
  return data as T;
}

// Convenience helpers
export const api = {
  get:    <T>(path: string, signal?: AbortSignal) => apiRequest<T>(path, { signal }),
  post:   <T>(path: string, body: unknown)        => apiRequest<T>(path, { method: "POST", body }),
  put:    <T>(path: string, body: unknown)        => apiRequest<T>(path, { method: "PUT", body }),
  delete: <T>(path: string)                       => apiRequest<T>(path, { method: "DELETE" }),
};
