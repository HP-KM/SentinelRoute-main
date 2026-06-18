/**
 * incidents.ts — Incident ingestion and query helpers for Module 3.
 *
 * Stores canonical incidents in the `incidents` collection.
 * All documents are company-scoped and idempotent by `incidentId`.
 */

import type { Db } from "mongodb";
import { getDb } from "./mongodb";

export type IncidentCategory =
  | "Weather"
  | "Traffic"
  | "RoadClosure"
  | "Accident"
  | "Construction"
  | "Political"
  | "PublicEvent"
  | "NaturalDisaster"
  | "Restriction"
  | "Unknown";

export interface Incident {
  incidentId: string;
  title: string;
  description?: string;
  category: IncidentCategory;
  severity: number; // 0-100
  confidence: number; // 0-100
  latitude: number;
  longitude: number;
  affectedRadius?: number; // meters
  startTime: string; // ISO UTC
  lastUpdated: string; // ISO UTC
  expectedEndTime?: string; // ISO UTC
  source: string;
  verifiedStatus?: "unverified" | "verified" | "false_positive";
  impactScore?: number; // 0-100
  recommendedAction?: string;
  companyId?: string; // tenant scope
  location?: { type: "Point"; coordinates: [number, number] };
}

export async function upsertIncident(incident: Incident): Promise<void> {
  const db: Db = await getDb();
  const col = db.collection<Incident>("incidents");

  // Ensure a GeoJSON location if lat/lng present
  if (typeof incident.latitude === "number" && typeof incident.longitude === "number") {
    incident.location = { type: "Point", coordinates: [incident.longitude, incident.latitude] };
  }

  // idempotent upsert by incidentId and companyId (companyId may be undefined for public incidents)
  const filter: Record<string, unknown> = { incidentId: incident.incidentId };
  if (typeof incident.companyId === "string") filter.companyId = incident.companyId;

  await col.updateOne(filter, { $set: { ...incident } }, { upsert: true });
}

export interface IncidentQuery {
  companyId?: string;
  category?: Incident["category"];
  severityMin?: number;
  severityMax?: number;
  since?: string; // ISO
  bbox?: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  limit?: number;
}

export async function listIncidents(q: IncidentQuery = {}): Promise<Incident[]> {
  const db = await getDb();
  const col = db.collection<Incident>("incidents");

  const filter: Record<string, unknown> = {};
  if (q.companyId) filter.companyId = q.companyId;
  if (q.category) filter.category = q.category;
  if (typeof q.severityMin === "number" || typeof q.severityMax === "number") {
    filter.severity = {} as Record<string, number>;
    if (typeof q.severityMin === "number") (filter.severity as any).$gte = q.severityMin;
    if (typeof q.severityMax === "number") (filter.severity as any).$lte = q.severityMax;
  }
  if (q.since) filter.lastUpdated = { $gte: q.since };
  if (q.bbox) {
    const [minLng, minLat, maxLng, maxLat] = q.bbox;
    filter.location = {
      $geoWithin: { $box: [[minLng, minLat], [maxLng, maxLat]] },
    };
  }

  const cursor = col.find(filter).sort({ startTime: -1 });
  if (q.limit) cursor.limit(q.limit);

  return cursor.toArray();
}

export default {
  upsertIncident,
  listIncidents,
};
