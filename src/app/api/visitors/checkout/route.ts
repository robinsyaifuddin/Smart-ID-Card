import { NextResponse } from "next/server";
import { checkOutVisitorDb } from "@/lib/mysqlDb";
import type { IncidentLog, VisitorHistoryRecord } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      trackerId?: number;
      historyItem?: VisitorHistoryRecord;
      log?: IncidentLog;
    };
    if (
      typeof body?.trackerId !== "number" ||
      !body.historyItem ||
      !body.log
    ) {
      return NextResponse.json(
        { ok: false, error: "Payload check-out tidak valid." },
        { status: 400 }
      );
    }

    await checkOutVisitorDb(body.trackerId, body.historyItem, body.log);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POST /api/visitors/checkout]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan check-out ke MySQL." },
      { status: 500 }
    );
  }
}
