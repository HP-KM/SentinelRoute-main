import { NextRequest, NextResponse } from 'next/server';
import { requireApprovedCompany, handleAuthError } from '@/lib/auth-helpers';
import { getDb } from '@/lib/mongodb';

// Returns top corridors by average delayProbability over recent predictions.
export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const companyId = url.searchParams.get('companyId') || company.companyId;
    const limit = Math.min(50, Number(url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : 10));

    const db = await getDb();
    const match: any = {};
    if (companyId) match.companyId = companyId;

    // corridorId field is optional on predictions; aggregate by corridorId where available
    const pipeline = [
      { $match: match },
      { $sort: { generatedAt: -1 } },
      { $group: { _id: '$corridorId', avgDelay: { $avg: '$delayProbability' }, count: { $sum: 1 } } },
      { $sort: { avgDelay: -1 } },
      { $limit: limit },
    ];

    const rows = await db.collection('route_predictions').aggregate(pipeline).toArray();
    return NextResponse.json({ items: rows });
  } catch (e) {
    return handleAuthError(e);
  }
}

export const runtime = 'nodejs';
