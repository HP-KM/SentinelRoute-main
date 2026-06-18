import { Provider } from './index';
import { getDb } from '../mongodb';

const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
const SENDGRID_FROM = process.env.SENDGRID_FROM || 'no-reply@sentinelroute.local';

export const sendgridProvider: Provider = {
  id: 'sendgrid',
  send: async (delivery: any) => {
    if (!SENDGRID_API_KEY) throw new Error('SENDGRID_API_KEY not configured');

    // Try to fetch alert details if available
    let alert: any = null;
    if (delivery.alertId) {
      const db = await getDb();
      alert = await db.collection('operational_alerts').findOne({ _id: new (require('mongodb').ObjectId)(delivery.alertId) });
    }

    const to = delivery.destination;
    if (!to) throw new Error('No destination for sendgrid delivery');

    const payload: any = {
      personalizations: [
        {
          to: [{ email: to }],
        },
      ],
      from: { email: SENDGRID_FROM },
      subject: alert?.title ?? 'Operational Alert',
      content: [{ type: 'text/plain', value: alert?.description ?? '' }],
    };

    await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  },
};

export default sendgridProvider;
