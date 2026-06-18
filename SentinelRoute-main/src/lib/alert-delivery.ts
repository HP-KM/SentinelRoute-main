import { getDb } from './mongodb';

export type NotificationChannel = {
  channelId: string;
  companyId: string;
  type: 'email' | 'sms' | 'push' | 'webhook';
  destination: string; // email address, phone, push token, or webhook URL
  name?: string;
  createdAt?: string;
};

export async function registerChannel(ch: NotificationChannel) {
  const db = await getDb();
  const now = new Date().toISOString();
  await db.collection('notification_channels').updateOne(
    { companyId: ch.companyId, channelId: ch.channelId },
    { $set: { ...ch, createdAt: now } },
    { upsert: true }
  );
  return ch.channelId;
}

export async function listChannels(companyId: string) {
  const db = await getDb();
  return db.collection<NotificationChannel>('notification_channels').find({ companyId }).toArray();
}

export type DeliveryResult = {
  deliveryId: string;
  channelId: string;
  status: 'queued' | 'sent' | 'failed';
  provider?: string;
  lastError?: string | null;
  createdAt: string;
};

/**
 * Queue a delivery attempt for every configured channel for the alert's company.
 * This is intentionally provider-agnostic and returns records inserted into `alert_deliveries`.
 */
export async function deliverAlertToChannels(alert: { alertId?: string; companyId: string; title: string; description?: string }) {
  const db = await getDb();
  const channels = await listChannels(alert.companyId);
  if (!channels || channels.length === 0) return [];

  const now = new Date().toISOString();
  const deliveries = channels.map((c) => ({
    deliveryId: `${alert.alertId ?? 'a'}::${c.channelId}::${Date.now()}`,
    alertId: alert.alertId ?? null,
    companyId: alert.companyId,
    channelId: c.channelId,
    channelType: c.type,
    destination: c.destination,
    status: 'queued' as const,
    provider: 'noop',
    lastError: null,
    createdAt: now,
  }));

  await db.collection('alert_deliveries').insertMany(deliveries);
  return deliveries as DeliveryResult[];
}
