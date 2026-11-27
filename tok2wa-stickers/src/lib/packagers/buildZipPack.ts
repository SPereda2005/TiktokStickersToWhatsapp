import JSZip from "jszip";
import { StickerItem, StickerPackMetadata } from "@/types/sticker";
import { sanitizeFileName } from "@/lib/utils/fileValidation";

export interface PackBuildResult {
  blob: Blob;
  fileName: string;
  stickerCount: number;
}

export async function buildZipPack(
  stickers: StickerItem[],
  metadata: StickerPackMetadata
): Promise<PackBuildResult> {
  const readyStickers = stickers.filter(
    (s) => s.status === "ready" && s.processedBlob !== null
  );

  if (readyStickers.length < 1) {
    throw new Error("Se requiere al menos 1 sticker listo para generar el archivo ZIP.");
  }

  const zip = new JSZip();

  // 1. Agregar stickers numerados con nombre limpio
  readyStickers.forEach((sticker, index) => {
    const padIndex = String(index + 1).padStart(2, "0");
    const rawBaseName = sticker.originalName.replace(/\.[^/.]+$/, "");
    const cleanName = sanitizeFileName(rawBaseName, "sticker");
    const fileName = `${padIndex}_${cleanName}.webp`;

    zip.file(fileName, sticker.processedBlob!);
  });

  // 2. Si existe trayIconBlob, incluirlo
  if (metadata.trayIconBlob) {
    zip.file("tray.png", metadata.trayIconBlob);
  }

  // 3. Instrucciones de uso
  const readmeContent = `=== ${metadata.name.trim() || "Pack de Stickers"} ===
Autor: ${metadata.publisher.trim() || "Tok2WA"}
Total de stickers: ${readyStickers.length}

INSTRUCCIONES PARA WHATSAPP WEB / DESKTOP:
1. Abre WhatsApp Web o la aplicación de WhatsApp en tu computadora.
2. Abre la conversación o grupo al que deseas enviar los stickers.
3. Descomprime esta carpeta y simplemente arrastra cualquiera de los archivos .webp dentro de la ventana de chat.
4. WhatsApp lo reconocerá automáticamente y lo enviará como Sticker.

Generado con Tok2WA Stickers.
`;

  zip.file("LEEME.txt", readmeContent);

  // 4. Generar ZIP
  const zipBlob = await zip.generateAsync({
    type: "blob",
    mimeType: "application/zip",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const finalFileName = `${sanitizeFileName(metadata.name, "tok2wa_pack")}_whatsapp.zip`;

  return {
    blob: zipBlob,
    fileName: finalFileName,
    stickerCount: readyStickers.length,
  };
}
