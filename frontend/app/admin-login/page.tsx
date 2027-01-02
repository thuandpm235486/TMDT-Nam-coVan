"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthLayout } from "@/features/auth/components/AuthLayout";
import { LoginForm } from "@/features/auth/components/LoginForm";

export default function LoginPage() {
  const router = useRouter();

  useEffect(() => {
    router.prefetch("/admin/dashboard");
  }, [router]);

  return (
    <AuthLayout staff>
      <LoginForm onSuccess={() => router.replace("/admin/dashboard")} />
    </AuthLayout>
  );
}
