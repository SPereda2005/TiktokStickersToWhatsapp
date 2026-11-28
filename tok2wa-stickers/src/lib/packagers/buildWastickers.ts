import JSZip from "jszip";
import { StickerItem, StickerPackMetadata, WHATSAPP_LIMITS } from "@/types/sticker";
import { generateTrayIcon } from "@/lib/processing/generateTrayIcon";
import { sanitizeFileName } from "@/lib/utils/fileValidation";

export type WastickersPackMode = "auto" | "static" | "animated";

export interface PackBuildResult {
  blob: Blob;
  fileName: string;
  stickerCount: number;
}

export async function buildWastickersPack(
  stickers: StickerItem[],
  metadata: StickerPackMetadata,
  mode: WastickersPackMode = "auto"
): Promise<PackBuildResult> {
  const readyStickers = stickers.filter(
    (s) => s.status === "ready" && s.processedBlob !== null
  );

  let targetStickers: StickerItem[] = [];

  if (mode === "static") {
    targetStickers = readyStickers.filter((s) => !s.isAnimated);
  } else if (mode === "animated") {
    targetStickers = readyStickers.filter((s) => s.isAnimated);
  } else {
    // Mode "auto"
    const hasStatic = readyStickers.some((s) => !s.isAnimated);
    const hasAnimated = readyStickers.some((s) => s.isAnimated);

    if (hasStatic && hasAnimated) {
      throw new Error(
        "WhatsApp no permite mezclar stickers estáticos y animados en el mismo archivo .wastickers. Exporta cada tipo por separado."
      );
    }
    targetStickers = readyStickers;
  }

  const typeLabel =
    mode === "animated"
      ? " animados"
      : mode === "static"
      ? " estáticos"
      : "";

  if (targetStickers.length < WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK) {
    throw new Error(
      `El paquete requiere al menos ${WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK} stickers${typeLabel} listos (actualmente hay ${targetStickers.length}).`
    );
  }

  if (targetStickers.length > WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK) {
    throw new Error(
      `El paquete no puede superar los ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK} stickers permitidos por WhatsApp (actualmente hay ${targetStickers.length}).`
    );
  }

  const zip = new JSZip();

  // 1. Archivos de metadatos de texto
  const packTitle = metadata.name.trim() || "Mi Pack TikTok";
  const packAuthor = metadata.publisher.trim() || "Tok2WA";
  zip.file("title.txt", packTitle);
  zip.file("author.txt", packAuthor);

  // 2. Ícono de bandeja (tray.png)
  let trayBlob = metadata.trayIconBlob;
  if (!trayBlob || mode !== "auto") {
    const fallbackTray = await generateTrayIcon(targetStickers[0].processedBlob!);
    trayBlob = fallbackTray.blob;
  }
  zip.file("tray.png", trayBlob);

  // 3. Stickers (1.webp, 2.webp, ..., N.webp)
  targetStickers.forEach((sticker, index) => {
    const stickerFileName = `${index + 1}.webp`;
    zip.file(stickerFileName, sticker.processedBlob!);
  });

  // 4. Generar el archivo .wastickers (formato ZIP comprimido)
  const zipBlob = await zip.generateAsync({
    type: "blob",
    mimeType: "application/octet-stream",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const baseName = sanitizeFileName(metadata.name, "tok2wa_pack");
  let suffix = "";
  if (mode === "animated") {
    suffix = "_animados";
  } else if (mode === "static") {
    suffix = "_estaticos";
  }

  const finalFileName = `${baseName}${suffix}.wastickers`;

  return {
    blob: zipBlob,
    fileName: finalFileName,
    stickerCount: targetStickers.length,
  };
}
