import Link from "next/link";
import { Logo } from "@/components/brand/Logo";
import { logoutAction } from "@/lib/actions/auth";

export function AdminHeader({ email }: { email?: string }) {
  return (
    <header className="border-b border-navy-light bg-navy">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5">
        <div className="flex items-center gap-7">
          <Logo href="/dashboard" muted />
          <nav className="hidden sm:block">
            <Link
              href="/dashboard"
              className="text-sm font-semibold text-white/80 transition-colors hover:text-white"
            >
              Dashboard
            </Link>
          </nav>
        </div>
        <div className="flex items-center gap-4">
          {email && <span className="hidden text-sm text-white/60 sm:inline">{email}</span>}
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-lg border border-white/20 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-brand"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
