import type { TrustLevel } from "@/lib/types";
import { trustLabel } from "@/lib/format";
import { cn } from "@/lib/cn";

export function trustClass(level: TrustLevel | string | null | undefined) {
  if (level === "verified") {
    return "bg-[var(--trust-verified-bg)] text-trust-verified border-[var(--trust-verified-border)]";
  }
  if (level === "likely") {
    return "bg-[var(--trust-likely-bg)] text-trust-likely border-[var(--trust-likely-border)]";
  }
  return "bg-[var(--trust-call-bg)] text-trust-call border-[var(--trust-call-border)] border-dashed";
}

export function TrustPill({
  level,
  selfContradicted,
  prefix,
}: {
  level: TrustLevel | string | null | undefined;
  selfContradicted?: boolean;
  prefix?: string;
}) {
  const copy = trustLabel(
    level === "verified" || level === "likely" ? level : "unverified",
    selfContradicted,
  );
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        trustClass(selfContradicted ? "unverified" : level),
      )}
    >
      {prefix ? `${prefix}: ${copy}` : copy}
    </span>
  );
}
