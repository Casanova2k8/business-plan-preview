import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { SignInForm } from "@/components/AuthForms";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in · Business Plan Creator" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to pick up your plans where you left off.">
      <SignInForm />
    </AuthLayout>
  );
}
