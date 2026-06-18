import { Provider } from './index';
import { getDb } from '../mongodb';

export const webhookProvider: Provider = {
  id: 'webhook',
  send: async (delivery: any) => {
    const to = delivery.destination;
    if (!to) throw new Error('No destination for webhook delivery');

    let alert: any = null;
    if (delivery.alertId) {
      const db = await getDb();
      alert = await db.collection('operational_alerts').findOne({ _id: new (require('mongodb').ObjectId)(delivery.alertId) });
    }

    const payload = { delivery, alert };

    await fetch(to, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  },
};

export default webhookProvider;
