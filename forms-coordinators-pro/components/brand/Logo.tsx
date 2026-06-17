import Link from "next/link";

/** coordinators.pro wordmark. Text-based (we don't ship their raster logo). */
export function Logo({ href = "/", muted = false }: { href?: string; muted?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 focus-brand rounded-md">
      <span
        aria-hidden
        className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-white font-bold text-lg leading-none shadow-sm"
      >
        C
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`text-base font-bold tracking-tight ${muted ? "text-white" : "text-navy"}`}
        >
          The Coordinators
        </span>
        <span
          className={`text-[11px] font-medium tracking-wide ${
            muted ? "text-white/70" : "text-navy-soft"
          }`}
        >
          forms.coordinators.pro
        </span>
      </span>
    </Link>
  );
}
