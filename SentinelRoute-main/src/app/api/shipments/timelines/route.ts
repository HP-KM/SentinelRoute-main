import { NextRequest, NextResponse } from "next/server";
import { requireApprovedCompany, handleAuthError } from "@/lib/auth-helpers";
import { appendTimelineEvent, listTimeline } from "@/lib/shipment-timelines";

export async function POST(req: NextRequest) {
  try {
    const { userId, company } = await requireApprovedCompany(req);

    const body = await req.json();
    const { shipmentId, type, payload } = body as { shipmentId?: string; type?: string; payload?: unknown };

    if (!shipmentId || typeof shipmentId !== "string") return NextResponse.json({ error: "Missing shipmentId" }, { status: 400 });
    if (!type || typeof type !== "string") return NextResponse.json({ error: "Missing type" }, { status: 400 });

    await appendTimelineEvent({ shipmentId, companyId: company.companyId, type, payload: payload as any, createdBy: userId });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const shipmentId = url.searchParams.get("shipmentId");
    if (!shipmentId) return NextResponse.json({ error: "Missing shipmentId query" }, { status: 400 });

    const items = await listTimeline(shipmentId, company.companyId, 200);
    return NextResponse.json({ timeline: items });
  } catch (err) {
    return handleAuthError(err);
  }
}

export const runtime = "nodejs";
