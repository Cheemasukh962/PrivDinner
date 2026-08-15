import Link from "next/link";
import type { ReactNode } from "react";

export function AppShell({
  children,
  end,
}: {
  children: ReactNode;
  end?: ReactNode;
}) {
  return (
    <div className="min-h-[100dvh]">
      <header className="sticky top-0 z-30 px-4 pt-3 pb-1">
        <div className="glass glass-tight mx-auto flex h-12 max-w-5xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="brand-mark" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <span className="text-[13px] font-semibold tracking-tight text-ink">
              Private Dining Finder
            </span>
          </Link>
          <div className="text-[11px] font-medium text-muted">
            {end ?? "Research · not a booking engine"}
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
