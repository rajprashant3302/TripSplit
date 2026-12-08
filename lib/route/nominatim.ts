export interface PlaceSuggestion {
  id: string;
  name: string;
  displayName: string;
  lat: number;
  lng: number;
}

const MIN_INTERVAL_MS = 1000;
const REQUEST_TIMEOUT_MS = 5000;

let lastRequestAt = 0;

/**
 * Queries OpenStreetMap Nominatim with client-side rate-limiting (>= 1 req/sec)
 * and a 5s abort timeout. Returns an empty list or throws cleanly so manual entry
 * can always proceed if Nominatim fails or the user is offline.
 */
export async function searchNominatimPlaces(
  query: string,
  signal?: AbortSignal
): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const now = Date.now();
  const waitMs = Math.max(0, MIN_INTERVAL_MS - (now - lastRequestAt));
  if (waitMs > 0) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, waitMs);
      if (signal) {
        signal.addEventListener(
          "abort",
          () => {
            clearTimeout(timer);
            reject(new DOMException("Aborted", "AbortError"));
          },
          { once: true }
        );
      }
    });
  }

  lastRequestAt = Date.now();

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onParentAbort = () => controller.abort();
  signal?.addEventListener("abort", onParentAbort, { once: true });

  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "5");
    url.searchParams.set("q", trimmed);

    const res = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Place lookup returned ${res.status}`);
    }

    const raw = (await res.json()) as Array<{
      place_id: number;
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
    }>;

    return raw
      .map((item) => {
        const lat = Number.parseFloat(item.lat);
        const lng = Number.parseFloat(item.lon);
        const primaryName = item.name?.trim() || item.display_name.split(",")[0]?.trim() || trimmed;
        return {
          id: String(item.place_id),
          name: primaryName,
          displayName: item.display_name,
          lat,
          lng,
        };
      })
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng));
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", onParentAbort);
  }
}
