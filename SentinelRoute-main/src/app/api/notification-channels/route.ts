import { NextRequest, NextResponse } from 'next/server';
import { requireApprovedCompany, handleAuthError } from '@/lib/auth-helpers';
import { registerChannel, listChannels } from '@/lib/alert-delivery';

export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const items = await listChannels(company.companyId);
    return NextResponse.json({ items });
  } catch (e) {
    return handleAuthError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const body = await req.json();
    const channelId = body.channelId ?? `ch_${Date.now()}`;
    const ch = {
      channelId,
      companyId: company.companyId,
      type: body.type,
      destination: body.destination,
      name: body.name ?? body.destination,
    };
    await registerChannel(ch as any);
    return NextResponse.json({ channelId });
  } catch (e) {
    return handleAuthError(e);
  }
}

export const runtime = 'nodejs';
