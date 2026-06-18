import { getDb } from './mongodb';
import providers from './providers';

/**
 * Process queued alert deliveries.
 * Claims `status: 'queued'` documents atomically and marks them as `sent` (noop provider)
 */
export async function processPendingDeliveries(limit = 50, providerOverride?: { id: string; send: (d: any) => Promise<void> }) {
  const db = await getDb();
  const results: Array<{ deliveryId: string; status: 'sent' | 'failed' }> = [];

  for (let i = 0; i < limit; i++) {
    const res = await db.collection('alert_deliveries').findOneAndUpdate(
      { status: 'queued' },
      { $set: { status: 'processing', processingAt: new Date().toISOString() } },
      { sort: { createdAt: 1 }, returnDocument: 'after' as any }
    );

    const doc = res?.value as any;
    if (!doc) break;

    try {
      const providerId = process.env.ALERT_PROVIDER || doc.provider || 'noop';
      const provider = providerOverride ?? providers.getProvider(providerId);

      if (!provider) throw new Error(`No provider registered: ${providerId}`);

      console.log('[alert-delivery-worker] sending', doc.deliveryId, 'via', providerId);
      await provider.send(doc as any);
      console.log('[alert-delivery-worker] sent', doc.deliveryId, 'via', providerId);

      await db.collection('alert_deliveries').updateOne(
        { deliveryId: doc.deliveryId },
        { $set: { status: 'sent', provider: providerId, sentAt: new Date().toISOString(), lastError: null, updatedAt: new Date().toISOString() } }
      );
      results.push({ deliveryId: doc.deliveryId, status: 'sent' });
    } catch (err: any) {
      await db.collection('alert_deliveries').updateOne(
        { deliveryId: doc.deliveryId },
        { $set: { status: 'failed', lastError: String(err), updatedAt: new Date().toISOString() } }
      );
      results.push({ deliveryId: doc.deliveryId, status: 'failed' });
    }
  }

  return results;
}

export default { processPendingDeliveries };
