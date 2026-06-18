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

describe('route-predictions', () => {
  it('computes reasonable prediction for low-risk inputs', async () => {
    const { computeAndStorePrediction } = await import('@/lib/route-predictions');
    const p = await computeAndStorePrediction({
      shipmentId: 'test-1',
      companyId: 'c1',
      distanceKm: 100,
      etaMinutes: 180,
      staticEtaMinutes: 160,
      cargoType: 'General Freight',
      urgency: 'Normal',
      trafficScore: 20,
      weatherScore: 30,
      incidents: [],
    });

    expect(p.predictionId).toBeTruthy();
    expect(p.delayProbability).toBeGreaterThanOrEqual(0);
    expect(p.delayProbability).toBeLessThanOrEqual(100);
    expect(p.overallOperationalConfidence).toBeGreaterThanOrEqual(0);
    expect(p.overallOperationalConfidence).toBeLessThanOrEqual(100);
  });

  it('increases delays with high traffic and incidents', async () => {
    const { computeAndStorePrediction } = await import('@/lib/route-predictions');
    const pLow = await computeAndStorePrediction({
      shipmentId: 'test-2-low',
      companyId: 'c1',
      distanceKm: 50,
      etaMinutes: 60,
      staticEtaMinutes: 55,
      cargoType: 'General Freight',
      urgency: 'Normal',
      trafficScore: 10,
      weatherScore: 20,
      incidents: [],
    });

    const pHigh = await computeAndStorePrediction({
      shipmentId: 'test-2-high',
      companyId: 'c1',
      distanceKm: 50,
      etaMinutes: 100,
      staticEtaMinutes: 55,
      cargoType: 'General Freight',
      urgency: 'Normal',
      trafficScore: 90,
      weatherScore: 80,
      incidents: [{ incidentId: 'i1', title: 'acc', category: 'Accident', severity: 90, confidence: 90, latitude: 0, longitude: 0, startTime: new Date().toISOString(), lastUpdated: new Date().toISOString(), source: 'test' }],
    });

    expect(pHigh.delayProbability).toBeGreaterThanOrEqual(pLow.delayProbability);
  });
});
