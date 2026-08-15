"use client";

export function AudioPlayer({
  src,
  label = "Call recording",
}: {
  src: string | null | undefined;
  label?: string;
}) {
  if (!src) {
    return (
      <div className="glass-inset px-4 py-3 text-xs text-muted">
        No recording on this session yet. Live audio lands with Phase 3 voice.
      </div>
    );
  }
  return (
    <div className="glass-inset px-4 py-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-2">{label}</p>
      <audio controls src={src} className="w-full" preload="metadata">
        Your browser cannot play this recording.
      </audio>
    </div>
  );
}
