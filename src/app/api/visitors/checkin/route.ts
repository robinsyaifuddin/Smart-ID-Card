import { NextResponse } from "next/server";
import { checkInVisitorDb } from "@/lib/mysqlDb";
import type { IncidentLog, TrackerNode } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      node?: TrackerNode;
      log?: IncidentLog;
    };
    if (!body?.node || typeof body.node.id !== "number" || !body.log) {
      return NextResponse.json(
        { ok: false, error: "Payload check-in tidak valid." },
        { status: 400 }
      );
    }

    await checkInVisitorDb(body.node, body.log);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POST /api/visitors/checkin]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan check-in ke MySQL." },
      { status: 500 }
    );
  }
}
