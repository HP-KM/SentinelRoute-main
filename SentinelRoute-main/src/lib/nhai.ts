/**
 * nhai.ts — adapter for NHAI / INFRA incident feeds.
 *
 * Expects `NHAI_API_URL` environment variable that accepts a `bbox` query param
 * (minLon,minLat,maxLon,maxLat) or returns a list of features with coordinates.
 */

import type { Incident } from "./incidents";

const API_URL = process.env.NHAI_API_URL;

export async function fetchNhaiIncidents(bbox?: [number, number, number, number]): Promise<Incident[]> {
  if (!API_URL) {
    console.info("[nhai] NHAI_API_URL not configured — returning empty incident set");
    return [];
  }

  try {
    const url = new URL(API_URL);
    if (bbox) url.searchParams.set("bbox", bbox.join(","));

    const res = await fetch(url.toString(), { method: "GET" });
    if (!res.ok) {
      console.warn("[nhai] fetch failed:", res.status);
      return [];
    }

    const payload = await res.json();
    const items = Array.isArray(payload) ? payload : (payload.features ?? []);

    const incidents: Incident[] = items.map((it: any) => {
      const coords = (it.geometry && it.geometry.coordinates) || (it.location && [it.location.lon, it.location.lat]) || [];
      const lon = Number(coords?.[0] ?? it.lon ?? it.longitude ?? 0);
      const lat = Number(coords?.[1] ?? it.lat ?? it.latitude ?? 0);

      return {
        incidentId: String(it.id ?? it.incident_id ?? `nhai-${Math.random().toString(36).slice(2,8)}`),
        title: it.title ?? it.type ?? "NHAI Incident",
        description: it.description ?? it.notes ?? undefined,
        category: it.category ?? "Infrastructure",
        severity: typeof it.severity === "number" ? it.severity : 60,
        confidence: typeof it.confidence === "number" ? it.confidence : 60,
        latitude: lat,
        longitude: lon,
        affectedRadius: it.radius ?? undefined,
        startTime: it.startTime ?? it.time ?? new Date().toISOString(),
        lastUpdated: it.updated_at ?? new Date().toISOString(),
        expectedEndTime: it.endTime ?? undefined,
        source: "nhai",
        verifiedStatus: it.verified ? "verified" : "unverified",
        impactScore: it.impact ?? undefined,
        recommendedAction: it.recommendedAction ?? undefined,
        companyId: undefined,
      } as Incident;
    });

    return incidents;
  } catch (err) {
    console.error("[nhai] adapter error:", err);
    return [];
  }
}

export default { fetchNhaiIncidents };
