import { NextRequest, NextResponse } from "next/server";
import { requireApprovedCompany, handleAuthError } from "@/lib/auth-helpers";
import { postMessage, listMessages } from "@/lib/shipment-channels";

export async function POST(req: NextRequest) {
  try {
    const { userId, company } = await requireApprovedCompany(req);
    const body = await req.json();
    const { channelId, text, shipmentId } = body as { channelId?: string; text?: string; shipmentId?: string };

    if (!channelId) return NextResponse.json({ error: "Missing channelId" }, { status: 400 });
    if (!text) return NextResponse.json({ error: "Missing text" }, { status: 400 });

    const messageId = await postMessage({ channelId, shipmentId, companyId: company.companyId, senderId: userId, text });
    return NextResponse.json({ messageId });
  } catch (err) {
    return handleAuthError(err);
  }
}

export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const channelId = url.searchParams.get("channelId");
    if (!channelId) return NextResponse.json({ error: "Missing channelId query" }, { status: 400 });

    const messages = await listMessages(channelId, company.companyId, 500);
    return NextResponse.json({ messages });
  } catch (err) {
    return handleAuthError(err);
  }
}

export const runtime = "nodejs";
