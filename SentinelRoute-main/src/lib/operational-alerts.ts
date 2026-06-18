/**
 * operational-alerts.ts — CRUD for operational alerts.
 */

import { getDb } from "./mongodb";
import { deliverAlertToChannels } from "./alert-delivery";
import { ObjectId } from "mongodb";
import type { Db } from "mongodb";

export type AlertStatus = "active" | "acknowledged" | "resolved";

export interface OperationalAlert {
  alertId?: string;
  companyId?: string;
  shipmentId?: string;
  title: string;
  description?: string;
  severity?: number; // 0-100
  sourcePredictionId?: string;
  createdAt: string;
  createdBy?: string;
  status: AlertStatus;
  acknowledgedAt?: string;
  acknowledgedBy?: string;
  metadata?: Record<string, unknown>;
}

export async function createAlert(alert: Omit<OperationalAlert, 'createdAt' | 'status'> & { createdAt?: string }): Promise<string> {
  const db: Db = await getDb();
  const col = db.collection<OperationalAlert>('operational_alerts');
  const doc: OperationalAlert = {
    ...alert,
    createdAt: alert.createdAt ?? new Date().toISOString(),
    status: 'active',
  } as OperationalAlert;

  const res = await col.insertOne(doc as any);
  const alertId = String(res.insertedId);

  // If AUTO_DELIVER_ALERTS=1 is set, enqueue deliveries to configured channels.
  // Run delivery enqueue in background so API call remains fast and non-blocking.
  try {
    if (process.env.AUTO_DELIVER_ALERTS === '1') {
      const payload = { alertId, companyId: doc.companyId ?? '', title: doc.title, description: doc.description };
      // fire-and-forget
      Promise.resolve().then(() => deliverAlertToChannels(payload)).catch((e) => console.error('[alert-delivery] enqueue failed', e));
    }
  } catch (e) {
    console.error('[operational-alerts] delivery enqueue error', e);
  }
  return alertId;
}

export async function listAlerts(companyId: string, opts: { status?: AlertStatus; limit?: number } = {}): Promise<OperationalAlert[]> {
  const db = await getDb();
  const col = db.collection<OperationalAlert>('operational_alerts');
  const filter: Record<string, unknown> = { companyId };
  if (opts.status) filter.status = opts.status;
  const cursor = col.find(filter).sort({ createdAt: -1 });
  if (opts.limit) cursor.limit(opts.limit);
  return cursor.toArray();
}

export async function acknowledgeAlert(alertId: string, companyId: string, userId: string): Promise<boolean> {
  const db = await getDb();
  const col = db.collection<OperationalAlert>('operational_alerts');
  // Use updateOne for clearer typing
  const id = new ObjectId(alertId);
  const res = await col.updateOne(
    { _id: id, companyId },
    { $set: { status: 'acknowledged', acknowledgedAt: new Date().toISOString(), acknowledgedBy: userId } }
  );
  return res.matchedCount > 0;
}

export default { createAlert, listAlerts, acknowledgeAlert };
