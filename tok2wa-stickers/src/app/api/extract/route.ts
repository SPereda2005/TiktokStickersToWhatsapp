import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      ok: false,
      error: "La extracción automática desde URL de TikTok estará disponible en una fase posterior.",
    },
    { status: 501 }
  );
}
