/**
 * openweather.ts — lightweight adapter for OpenWeather alerts.
 *
 * Expects `OPENWEATHER_API_KEY` and optionally `OPENWEATHER_API_URL`.
 * Returns an array of `Incident` objects mapped from OpenWeather alerts.
 */

import type { Incident } from "./incidents";

const API_KEY = process.env.OPENWEATHER_API_KEY;
const API_URL = process.env.OPENWEATHER_API_URL ?? "https://api.openweathermap.org/data/2.5/onecall";

export async function fetchOpenWeatherIncidents(lat?: number, lon?: number): Promise<Incident[]> {
  if (!API_KEY || typeof lat !== "number" || typeof lon !== "number") {
    console.info("[openweather] API key or coordinates missing — returning empty incident set");
    return [];
  }

  try {
    const url = new URL(API_URL);
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lon));
    url.searchParams.set("appid", API_KEY);
    url.searchParams.set("exclude", "minutely,hourly,daily");

    const res = await fetch(url.toString());
    if (!res.ok) {
      console.warn("[openweather] fetch failed:", res.status);
      return [];
    }

    const payload = await res.json();
    const alerts = Array.isArray(payload.alerts) ? payload.alerts : [];

    const incidents: Incident[] = alerts.map((a: any) => ({
      incidentId: String(a.event ?? `ow-${Math.random().toString(36).slice(2,8)}`),
      title: a.event ?? "Weather Alert",
      description: a.description ?? undefined,
      category: "Weather",
      severity: 70,
      confidence: 80,
      latitude: lat,
      longitude: lon,
      startTime: new Date((a.start ?? Date.now()) * 1000).toISOString(),
      lastUpdated: new Date().toISOString(),
      expectedEndTime: a.end ? new Date(a.end * 1000).toISOString() : undefined,
      source: "openweather",
      verifiedStatus: "unverified",
      impactScore: undefined,
      recommendedAction: undefined,
      companyId: undefined,
    }));

    return incidents;
  } catch (err) {
    console.error("[openweather] adapter error:", err);
    return [];
  }
}

export default { fetchOpenWeatherIncidents };
