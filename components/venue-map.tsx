"use client";

type Pin = { id: string; name: string; lat: number; lng: number };

export function VenueMap({
  pins,
  height = 280,
}: {
  pins: Pin[];
  height?: number;
}) {
  const usable = pins.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  if (usable.length === 0) {
    return (
      <div className="glass-inset px-4 py-8 text-center text-xs text-muted-2">
        No geocoded pins to map.
      </div>
    );
  }
  const lats = usable.map((p) => p.lat);
  const lngs = usable.map((p) => p.lng);
  const minLat = Math.min(...lats) - 0.008;
  const maxLat = Math.max(...lats) + 0.008;
  const minLng = Math.min(...lngs) - 0.01;
  const maxLng = Math.max(...lngs) + 0.01;
  const marker = usable[0];
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${marker.lat}%2C${marker.lng}`;

  return (
    <div className="glass overflow-hidden">
      <iframe title="Venue map" src={src} className="w-full border-0" style={{ height }} />
      <ul className="divide-y divide-[var(--hairline)] bg-white/50 px-3 py-2 text-xs">
        {usable.map((p) => (
          <li key={p.id} className="flex justify-between gap-3 py-1.5">
            <span className="font-medium text-ink">{p.name}</span>
            <a
              className="shrink-0 text-accent underline"
              href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`}
              target="_blank"
              rel="noreferrer"
            >
              Open
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
