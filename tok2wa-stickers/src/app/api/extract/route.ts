import { NextResponse } from "next/server";
import {
  extractStickersFromTikTokComments,
  validateTikTokVideoUrl,
} from "@/lib/server/tiktokCommentExtractor";
import { TikTokExtractResponse } from "@/types/sticker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse<TikTokExtractResponse>> {
  try {
    const body = await request.json();
    const { url, maxScrolls, maxStickers } = body || {};

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        {
          ok: false,
          videoUrl: "",
          stickers: [],
          diagnostics: {
            commentsScanned: 0,
            placeholderStickersDetected: 0,
            usedSavedSession: false,
            captchaOrLoginWallDetected: false,
            warnings: ["Se requiere el campo 'url' con un enlace a un video de TikTok."],
          },
          error: "Debes proporcionar una URL válida de TikTok.",
        },
        { status: 400 }
      );
    }

    const validation = validateTikTokVideoUrl(url);
    if (!validation.valid || !validation.normalizedUrl) {
      return NextResponse.json(
        {
          ok: false,
          videoUrl: url,
          stickers: [],
          diagnostics: {
            commentsScanned: 0,
            placeholderStickersDetected: 0,
            usedSavedSession: false,
            captchaOrLoginWallDetected: false,
            warnings: [validation.error || "URL no permitida."],
          },
          error: validation.error || "URL de TikTok no válida.",
        },
        { status: 400 }
      );
    }

    const result = await extractStickersFromTikTokComments(validation.normalizedUrl, {
      maxScrolls: typeof maxScrolls === "number" ? maxScrolls : undefined,
      maxStickers: typeof maxStickers === "number" ? maxStickers : undefined,
    });

    return NextResponse.json(result, { status: result.ok ? 200 : 500 });
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Error interno del servidor durante la extracción.";

    return NextResponse.json(
      {
        ok: false,
        videoUrl: "",
        stickers: [],
        diagnostics: {
          commentsScanned: 0,
          placeholderStickersDetected: 0,
          usedSavedSession: false,
          captchaOrLoginWallDetected: false,
          warnings: [errorMsg],
        },
        error: errorMsg,
      },
      { status: 500 }
    );
  }
}
