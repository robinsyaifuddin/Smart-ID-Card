import { NextResponse } from "next/server";
import { syncTelemetryBatchDb } from "@/lib/mysqlDb";
import type { TrackerNode } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      nodes?: TrackerNode[];
      appendLogs?: boolean;
    };
    if (!Array.isArray(body?.nodes)) {
      return NextResponse.json(
        { ok: false, error: "Payload telemetri tidak valid." },
        { status: 400 }
      );
    }

    await syncTelemetryBatchDb(body.nodes, Boolean(body.appendLogs));
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POST /api/telemetry/sync]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal sinkronisasi telemetri ke MySQL." },
      { status: 500 }
    );
  }
}
