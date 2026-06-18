import { Provider } from './index';
import { getDb } from '../mongodb';

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM = process.env.TWILIO_FROM;

export const twilioProvider: Provider = {
  id: 'twilio',
  send: async (delivery: any) => {
    if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_FROM) throw new Error('Twilio configuration missing');

    // fetch alert for message body
    let alert: any = null;
    if (delivery.alertId) {
      const db = await getDb();
      alert = await db.collection('operational_alerts').findOne({ _id: new (require('mongodb').ObjectId)(delivery.alertId) });
    }

    const body = alert?.title ?? 'Operational Alert';
    const to = delivery.destination;
    if (!to) throw new Error('No destination for twilio delivery');

    const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`;
    const params = new URLSearchParams();
    params.append('From', TWILIO_FROM);
    params.append('To', to);
    params.append('Body', body + (alert?.description ? '\n\n' + alert.description : ''));

    await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: 'Basic ' + Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64'),
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
  },
};

export default twilioProvider;
