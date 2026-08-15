import type { CommuteMode, EventFormat, TrustLevel } from "./types";

export function trustLabel(trust: TrustLevel, selfContradicted = false): string {
  if (selfContradicted) return "Needs a call";
  if (trust === "verified") return "Verified";
  if (trust === "likely") return "Likely";
  return "Needs a call";
}

export function modeDisclosed(mode: CommuteMode): string {
  return mode === "walk"
    ? "Walking times · pedestrian estimate (ORS when configured, else haversine)"
    : "Driving times · road estimate (ORS when configured, else haversine)";
}

export function formatMinutes(minutes: number, mode: CommuteMode): string {
  const rounded = Math.max(1, Math.round(minutes));
  return `${rounded} min ${mode === "walk" ? "walk" : "drive"}`;
}

export function formatMeters(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1609.34).toFixed(1)} mi`;
}

export function formatFormat(format: EventFormat): string {
  return format === "seated" ? "Seated dinner" : "Reception / happy hour";
}

export function formatPrice(amount: number | null, currency = "USD"): string {
  if (amount == null) return "Needs a call";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function rejectLabel(reason: string): string {
  const map: Record<string, string> = {
    too_small: "Too small",
    outside_commute: "Outside commute",
    wrong_format: "Wrong format",
    closed: "Closed",
    eligibility: "Eligibility block",
    requires_permit: "Permit / no alcohol",
    service_format: "Service format",
    address_unresolved: "Address unresolved",
    buyout_only_too_large: "Buyout-only / too large",
  };
  return map[reason] ?? reason;
}
