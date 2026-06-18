import { NextRequest, NextResponse } from 'next/server';
import { requireApprovedCompany, handleAuthError } from '@/lib/auth-helpers';
import { getDb } from '@/lib/mongodb';

/**
 * GET /api/corridor-detail?corridorId=...&limit=50
 * Returns recent trend of predictions and aggregated explainability for a corridor.
 */
export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const corridorId = url.searchParams.get('corridorId');
    if (!corridorId) return NextResponse.json({ error: 'corridorId is required' }, { status: 400 });

    const companyId = url.searchParams.get('companyId') || company.companyId;
    const limit = Math.min(200, Number(url.searchParams.get('limit') || '100'));

    const db = await getDb();

    const match: any = { corridorId };
    if (companyId) match.companyId = companyId;

    const trendPipeline = [
      { $match: match },
      { $sort: { generatedAt: -1 } },
      { $limit: limit },
      { $project: { _id: 0, generatedAt: 1, delayProbability: 1, disruptionProbability: 1, overallOperationalConfidence: 1, explain: 1 } },
    ];

    const explainPipeline = [
      { $match: match },
      { $unwind: { path: '$explain', preserveNullAndEmptyArrays: false } },
      { $group: { _id: '$explain.reason', totalWeight: { $sum: '$explain.weight' }, avgConfidence: { $avg: '$explain.confidence' }, occurrences: { $sum: 1 } } },
      { $project: { reason: '$_id', totalWeight: 1, avgConfidence: 1, occurrences: 1, _id: 0 } },
      { $sort: { totalWeight: -1, occurrences: -1 } },
      { $limit: 50 },
    ];

    const [trend, explain] = await Promise.all([
      db.collection('route_predictions').aggregate(trendPipeline).toArray(),
      db.collection('route_predictions').aggregate(explainPipeline).toArray(),
    ]);

    return NextResponse.json({ corridorId, trend, explain });
  } catch (e) {
    return handleAuthError(e);
  }
}

export const runtime = 'nodejs';
