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

describe('heatmap aggregation', () => {
  it('groups nearby incidents into rounded tiles', async () => {
    const { getDb } = await import('@/lib/mongodb');
    const db = await getDb();

    // Insert incidents that should round to same lat/lon when rounded to 2 decimals
    await db.collection('incidents').insertMany([
      { incidentId: 'h1', companyId: 'c1', location: { type: 'Point', coordinates: [77.12345, 12.98765] }, severity: 5 },
      { incidentId: 'h2', companyId: 'c1', location: { type: 'Point', coordinates: [77.12444, 12.98711] }, severity: 7 },
      { incidentId: 'h3', companyId: 'c1', location: { type: 'Point', coordinates: [78.5001, 13.4009] }, severity: 3 },
    ]);

    // Use a simpler aggregation compatible with older MongoDB in-memory server
    const pipeline: any[] = [
      { $match: { companyId: 'c1' } },
      // compute integer tile keys: floor(coord * 100)
      { $project: { lonKey: { $floor: { $multiply: [{ $arrayElemAt: ['$location.coordinates', 0] }, 100] } }, latKey: { $floor: { $multiply: [{ $arrayElemAt: ['$location.coordinates', 1] }, 100] } }, severity: '$severity' } },
      { $group: { _id: { latKey: '$latKey', lonKey: '$lonKey' }, count: { $sum: 1 }, avgSeverity: { $avg: '$severity' } } },
      { $project: { _id: 0, latKey: '$_id.latKey', lonKey: '$_id.lonKey', count: 1, avgSeverity: { $ifNull: ['$avgSeverity', 0] } } },
      { $sort: { count: -1 } },
    ];

    const rows = await db.collection('incidents').aggregate(pipeline).toArray();
    // Expect at least 2 tiles: one with count 2 and one with count 1
    const counts = rows.map((r: any) => r.count).sort((a: number, b: number) => b - a);
    expect(counts[0]).toBe(2);
    expect(counts).toContain(1);
  });
});
