const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type GeocodeItem = {
  displayName: string;
  address: string;
  lat: number;
  lng: number;
};

async function readError(res: Response) {
  try {
    const data = (await res.json()) as { message?: string | string[] };
    if (Array.isArray(data.message)) return data.message.join(", ");
    if (data.message) return data.message;
  } catch {
    /* ignore */
  }
  return `Request failed (${res.status})`;
}

export async function searchLocations(query: string): Promise<GeocodeItem[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(
    `${API_URL}/geocode/search?q=${encodeURIComponent(q)}`,
    { cache: "no-store" },
  );
  if (!res.ok) throw new Error(await readError(res));
  const data = (await res.json()) as { items?: GeocodeItem[] };
  return data.items ?? [];
}

export async function reverseGeocode(
  lat: number,
  lng: number,
): Promise<GeocodeItem | null> {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  });
  const res = await fetch(`${API_URL}/geocode/reverse?${params}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await readError(res));
  const data = (await res.json()) as { item?: GeocodeItem | null };
  return data.item ?? null;
}

export function googleMapsDirectionsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export function googleMapsViewUrl(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function googleMapsSearchUrl(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
