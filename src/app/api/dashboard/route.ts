import { NextResponse } from "next/server";
import { getDashboardState } from "@/lib/mysqlDb";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const state = await getDashboardState();
    return NextResponse.json({ ok: true, ...state });
  } catch (error) {
    console.error("[GET /api/dashboard]", error);
    return NextResponse.json(
      { ok: false, error: "Gagal terhubung ke database MySQL smartvisitor." },
      { status: 500 }
    );
  }
}
