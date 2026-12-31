import { apiRequest } from "@/shared/http";

export type Profile = { full_name: string; email: string; phone: string; address: string };

export function getProfile() {
  return apiRequest<Profile>("GET", "/users/me/profile");
}

export function saveProfile(profile: Omit<Profile, "email">) {
  return apiRequest<Profile>("PUT", "/users/me/profile", profile);
}
