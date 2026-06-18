import { NextRequest, NextResponse } from "next/server";
import { requireApprovedCompany, handleAuthError } from "@/lib/auth-helpers";
import { createChannel, getChannelsForShipment } from "@/lib/shipment-channels";

export async function POST(req: NextRequest) {
  try {
    const { userId, company } = await requireApprovedCompany(req);
    const body = await req.json();
    const { shipmentId, participants, subject } = body as { shipmentId?: string; participants?: string[]; subject?: string };

    if (!shipmentId) return NextResponse.json({ error: "Missing shipmentId" }, { status: 400 });

    const channelId = await createChannel({ shipmentId, companyId: company.companyId, participants: participants ?? [], createdBy: userId, subject });
    return NextResponse.json({ channelId });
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

    const channels = await getChannelsForShipment(shipmentId, company.companyId);
    return NextResponse.json({ channels });
  } catch (err) {
    return handleAuthError(err);
  }
}

export const runtime = "nodejs";
