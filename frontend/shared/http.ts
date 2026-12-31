// HTTP client dùng chung: gắn token, tự refresh khi 401, ném ApiError. Không chứa nghiệp vụ.
const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8001/api/v1")
  .replace(/\/+$/, "")
  .replace(/\/api\/v1$/, "") + "/api/v1";

export function resolveMediaUrl(url: string): string {
  return url.startsWith("/api/v1/product-images/") ? API_BASE.replace(/\/api\/v1$/, "") + url : url;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Access token chỉ giữ trong bộ nhớ (không localStorage). Refresh token nằm trong cookie HttpOnly.
export type SessionScope = "admin" | "store";
export function currentSessionScope(): SessionScope {
  return typeof window !== "undefined" && /^\/admin(?:\/|-login|$)/.test(window.location.pathname) ? "admin" : "store";
}
const accessTokens: Record<SessionScope, string | null> = { admin: null, store: null };
const refreshInFlight: Record<SessionScope, Promise<boolean> | null> = { admin: null, store: null };

export function getAccessToken(scope: SessionScope = currentSessionScope()): string | null {
  return accessTokens[scope];
}

export function setAccessToken(token: string | null, scope: SessionScope = currentSessionScope()): void {
  accessTokens[scope] = token;
}

function formatDetail(detail: unknown): string {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        const msg = (item as { msg?: unknown }).msg;
        return typeof msg === "string" ? msg : "Dữ liệu không hợp lệ";
      })
      .join("; ");
  }
  return "Có lỗi xảy ra";
}

async function send(method: HttpMethod, path: string, body: unknown, scope: SessionScope): Promise<Response> {
  const headers = new Headers();
  headers.set("X-Session-Scope", scope);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  if (accessTokens[scope]) headers.set("Authorization", `Bearer ${accessTokens[scope]}`);
  try {
    return await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: "include",
    });
  } catch {
    throw new ApiError(0, "Không kết nối được máy chủ");
  }
}

/** Xin access token mới từ refresh token trong cookie (gộp nhiều request 401 đồng thời). */
export async function refreshAccessToken(scope: SessionScope = currentSessionScope()): Promise<boolean> {
  if (refreshInFlight[scope]) return refreshInFlight[scope];
  refreshInFlight[scope] = (async () => {
    const res = await send("POST", "/auth/refresh", undefined, scope).catch(() => null);
    if (!res || !res.ok) {
      accessTokens[scope] = null;
      return false;
    }
    const data = (await res.json()) as { access_token: string };
    accessTokens[scope] = data.access_token;
    return true;
  })().finally(() => {
    refreshInFlight[scope] = null;
  });
  return refreshInFlight[scope];
}

const NO_REFRESH_PATHS = new Set(["/auth/login", "/auth/mfa/verify-login", "/auth/refresh", "/auth/logout"]);

export async function apiRequest<T>(method: HttpMethod, path: string, body?: unknown, scope: SessionScope = currentSessionScope()): Promise<T> {
  let res = await send(method, path, body, scope);
  if (res.status === 401 && !NO_REFRESH_PATHS.has(path) && (await refreshAccessToken(scope))) {
    res = await send(method, path, body, scope);
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { detail?: unknown } | null;
    throw new ApiError(res.status, formatDetail(data?.detail));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function uploadProductImage(file: File): Promise<string> {
  const scope = currentSessionScope();
  const upload = async () => {
    const headers = new Headers({ "Content-Type": file.type || "application/octet-stream", "X-Session-Scope": scope });
    if (accessTokens[scope]) headers.set("Authorization", `Bearer ${accessTokens[scope]}`);
    try {
      return await fetch(`${API_BASE}/admin/product-images`, { method: "POST", headers, body: file, credentials: "include" });
    } catch {
      throw new ApiError(0, "Không kết nối được máy chủ");
    }
  };
  let res = await upload();
  if (res.status === 401 && await refreshAccessToken(scope)) res = await upload();
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { detail?: unknown } | null;
    throw new ApiError(res.status, formatDetail(data?.detail));
  }
  return ((await res.json()) as { url: string }).url;
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Có lỗi xảy ra";
}
