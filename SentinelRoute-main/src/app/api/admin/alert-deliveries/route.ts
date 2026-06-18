import { NextRequest, NextResponse } from 'next/server';
import { requireSuperAdmin, handleAuthError } from '@/lib/auth-helpers';
import { processPendingDeliveries } from '@/lib/alert-delivery-worker';
import { getDb } from '@/lib/mongodb';

export async function GET(req: NextRequest) {
  try {
    await requireSuperAdmin(req);
    const url = new URL(req.url);
    const limit = Math.min(500, Number(url.searchParams.get('limit') || '100'));
    const companyId = url.searchParams.get('companyId');

    const db = await getDb();
    const filter: any = {};
    if (companyId) filter.companyId = companyId;

    const items = await db.collection('alert_deliveries').find(filter).sort({ createdAt: -1 }).limit(limit).toArray();
    return NextResponse.json({ items });
  } catch (e) {
    return handleAuthError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireSuperAdmin(req);
    const url = new URL(req.url);
    const limit = Math.min(500, Number(url.searchParams.get('limit') || '50'));
    const results = await processPendingDeliveries(limit);
    return NextResponse.json({ processed: results.length, results });
  } catch (e) {
    return handleAuthError(e);
  }
}

export const runtime = 'nodejs';
