import { apiRequest, currentSessionScope, getAccessToken, refreshAccessToken, setAccessToken, type SessionScope } from "@/shared/http";
import type {
  LoginInput,
  SessionUser,
  TokenDto,
  UserDto,
} from "./types";

const cachedUsers: Record<"admin" | "store", SessionUser | null> = { admin: null, store: null };

function toSessionUser(dto: UserDto): SessionUser {
  return {
    id: dto.id,
    email: dto.email,
    fullName: dto.full_name,
    role: dto.role,
    roleName: dto.role_name,
    isActive: dto.is_active,
    permissions: dto.permissions,
  };
}

export async function login(input: LoginInput): Promise<void> {
  const scope = currentSessionScope();
  const token = await apiRequest<TokenDto>("POST", "/auth/login", input, scope);
  setAccessToken(token.access_token, scope);
  cachedUsers[scope] = null;
  await fetchMe(scope).catch(() => undefined);
}

export async function fetchMe(scope: SessionScope = currentSessionScope()): Promise<SessionUser> {
  const user = toSessionUser(await apiRequest<UserDto>("GET", "/auth/me", undefined, scope));
  cachedUsers[scope] = user;
  return user;
}

/** Khôi phục phiên: ưu tiên cache/accessToken đang có, chỉ gọi /auth/refresh khi cần. */
export async function restoreSession(): Promise<SessionUser | null> {
  const scope = currentSessionScope();
  if (cachedUsers[scope] && getAccessToken(scope)) {
    return cachedUsers[scope];
  }
  if (getAccessToken(scope)) {
    try {
      return await fetchMe(scope);
    } catch {
      cachedUsers[scope] = null;
    }
  }
  if (!(await refreshAccessToken(scope))) {
    cachedUsers[scope] = null;
    return null;
  }
  return fetchMe(scope);
}

export async function logout(): Promise<void> {
  const scope = currentSessionScope();
  try {
    await apiRequest<void>("POST", "/auth/logout", undefined, scope);
  } finally {
    setAccessToken(null, scope);
    cachedUsers[scope] = null;
  }
}
