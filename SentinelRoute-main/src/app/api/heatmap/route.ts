import { NextRequest, NextResponse } from 'next/server';
import { requireApprovedCompany, handleAuthError } from '@/lib/auth-helpers';
import { getDb } from '@/lib/mongodb';

/**
 * Returns aggregated incident intensity tiles by rounding coordinates to 2 decimals (~1km).
 * Query: ?companyId=...&limit=100
 */
export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const companyId = url.searchParams.get('companyId') || company.companyId;
    const limit = Math.min(500, Number(url.searchParams.get('limit') || '200'));

    const db = await getDb();

    const pipeline: any[] = [
      { $match: { companyId } },
      { $project: { coords: { $let: { vars: { c: '$location.coordinates' }, in: { lon: { $round: [{ $arrayElemAt: ['$$c', 0] }, 2] }, lat: { $round: [{ $arrayElemAt: ['$$c', 1] }, 2] } } }, severity: '$severity' } } },
      { $group: { _id: { lat: '$coords.lat', lon: '$coords.lon' }, count: { $sum: 1 }, avgSeverity: { $avg: '$severity' } } },
      { $project: { _id: 0, lat: '$_id.lat', lon: '$_id.lon', count: 1, avgSeverity: { $ifNull: ['$avgSeverity', 0] } } },
      { $sort: { count: -1 } },
      { $limit: limit },
    ];

    const rows = await db.collection('incidents').aggregate(pipeline).toArray();
    return NextResponse.json({ items: rows });
  } catch (e) {
    return handleAuthError(e);
  }
}

export const runtime = 'nodejs';
