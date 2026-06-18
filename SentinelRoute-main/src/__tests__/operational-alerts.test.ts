import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongod: MongoMemoryServer;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
});

afterAll(async () => {
  if (mongod) await mongod.stop();
});

describe('operational-alerts', () => {
  it('creates and lists alerts', async () => {
    const { createAlert, listAlerts } = await import('@/lib/operational-alerts');
    const alertId = await createAlert({ companyId: 'tc', title: 'Test', description: 'desc' });
    expect(alertId).toBeTruthy();

    const items = await listAlerts('tc', { limit: 10 });
    expect(items.length).toBeGreaterThan(0);
  });

  it('acknowledges an alert', async () => {
    const { createAlert, acknowledgeAlert } = await import('@/lib/operational-alerts');
    const alertId = await createAlert({ companyId: 'tc2', title: 'ToAck' });
    const ok = await acknowledgeAlert(alertId, 'tc2', 'user1');
    expect(ok).toBe(true);
  });
});
