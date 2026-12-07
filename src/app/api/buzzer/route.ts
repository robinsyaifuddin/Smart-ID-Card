import { NextResponse } from "next/server";
import { publishBuzzerCommand } from "@/lib/mqttWorker";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      trackerId?: number;
      cmd?: number;
    };

    const trackerId = Number(body?.trackerId);
    const cmd: 0 | 1 = body?.cmd === 0 ? 0 : 1;

    if (!Number.isInteger(trackerId) || trackerId <= 0) {
      return NextResponse.json(
        { ok: false, error: "trackerId tidak valid." },
        { status: 400 }
      );
    }

    await publishBuzzerCommand(trackerId, cmd);
    return NextResponse.json({
      ok: true,
      trackerId,
      cmd,
      payload: `${trackerId},${cmd}`,
    });
  } catch (error) {
    console.error("[POST /api/buzzer]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal mengirim perintah buzzer ke MQTT." },
      { status: 500 }
    );
  }
}
