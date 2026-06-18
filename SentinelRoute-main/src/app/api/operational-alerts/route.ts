import { NextRequest, NextResponse } from "next/server";
import { requireApprovedCompany, handleAuthError } from "@/lib/auth-helpers";
import { listAlerts, acknowledgeAlert, createAlert } from "@/lib/operational-alerts";

export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const status = url.searchParams.get('status') as any;
    const limit = Number(url.searchParams.get('limit') ?? '50');

    const alerts = await listAlerts(company.companyId, { status, limit });
    return NextResponse.json({ alerts });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId, company } = await requireApprovedCompany(req);
    const body = await req.json();
    const { shipmentId, title, description, severity, metadata } = body as any;
    if (!title) return NextResponse.json({ error: 'Missing title' }, { status: 400 });

    const alertId = await createAlert({ companyId: company.companyId, shipmentId, title, description, severity, metadata, createdBy: userId });
    return NextResponse.json({ alertId });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { userId, company } = await requireApprovedCompany(req);
    const body = await req.json();
    const { alertId, action } = body as any;
    if (!alertId) return NextResponse.json({ error: 'Missing alertId' }, { status: 400 });
    if (action !== 'ack') return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });

    const ok = await acknowledgeAlert(alertId, company.companyId, userId);
    return NextResponse.json({ ok });
  } catch (err) {
    return handleAuthError(err);
  }
}

export const runtime = 'nodejs';
