import { NextRequest, NextResponse } from 'next/server';
import { requireApprovedCompany, handleAuthError } from '@/lib/auth-helpers';
import { getDb } from '@/lib/mongodb';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const companyId = url.searchParams.get('companyId') || company.companyId;
    const limit = Math.min(100, Number(url.searchParams.get('limit') || '50'));
    const bbox = url.searchParams.get('bbox'); // optional 'minLon,minLat,maxLon,maxLat'

    const db = await getDb();
    const q: any = {};
    if (companyId) q.companyId = companyId;
    if (bbox) {
      const parts = bbox.split(',').map(Number);
      if (parts.length === 4 && parts.every((n) => !Number.isNaN(n))) {
        const [minLon, minLat, maxLon, maxLat] = parts;
        q.location = { $geoWithin: { $box: [[minLon, minLat], [maxLon, maxLat]] } };
      }
    }

    const rows = await db.collection('incidents').find(q).sort({ lastUpdated: -1 }).limit(limit).toArray();
    return NextResponse.json({ items: rows });
  } catch (e) {
    return handleAuthError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const body = await req.json();
    const db = await getDb();
    const now = new Date();
    const doc = { ...body, companyId: body.companyId ?? company.companyId, createdAt: now, lastUpdated: now };
    const res = await db.collection('incidents').insertOne(doc as any);
    return NextResponse.json({ insertedId: res.insertedId.toString() });
  } catch (e) {
    return handleAuthError(e);
  }
}

