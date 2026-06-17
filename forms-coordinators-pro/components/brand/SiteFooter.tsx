export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line bg-white">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-2 px-5 py-6 text-xs text-navy-soft sm:flex-row">
        <p>&copy; {new Date().getFullYear()} The Coordinators. All rights reserved.</p>
        <div className="flex items-center gap-4">
          <a href="https://coordinators.pro/privacy" className="hover:text-brand">
            Privacy Policy
          </a>
          <a href="https://coordinators.pro/terms" className="hover:text-brand">
            Terms &amp; Conditions
          </a>
        </div>
      </div>
    </footer>
  );
}
