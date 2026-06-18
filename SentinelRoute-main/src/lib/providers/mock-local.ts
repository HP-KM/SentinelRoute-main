import { Provider } from './index';
import { getDb } from '../mongodb';

export const mockLocalProvider: Provider = {
  id: 'local',
  send: async (delivery: any) => {
    // Write a small audit record for local testing; do not change delivery status here.
    try {
      const db = await getDb();
      await db.collection('alert_delivery_logs').insertOne({
        deliveryId: delivery.deliveryId,
        alertId: delivery.alertId ?? null,
        channelId: delivery.channelId ?? null,
        destination: delivery.destination ?? null,
        payload: delivery,
        createdAt: new Date().toISOString(),
      });
    } catch (e) {
      // best-effort logging; swallow errors so tests/local runs don't fail
      console.warn('[mock-local] log error', e);
    }
  },
};

export default mockLocalProvider;
