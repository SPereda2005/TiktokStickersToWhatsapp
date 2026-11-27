import { WHATSAPP_LIMITS, ProcessingOptions } from "@/types/sticker";

export interface ImageToWebpResult {
  blob: Blob;
  width: number;
  height: number;
  sizeBytes: number;
  qualityUsed: number;
}

const QUALITY_STEPS = [0.92, 0.85, 0.78, 0.70, 0.62, 0.54, 0.45, 0.35, 0.25, 0.18];
const FALLBACK_QUALITY_STEPS = [0.65, 0.45, 0.30];

function canvasToWebpBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("No se pudo generar el Blob WebP desde el lienzo."));
          return;
        }
        resolve(blob);
      },
      "image/webp",
      quality
    );
  });
}

function loadDrawableSource(
  source: Blob | File
): Promise<{ sourceElement: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  return new Promise(async (resolve, reject) => {
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(source);
        resolve({
          sourceElement: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        });
        return;
      } catch {
        // Fallback a HTMLImageElement en caso de que createImageBitmap falle con ciertos formatos
      }
    }

    const objectUrl = URL.createObjectURL(source);
    const img = new Image();
    img.onload = () => {
      resolve({
        sourceElement: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Error al cargar la imagen en memoria."));
    };
    img.src = objectUrl;
  });
}

function drawProportionalContain(
  ctx: CanvasRenderingContext2D,
  sourceElement: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  targetSize: number,
  paddingPercent: number,
  innerScale = 1.0
): void {
  ctx.clearRect(0, 0, targetSize, targetSize);

  const safePaddingPercent = Math.max(0, Math.min(25, paddingPercent));
  const availableArea = targetSize * (1 - (safePaddingPercent * 2) / 100) * innerScale;

  const scale = Math.min(availableArea / srcWidth, availableArea / srcHeight);
  const drawWidth = srcWidth * scale;
  const drawHeight = srcHeight * scale;

  const dx = (targetSize - drawWidth) / 2;
  const dy = (targetSize - drawHeight) / 2;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sourceElement, dx, dy, drawWidth, drawHeight);
}

export async function convertImageToStickerWebp(
  source: Blob | File,
  options?: ProcessingOptions
): Promise<ImageToWebpResult> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("convertImageToStickerWebp solo puede ejecutarse en el navegador.");
  }

  const { sourceElement, width: srcW, height: srcH, cleanup } = await loadDrawableSource(source);

  try {
    const targetSize = WHATSAPP_LIMITS.STICKER_SIZE_PX;
    const canvas = document.createElement("canvas");
    canvas.width = targetSize;
    canvas.height = targetSize;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo obtener el contexto 2D del canvas.");
    }

    const basePadding = options?.paddingPercent ?? 4;
    drawProportionalContain(ctx, sourceElement, srcW, srcH, targetSize, basePadding, 1.0);

    const initialQ = options?.initialQuality ?? 0.92;
    const steps = [
      initialQ,
      ...QUALITY_STEPS.filter((q) => q < initialQ),
    ];

    let chosenBlob: Blob | null = null;
    let qualityUsed = steps[steps.length - 1];

    for (const quality of steps) {
      const blob = await canvasToWebpBlob(canvas, quality);
      if (blob.size <= WHATSAPP_LIMITS.MAX_STATIC_BYTES) {
        chosenBlob = blob;
        qualityUsed = quality;
        break;
      }
    }

    // Red de seguridad: si aún supera 100 KB, re-escalar interiormente
    if (!chosenBlob) {
      const innerScales = [0.85, 0.72];

      for (const scale of innerScales) {
        drawProportionalContain(ctx, sourceElement, srcW, srcH, targetSize, basePadding, scale);

        for (const quality of FALLBACK_QUALITY_STEPS) {
          const blob = await canvasToWebpBlob(canvas, quality);
          if (blob.size <= WHATSAPP_LIMITS.MAX_STATIC_BYTES) {
            chosenBlob = blob;
            qualityUsed = quality;
            break;
          }
        }
        if (chosenBlob) break;
      }
    }

    // Si aún con todo el fallback no baja (extremo), usamos el último intento más comprimido
    if (!chosenBlob) {
      chosenBlob = await canvasToWebpBlob(canvas, 0.20);
      qualityUsed = 0.20;
    }

    return {
      blob: chosenBlob,
      width: targetSize,
      height: targetSize,
      sizeBytes: chosenBlob.size,
      qualityUsed,
    };
  } finally {
    cleanup();
  }
}
