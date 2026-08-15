import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Tone = "default" | "strong" | "inset";

export function GlassPanel({
  tone = "default",
  className,
  ...props
}: HTMLAttributes<HTMLDivElement> & { tone?: Tone }) {
  return (
    <div
      className={cn(
        tone === "strong" ? "glass-strong" : tone === "inset" ? "glass-inset" : "glass",
        className,
      )}
      {...props}
    />
  );
}
