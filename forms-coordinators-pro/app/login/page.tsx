import type { Metadata } from "next";
import { Logo } from "@/components/brand/Logo";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = {
  title: "Admin Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ redirect?: string }>;
}) {
  const { redirect } = await searchParams;
  const redirectTo = redirect && redirect.startsWith("/") ? redirect : "/dashboard";

  return (
    <main className="flex flex-1 items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex justify-center">
          <Logo href="/login" />
        </div>
        <div className="rounded-card border border-line bg-white p-7 shadow-sm">
          <h1 className="mb-1 text-xl font-bold text-navy">Admin sign in</h1>
          <p className="mb-5 text-sm text-navy-soft">Sign in to review form submissions.</p>
          <LoginForm redirectTo={redirectTo} />
        </div>
        <p className="mt-4 text-center text-xs text-navy-soft">
          For The Coordinators staff only.
        </p>
      </div>
    </main>
  );
}
