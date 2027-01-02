"use client";

import { AuthForm } from "./AuthForm";

export function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  return <AuthForm staff onSuccess={onSuccess} />;
}
