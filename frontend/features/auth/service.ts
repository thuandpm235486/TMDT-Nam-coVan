import { apiRequest, currentSessionScope, getAccessToken, refreshAccessToken, setAccessToken, type SessionScope } from "@/shared/http";
import type {
  LoginInput,
  LoginResult,
  MfaSetupDto,
  MfaSetupInfo,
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
    mfaEnabled: Boolean(dto.mfa_enabled),
    permissions: dto.permissions,
  };
}

export async function login(input: LoginInput): Promise<LoginResult> {
  const scope = currentSessionScope();
  const token = await apiRequest<TokenDto>("POST", "/auth/login", input, scope);
  if (token.mfa_required && token.mfa_token) {
    return { mfaRequired: true, mfaToken: token.mfa_token };
  }
  setAccessToken(token.access_token, scope);
  cachedUsers[scope] = null;
  await fetchMe(scope).catch(() => undefined);
  return { mfaRequired: false, mfaToken: null };
}

export async function verifyMfaLogin(mfaToken: string, code: string): Promise<void> {
  const scope = currentSessionScope();
  const token = await apiRequest<TokenDto>("POST", "/auth/mfa/verify-login", {
    mfa_token: mfaToken,
    code,
  }, scope);
  setAccessToken(token.access_token, scope);
  cachedUsers[scope] = null;
  await fetchMe(scope).catch(() => undefined);
}

export async function setupMfa(): Promise<MfaSetupInfo> {
  const dto = await apiRequest<MfaSetupDto>("POST", "/auth/mfa/setup");
  return { secret: dto.secret, otpauthUri: dto.otpauth_uri };
}

export async function enableMfa(code: string): Promise<SessionUser> {
  const scope = currentSessionScope();
  const user = toSessionUser(await apiRequest<UserDto>("POST", "/auth/mfa/enable", { code }, scope));
  cachedUsers[scope] = user;
  return user;
}

export async function disableMfa(password: string, code: string): Promise<SessionUser> {
  const scope = currentSessionScope();
  const user = toSessionUser(
    await apiRequest<UserDto>("POST", "/auth/mfa/disable", { password, code }, scope),
  );
  cachedUsers[scope] = user;
  return user;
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
