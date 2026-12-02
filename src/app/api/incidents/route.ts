import { NextResponse } from "next/server";
import { recordIncidentAndUpdateNodeDb } from "@/lib/mysqlDb";
import type { IncidentLog, TrackerNode } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      node?: TrackerNode;
      log?: IncidentLog;
    };
    if (!body?.node || typeof body.node.id !== "number" || !body.log) {
      return NextResponse.json(
        { ok: false, error: "Payload insiden tidak valid." },
        { status: 400 }
      );
    }

    await recordIncidentAndUpdateNodeDb(body.node, body.log);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POST /api/incidents]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan insiden ke MySQL." },
      { status: 500 }
    );
  }
}
