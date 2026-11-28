import { NextResponse } from "next/server";
import { convertMediaToWhatsAppWebp } from "@/lib/server/mediaConverter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_INPUT_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const contentType = request.headers.get("content-type") || "";

    let inputBuffer: Buffer;
    let inputMimeType: string | undefined;
    let paddingPercent: number | undefined;
    let maxDurationSec: number | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");

      if (!file || !(file instanceof File)) {
        return NextResponse.json(
          { ok: false, error: "No se proporcionó ningún archivo en el campo 'file'." },
          { status: 400 }
        );
      }

      if (file.size > MAX_INPUT_BYTES) {
        return NextResponse.json(
          { ok: false, error: "El archivo supera el tamaño máximo permitido de 25 MB." },
          { status: 400 }
        );
      }

      const arrayBuf = await file.arrayBuffer();
      inputBuffer = Buffer.from(arrayBuf);
      inputMimeType = file.type;

      const padRaw = formData.get("paddingPercent");
      if (padRaw) paddingPercent = Number(padRaw);

      const durRaw = formData.get("maxDurationSec");
      if (durRaw) maxDurationSec = Number(durRaw);
    } else if (contentType.includes("application/json")) {
      const json = await request.json();
      const { dataUrl, paddingPercent: pad, maxDurationSec: dur } = json || {};

      if (!dataUrl || typeof dataUrl !== "string") {
        return NextResponse.json(
          { ok: false, error: "Se requiere 'dataUrl' en formato data:mime;base64,..." },
          { status: 400 }
        );
      }

      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return NextResponse.json(
          { ok: false, error: "El formato de dataUrl no es válido." },
          { status: 400 }
        );
      }

      inputMimeType = match[1];
      inputBuffer = Buffer.from(match[2], "base64");

      if (inputBuffer.length > MAX_INPUT_BYTES) {
        return NextResponse.json(
          { ok: false, error: "El buffer supera el tamaño máximo permitido de 25 MB." },
          { status: 400 }
        );
      }

      if (typeof pad === "number") paddingPercent = pad;
      if (typeof dur === "number") maxDurationSec = dur;
    } else {
      return NextResponse.json(
        {
          ok: false,
          error: "Content-Type no soportado. Usa multipart/form-data o application/json.",
        },
        { status: 415 }
      );
    }

    const result = await convertMediaToWhatsAppWebp(inputBuffer, {
      mimeType: inputMimeType,
      paddingPercent,
      maxDurationSec,
    });

    const headers = new Headers();
    headers.set("Content-Type", "image/webp");
    headers.set("X-Sticker-Animated", String(result.isAnimated));
    headers.set("X-Sticker-Width", String(result.width));
    headers.set("X-Sticker-Height", String(result.height));
    headers.set("X-Sticker-Size", String(result.sizeBytes));
    headers.set("Cache-Control", "no-store");

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers,
    });
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : "Error durante la conversión del sticker.";

    return NextResponse.json(
      { ok: false, error: errorMsg },
      { status: 500 }
    );
  }
}
