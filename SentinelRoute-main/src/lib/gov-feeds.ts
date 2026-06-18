/**
 * gov-feeds.ts — lightweight aggregator for government RSS/JSON feeds.
 *
 * Configure `GOV_FEEDS_URLS` as a comma-separated list of feed endpoints.
 * Each feed is fetched and best-effort mapped to `Incident` objects.
 */

import type { Incident } from "./incidents";

const FEEDS = (process.env.GOV_FEEDS_URLS ?? "").split(",").map(s => s.trim()).filter(Boolean);

async function fetchUrl(u: string) {
  try {
    const res = await fetch(u, { method: "GET" });
    if (!res.ok) return null;
    const text = await res.text();
    // Try JSON first
    try { return JSON.parse(text); } catch {}
    // Fallback: return raw text for callers that parse RSS externally
    return { raw: text };
  } catch (err) {
    console.warn("[gov-feeds] fetch error for", u, err);
    return null;
  }
}

export async function fetchGovIncidents(bbox?: [number, number, number, number]): Promise<Incident[]> {
  if (FEEDS.length === 0) {
    console.info("[gov-feeds] no configured feeds — returning empty incident set");
    return [];
  }

  const all: Incident[] = [];

  await Promise.all(FEEDS.map(async (u) => {
    const payload = await fetchUrl(u);
    if (!payload) return;

    // Best-effort mapping for common shapes: arrays of events or GeoJSON
    if (Array.isArray(payload)) {
      for (const p of payload) {
        all.push(mapToIncident(p));
      }
      return;
    }

    if (payload.features && Array.isArray(payload.features)) {
      for (const f of payload.features) all.push(mapToIncident(f));
      return;
    }

    // If JSON root contains items/events
    if (payload.items || payload.events) {
      const list = payload.items ?? payload.events;
      for (const p of list) all.push(mapToIncident(p));
      return;
    }

    // Fallback: try to parse raw text for simple patterns — skip for now
  }));

  return all.filter(Boolean);
}

function mapToIncident(p: any): Incident {
  const coords = (p.geometry && p.geometry.coordinates) || (p.location && [p.location.lon, p.location.lat]) || [];
  const lon = Number(coords?.[0] ?? p.lon ?? p.longitude ?? 0);
  const lat = Number(coords?.[1] ?? p.lat ?? p.latitude ?? 0);

  return {
    incidentId: String(p.id ?? p.eventId ?? `gov-${Math.random().toString(36).slice(2,8)}`),
    title: p.title ?? p.headline ?? p.event ?? "Government Alert",
    description: p.description ?? p.summary ?? undefined,
    category: p.category ?? "PublicSafety",
    severity: typeof p.severity === "number" ? p.severity : 55,
    confidence: typeof p.confidence === "number" ? p.confidence : 60,
    latitude: lat,
    longitude: lon,
    affectedRadius: p.radius ?? undefined,
    startTime: p.start ?? p.published ?? new Date().toISOString(),
    lastUpdated: p.updated ?? new Date().toISOString(),
    expectedEndTime: p.end ?? undefined,
    source: p.source ?? "gov",
    verifiedStatus: p.verified ? "verified" : "unverified",
    impactScore: p.impact ?? undefined,
    recommendedAction: p.action ?? undefined,
    companyId: undefined,
  } as Incident;
}

export default { fetchGovIncidents };
