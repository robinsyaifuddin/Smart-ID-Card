import { NextResponse } from "next/server";
import { getNrfGpsLogsDb, insertNrfGpsLogDb } from "@/lib/mysqlDb";
import type { NrfGpsLog } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const logs = await getNrfGpsLogsDb(100);
    return NextResponse.json({ ok: true, logs });
  } catch (error) {
    console.error("[GET /api/nrf-logs]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal mengambil log nRF dari MySQL." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<NrfGpsLog>;
    if (
      typeof body?.id !== "string" ||
      typeof body?.trackerId !== "number" ||
      !Number.isInteger(body.trackerId)
    ) {
      return NextResponse.json(
        { ok: false, error: "Payload log nRF tidak valid." },
        { status: 400 }
      );
    }

    const log: NrfGpsLog = {
      id: body.id,
      trackerId: body.trackerId,
      visitorName: body.visitorName,
      lat: Number(body.lat) || 0,
      lng: Number(body.lng) || 0,
      sos: Boolean(body.sos),
      seq: Number(body.seq) || 0,
      rawPayload: body.rawPayload,
      source: body.source === "MQTT_NRF" ? "MQTT_NRF" : "USB_NRF",
      recordedAt:
        typeof body.recordedAt === "string" && body.recordedAt.trim()
          ? body.recordedAt
          : new Date().toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            }) + " WIB",
    };

    await insertNrfGpsLogDb(log);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[POST /api/nrf-logs]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal menyimpan log nRF ke MySQL." },
      { status: 500 }
    );
  }
}
