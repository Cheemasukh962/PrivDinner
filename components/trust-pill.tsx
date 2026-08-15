import type { TrustLevel } from "@/lib/types";
import { trustLabel } from "@/lib/format";
import { cn } from "@/lib/cn";

export function trustClass(level: TrustLevel | string | null | undefined) {
  if (level === "verified") return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (level === "likely") return "bg-amber-50 text-amber-700 border-amber-200";
  return "bg-red-50 text-red-700 border-red-200 border-dashed";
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
