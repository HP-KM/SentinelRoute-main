import { NextRequest, NextResponse } from "next/server";
import { requireApprovedCompany, handleAuthError } from "@/lib/auth-helpers";
import { getDb } from "@/lib/mongodb";

export async function GET(req: NextRequest) {
  try {
    const { company } = await requireApprovedCompany(req);
    const url = new URL(req.url);
    const shipmentId = url.searchParams.get("shipmentId");
    const limit = Number(url.searchParams.get("limit") ?? "20");

    const db = await getDb();
    const col = db.collection("route_predictions");

    if (shipmentId) {
      const docs = await col.find({ shipmentId, companyId: company.companyId }).sort({ generatedAt: -1 }).limit(limit).toArray();
      return NextResponse.json({ predictions: docs });
    }

    // List recent predictions for the company
    const docs = await col.find({ companyId: company.companyId }).sort({ generatedAt: -1 }).limit(limit).toArray();
    return NextResponse.json({ predictions: docs });
  } catch (err) {
    return handleAuthError(err);
  }
}

export const runtime = "nodejs";
