const KEY = "pdf_compare";

export function readCompare(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function writeCompare(ids: string[]) {
  localStorage.setItem(KEY, JSON.stringify([...new Set(ids)].slice(0, 4)));
}

export function toggleCompare(spaceId: string): string[] {
  const cur = readCompare();
  const next = cur.includes(spaceId) ? cur.filter((id) => id !== spaceId) : [...cur, spaceId].slice(0, 4);
  writeCompare(next);
  return next;
}
