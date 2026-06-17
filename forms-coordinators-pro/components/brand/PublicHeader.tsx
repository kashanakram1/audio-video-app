import { Logo } from "@/components/brand/Logo";

export function PublicHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-5">
        <Logo />
        <a
          href="https://coordinators.pro"
          className="text-sm font-semibold text-navy-soft transition-colors hover:text-brand focus-brand rounded-md"
        >
          coordinators.pro&nbsp;&rarr;
        </a>
      </div>
    </header>
  );
}
