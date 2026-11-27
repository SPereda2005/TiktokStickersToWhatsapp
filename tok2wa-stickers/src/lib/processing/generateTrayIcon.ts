import { WHATSAPP_LIMITS } from "@/types/sticker";

export interface TrayIconResult {
  blob: Blob;
  width: number;
  height: number;
  sizeBytes: number;
}

export async function generateTrayIcon(source: Blob | File): Promise<TrayIconResult> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("generateTrayIcon solo puede ejecutarse en el navegador.");
  }

  const targetSize = WHATSAPP_LIMITS.TRAY_ICON_SIZE_PX; // 96 px
  const padding = 4; // 4px de padding

  const objectUrl = URL.createObjectURL(source);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Error al cargar la imagen para generar el ícono de bandeja."));
      image.src = objectUrl;
    });

    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo obtener el contexto 2D del canvas.");
    }

    ctx.clearRect(0, 0, targetSize, targetSize);

    const availableArea = targetSize - padding * 2;
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    const scale = Math.min(availableArea / srcW, availableArea / srcH);
    const drawWidth = srcW * scale;
    const drawHeight = srcH * scale;

    const dx = (targetSize - drawWidth) / 2;
    const dy = (targetSize - drawHeight) / 2;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, dx, dy, drawWidth, drawHeight);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (!b) {
          reject(new Error("No se pudo exportar el ícono de bandeja en formato PNG."));
          return;
        }
        resolve(b);
      }, "image/png");
    });

    return {
      blob,
      width: targetSize,
      height: targetSize,
      sizeBytes: blob.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
