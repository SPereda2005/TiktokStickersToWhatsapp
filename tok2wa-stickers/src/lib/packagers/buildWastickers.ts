import JSZip from "jszip";
import { StickerItem, StickerPackMetadata, WHATSAPP_LIMITS } from "@/types/sticker";
import { generateTrayIcon } from "@/lib/processing/generateTrayIcon";
import { sanitizeFileName } from "@/lib/utils/fileValidation";

export interface PackBuildResult {
  blob: Blob;
  fileName: string;
  stickerCount: number;
}

export async function buildWastickersPack(
  stickers: StickerItem[],
  metadata: StickerPackMetadata
): Promise<PackBuildResult> {
  const readyStickers = stickers.filter(
    (s) => s.status === "ready" && s.processedBlob !== null
  );

  if (readyStickers.length < WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK) {
    throw new Error(
      `El paquete requiere al menos ${WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK} stickers listos (actualmente hay ${readyStickers.length}).`
    );
  }

  if (readyStickers.length > WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK) {
    throw new Error(
      `El paquete no puede superar los ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK} stickers permitidos por WhatsApp (actualmente hay ${readyStickers.length}).`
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
  if (!trayBlob) {
    const fallbackTray = await generateTrayIcon(readyStickers[0].processedBlob!);
    trayBlob = fallbackTray.blob;
  }
  zip.file("tray.png", trayBlob);

  // 3. Stickers (1.webp, 2.webp, ..., N.webp)
  readyStickers.forEach((sticker, index) => {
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

  const finalFileName = `${sanitizeFileName(metadata.name, "tok2wa_pack")}.wastickers`;

  return {
    blob: zipBlob,
    fileName: finalFileName,
    stickerCount: readyStickers.length,
  };
}
