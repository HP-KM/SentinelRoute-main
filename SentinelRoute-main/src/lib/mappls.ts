/**
 * mappls.ts — thin adapter for Mappls incident/traffic feeds.
 *
 * Behavior:
 *  - If `MAPPLS_API_KEY` is set, attempts to call the configured API endpoint.
 *  - If not configured, returns an empty array (no-op) to preserve safety.
 */

import type { Incident } from "./incidents";

const API_KEY = process.env.MAPPLS_API_KEY;
const API_URL = process.env.MAPPLS_API_URL; // e.g. https://atlas.mappls.com/api/...

export async function fetchMapplsIncidents(bbox?: [number, number, number, number]): Promise<Incident[]> {
  if (!API_KEY || !API_URL) {
    console.info("[mappls] API key or URL not configured — returning empty incident set");
    return [];
  }

  try {
    const url = new URL(API_URL);
    if (bbox) url.searchParams.set("bbox", bbox.join(","));
    url.searchParams.set("api_key", API_KEY);

    const res = await fetch(url.toString(), { method: "GET" });
    if (!res.ok) {
      console.warn("[mappls] fetch failed:", res.status);
      return [];
    }

    const payload = await res.json();
    // Mappls payload formats vary — perform best-effort mapping to Incident type
    if (!Array.isArray(payload)) return [];

    const incidents: Incident[] = payload.map((p: any) => ({
      incidentId: String(p.id ?? p.incidentId ?? `mappls-${Math.random().toString(36).slice(2,8)}`),
      title: p.title ?? p.type ?? "Mappls Incident",
      description: p.description ?? undefined,
      category: (p.category as any) ?? "Unknown",
      severity: typeof p.severity === "number" ? p.severity : 50,
      confidence: typeof p.confidence === "number" ? p.confidence : 50,
      latitude: Number(p.lat ?? p.latitude ?? 0),
      longitude: Number(p.lon ?? p.longitude ?? 0),
      affectedRadius: typeof p.affectedRadius === "number" ? p.affectedRadius : undefined,
      startTime: p.startTime ?? new Date().toISOString(),
      lastUpdated: p.lastUpdated ?? new Date().toISOString(),
      expectedEndTime: p.expectedEndTime ?? undefined,
      source: "mappls",
      verifiedStatus: p.verified ? "verified" : "unverified",
      impactScore: typeof p.impactScore === "number" ? p.impactScore : undefined,
      recommendedAction: p.recommendedAction ?? undefined,
      companyId: undefined,
    }));

    return incidents;
  } catch (err) {
    console.error("[mappls] adapter error:", err);
    return [];
  }
}

export default { fetchMapplsIncidents };
