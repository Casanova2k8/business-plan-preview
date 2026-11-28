import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/AuthLayout";
import { SignUpForm } from "@/components/AuthForms";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = { title: "Create an account · Business Plan Creator" };

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <AuthLayout title="Create your account" subtitle="Free while in beta. Your plans are saved to your account.">
      <SignUpForm />
    </AuthLayout>
  );
}
