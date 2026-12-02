import { NextResponse } from "next/server";
import { resetDemoDatabase } from "@/lib/mysqlDb";

export async function POST() {
  try {
    const fresh = await resetDemoDatabase();
    return NextResponse.json({ ok: true, ...fresh });
  } catch (error) {
    console.error("[POST /api/demo/reset]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal mereset data demo MySQL." },
      { status: 500 }
    );
  }
}
