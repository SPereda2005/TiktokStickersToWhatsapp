import { ProcessingOptions } from "@/types/sticker";
import { convertImageToStickerWebp } from "./imageToWebp";

export interface VideoToStickerResult {
  blob: Blob;
  width: number;
  height: number;
  sizeBytes: number;
  isAnimated: boolean;
  usedStaticFrameFallback: boolean;
}

export async function convertVideoToStickerWebp(
  file: File,
  options?: ProcessingOptions & { captureTimeSec?: number }
): Promise<VideoToStickerResult> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    throw new Error("convertVideoToStickerWebp solo puede ejecutarse en el navegador.");
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = objectUrl;

  try {
    // 1. Esperar metadatos para conocer la duración y dimensiones
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanupListeners();
        reject(new Error("Tiempo de espera agotado al cargar los metadatos del video."));
      }, 8000);

      const onLoaded = () => {
        cleanupListeners();
        resolve();
      };

      const onError = () => {
        cleanupListeners();
        reject(new Error("Error al leer el archivo de video."));
      };

      const cleanupListeners = () => {
        clearTimeout(timeout);
        video.removeEventListener("loadedmetadata", onLoaded);
        video.removeEventListener("error", onError);
      };

      video.addEventListener("loadedmetadata", onLoaded);
      video.addEventListener("error", onError);
    });

    // 2. Calcular segundo de captura y hacer seek
    const duration = isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const targetTime = Math.min(options?.captureTimeSec ?? 0.2, Math.max(0, duration / 2));

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanupListeners();
        reject(new Error("Tiempo de espera agotado al buscar el fotograma del video."));
      }, 8000);

      const onSeeked = () => {
        cleanupListeners();
        resolve();
      };

      const onError = () => {
        cleanupListeners();
        reject(new Error("Error al posicionarse en el fotograma del video."));
      };

      const cleanupListeners = () => {
        clearTimeout(timeout);
        video.removeEventListener("seeked", onSeeked);
        video.removeEventListener("error", onError);
      };

      video.addEventListener("seeked", onSeeked);
      video.addEventListener("error", onError);
      video.currentTime = targetTime;
    });

    // 3. Capturar fotograma en un lienzo temporal
    const vWidth = video.videoWidth || 512;
    const vHeight = video.videoHeight || 512;

    const frameCanvas = document.createElement("canvas");
    frameCanvas.width = vWidth;
    frameCanvas.height = vHeight;

    const ctx = frameCanvas.getContext("2d");
    if (!ctx) {
      throw new Error("No se pudo obtener el contexto 2D para capturar el video.");
    }

    ctx.drawImage(video, 0, 0, vWidth, vHeight);

    const frameBlob = await new Promise<Blob>((resolve, reject) => {
      frameCanvas.toBlob((b) => {
        if (!b) {
          reject(new Error("No se pudo extraer el fotograma del video como imagen."));
          return;
        }
        resolve(b);
      }, "image/png");
    });

    // 4. Delegar conversión a convertImageToStickerWebp
    const stickerResult = await convertImageToStickerWebp(frameBlob, options);

    return {
      blob: stickerResult.blob,
      width: stickerResult.width,
      height: stickerResult.height,
      sizeBytes: stickerResult.sizeBytes,
      isAnimated: false,
      usedStaticFrameFallback: true,
    };
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
