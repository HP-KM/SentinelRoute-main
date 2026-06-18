/**
 * shipment-timelines.ts — immutable timeline events for shipments.
 *
 * Each timeline event is append-only. Use `appendTimelineEvent` to add events.
 */

import type { Db } from "mongodb";
import { getDb } from "./mongodb";

export interface TimelineEvent {
  id?: string;
  shipmentId: string;
  companyId?: string;
  type: string; // e.g., 'status_change', 'risk_update', 'incident_associated'
  payload?: Record<string, unknown>;
  createdAt: string; // ISO
  createdBy?: string; // user id or system
}

export async function appendTimelineEvent(ev: Omit<TimelineEvent, 'createdAt'> & { createdAt?: string }): Promise<void> {
  const db: Db = await getDb();
  const col = db.collection<TimelineEvent>('shipment_timelines');

  const doc: TimelineEvent = {
    ...ev,
    createdAt: ev.createdAt ?? new Date().toISOString(),
  };

  await col.insertOne(doc);
}

export async function listTimeline(shipmentId: string, companyId?: string, limit = 100): Promise<TimelineEvent[]> {
  const db = await getDb();
  const col = db.collection<TimelineEvent>('shipment_timelines');

  const filter: Record<string, unknown> = { shipmentId };
  if (companyId) filter.companyId = companyId;

  return col.find(filter).sort({ createdAt: -1 }).limit(limit).toArray();
}

export default { appendTimelineEvent, listTimeline };
