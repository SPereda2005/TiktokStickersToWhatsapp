"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  WHATSAPP_LIMITS,
  StickerItem,
  StickerPackMetadata,
  ProcessingOptions,
  ExtractedTikTokSticker,
} from "@/types/sticker";
import { validateInputFile } from "@/lib/utils/fileValidation";
import { convertImageToStickerWebp } from "@/lib/processing/imageToWebp";
import { convertVideoToStickerWebp } from "@/lib/processing/videoToWebp";
import { generateTrayIcon } from "@/lib/processing/generateTrayIcon";

export interface UseStickerPackReturn {
  stickers: StickerItem[];
  metadata: StickerPackMetadata;
  notice: string | null;
  readyStickers: StickerItem[];
  readyCount: number;
  processingCount: number;
  remainingSlots: number;
  canExportWastickers: boolean;
  canExportZip: boolean;
  staticReadyStickers: StickerItem[];
  animatedReadyStickers: StickerItem[];
  staticReadyCount: number;
  animatedReadyCount: number;
  hasMixedTypes: boolean;
  canExportStaticWastickers: boolean;
  canExportAnimatedWastickers: boolean;
  addFiles: (inputFiles: File[] | FileList, options?: ProcessingOptions) => Promise<void>;
  addExtractedStickers: (items: ExtractedTikTokSticker[]) => Promise<void>;
  reprocessSticker: (
    id: string,
    params?: { sourceBlob?: Blob; options?: ProcessingOptions; backgroundRemoved?: boolean }
  ) => Promise<void>;
  removeSticker: (id: string) => void;
  clearPack: () => void;
  updateMetadata: (patch: Partial<Pick<StickerPackMetadata, "name" | "publisher">>) => void;
  setTrayIconFromSticker: (stickerId: string) => Promise<void>;
  clearNotice: () => void;
}

export function useStickerPack(): UseStickerPackReturn {
  const [stickers, setStickers] = useState<StickerItem[]>([]);
  const [metadata, setMetadata] = useState<StickerPackMetadata>({
    identifier: "tok2wa_pack",
    name: "Mi Pack TikTok",
    publisher: process.env.NEXT_PUBLIC_DEFAULT_PUBLISHER || "Tok2WA",
    trayIconBlob: null,
    trayIconUrl: null,
  });
  const [notice, setNotice] = useState<string | null>(null);

  // Rastreo de todas las ObjectURLs activas para evitar fugas de memoria
  const objectUrlsRef = useRef<Set<string>>(new Set());

  const createTrackedUrl = useCallback((blob: Blob | File): string => {
    const url = URL.createObjectURL(blob);
    objectUrlsRef.current.add(url);
    return url;
  }, []);

  const revokeTrackedUrl = useCallback((url: string | null) => {
    if (url && objectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      objectUrlsRef.current.delete(url);
    }
  }, []);

  // Cleanup general al desmontar el componente
  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  // Sincronización en refs para evitar closures obsoletos en procesos asíncronos concurrentes
  const stickersRef = useRef<StickerItem[]>(stickers);
  useEffect(() => {
    stickersRef.current = stickers;
  }, [stickers]);

  const metadataRef = useRef<StickerPackMetadata>(metadata);
  useEffect(() => {
    metadataRef.current = metadata;
  }, [metadata]);

  const clearNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const updateMetadata = useCallback(
    (patch: Partial<Pick<StickerPackMetadata, "name" | "publisher">>) => {
      setMetadata((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  // Helper para conversión vía API en servidor (/api/convert) con soporte para animación real
  const convertViaServerApi = useCallback(
    async (payload: {
      file?: File;
      dataUrl?: string;
      paddingPercent?: number;
    }): Promise<{
      blob: Blob;
      isAnimated: boolean;
      width: number;
      height: number;
      sizeBytes: number;
    }> => {
      let response: Response;

      if (payload.file) {
        const formData = new FormData();
        formData.append("file", payload.file);
        if (typeof payload.paddingPercent === "number") {
          formData.append("paddingPercent", String(payload.paddingPercent));
        }
        response = await fetch("/api/convert", {
          method: "POST",
          body: formData,
        });
      } else if (payload.dataUrl) {
        response = await fetch("/api/convert", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dataUrl: payload.dataUrl,
            paddingPercent: payload.paddingPercent,
          }),
        });
      } else {
        throw new Error("Se requiere un archivo o un dataUrl para convertir.");
      }

      if (!response.ok) {
        let errorMsg = "No se pudo convertir el sticker en el servidor.";
        try {
          const errJson = await response.json();
          if (errJson.error) errorMsg = errJson.error;
        } catch {}
        throw new Error(errorMsg);
      }

      const blob = await response.blob();
      const isAnimated = response.headers.get("X-Sticker-Animated") === "true";
      const width = Number(response.headers.get("X-Sticker-Width")) || 512;
      const height = Number(response.headers.get("X-Sticker-Height")) || 512;

      return {
        blob,
        isAnimated,
        width,
        height,
        sizeBytes: blob.size,
      };
    },
    []
  );

  const setTrayIconFromSticker = useCallback(
    async (stickerId: string): Promise<void> => {
      const target = stickersRef.current.find((s) => s.id === stickerId);
      if (!target) return;

      const sourceToUse = target.processedBlob || target.originalFile;
      try {
        const trayResult = await generateTrayIcon(sourceToUse);
        const newUrl = createTrackedUrl(trayResult.blob);

        setMetadata((prev) => {
          revokeTrackedUrl(prev.trayIconUrl);
          return {
            ...prev,
            trayIconBlob: trayResult.blob,
            trayIconUrl: newUrl,
          };
        });
      } catch (err) {
        setNotice(
          err instanceof Error
            ? err.message
            : "No se pudo generar el ícono de bandeja a partir del sticker seleccionado."
        );
      }
    },
    [createTrackedUrl, revokeTrackedUrl]
  );

  const removeSticker = useCallback(
    (id: string) => {
      const item = stickersRef.current.find((s) => s.id === id);
      if (item) {
        revokeTrackedUrl(item.originalUrl);
        revokeTrackedUrl(item.processedUrl);
      }
      setStickers((prev) => prev.filter((s) => s.id !== id));
    },
    [revokeTrackedUrl]
  );

  const clearPack = useCallback(() => {
    stickersRef.current.forEach((item) => {
      revokeTrackedUrl(item.originalUrl);
      revokeTrackedUrl(item.processedUrl);
    });
    revokeTrackedUrl(metadataRef.current.trayIconUrl);

    setStickers([]);
    setMetadata((prev) => ({
      ...prev,
      trayIconBlob: null,
      trayIconUrl: null,
    }));
    setNotice(null);
  }, [revokeTrackedUrl]);

  const addFiles = useCallback(
    async (inputFiles: File[] | FileList, options?: ProcessingOptions): Promise<void> => {
      const filesArray = Array.from(inputFiles);
      if (filesArray.length === 0) return;

      const currentCount = stickersRef.current.length;
      const availableSlots = WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK - currentCount;

      if (availableSlots <= 0) {
        setNotice(
          `El paquete ya alcanzó el límite máximo de ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK} stickers.`
        );
        return;
      }

      let filesToConsider = filesArray;
      const noticesAccumulated: string[] = [];

      if (filesArray.length > availableSlots) {
        noticesAccumulated.push(
          `Solo se procesaron ${availableSlots} archivo(s) para no exceder el máximo de ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK} stickers.`
        );
        filesToConsider = filesArray.slice(0, availableSlots);
      }

      const validEntries: { file: File; kind: "image" | "video"; id: string }[] = [];

      for (const file of filesToConsider) {
        const validation = validateInputFile(file);
        if (!validation.valid || !validation.kind) {
          noticesAccumulated.push(
            `"${file.name}": ${validation.error || "Archivo no admitido."}`
          );
        } else {
          const uniqueId = `stk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
          validEntries.push({ file, kind: validation.kind, id: uniqueId });
        }
      }

      if (noticesAccumulated.length > 0) {
        setNotice(noticesAccumulated.join(" "));
      }

      if (validEntries.length === 0) return;

      // 1. Añadir inmediatamente ítems iniciales con status "processing"
      const initialItems: StickerItem[] = validEntries.map(({ file, id }) => ({
        id,
        originalName: file.name,
        originalFile: file,
        originalUrl: createTrackedUrl(file),
        processedBlob: null,
        processedUrl: null,
        sizeBytes: file.size,
        width: 0,
        height: 0,
        isAnimated: false,
        backgroundRemoved: false,
        status: "processing",
        createdAt: Date.now(),
      }));

      setStickers((prev) => [...prev, ...initialItems]);

      // 2. Procesamiento con concurrencia controlada (de 2 en 2)
      const CONCURRENCY = 2;
      for (let i = 0; i < validEntries.length; i += CONCURRENCY) {
        const chunk = validEntries.slice(i, i + CONCURRENCY);

        await Promise.all(
          chunk.map(async ({ file, kind, id }) => {
            try {
              let resultBlob: Blob;
              let width: number = WHATSAPP_LIMITS.STICKER_SIZE_PX;
              let height: number = WHATSAPP_LIMITS.STICKER_SIZE_PX;
              let isAnimated = false;

              const isPotentiallyAnimated =
                kind === "video" ||
                file.type === "image/gif" ||
                file.type === "image/webp";

              if (isPotentiallyAnimated) {
                try {
                  const serverResult = await convertViaServerApi({
                    file,
                    paddingPercent: options?.paddingPercent ?? 4,
                  });
                  resultBlob = serverResult.blob;
                  width = serverResult.width;
                  height = serverResult.height;
                  isAnimated = serverResult.isAnimated;
                } catch {
                  // Fallback a procesador cliente
                  if (kind === "video") {
                    const vidFallback = await convertVideoToStickerWebp(file, options);
                    resultBlob = vidFallback.blob;
                    width = vidFallback.width;
                    height = vidFallback.height;
                    isAnimated = false;
                  } else {
                    const imgFallback = await convertImageToStickerWebp(file, options);
                    resultBlob = imgFallback.blob;
                    width = imgFallback.width;
                    height = imgFallback.height;
                    isAnimated = false;
                  }
                  setNotice(
                    `El archivo "${file.name}" se convirtió como sticker estático (fallback local).`
                  );
                }
              } else {
                // Imagen estática simple en cliente
                const imgResult = await convertImageToStickerWebp(file, options);
                resultBlob = imgResult.blob;
                width = imgResult.width;
                height = imgResult.height;
                isAnimated = false;
              }

              const processedUrl = createTrackedUrl(resultBlob);

              setStickers((prev) =>
                prev.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        processedBlob: resultBlob,
                        processedUrl,
                        sizeBytes: resultBlob.size,
                        width,
                        height,
                        isAnimated,
                        status: "ready",
                      }
                    : item
                )
              );

              // Si aún no hay tray icon, generarlo automáticamente con el primer sticker listo
              if (!metadataRef.current.trayIconBlob) {
                try {
                  const trayResult = await generateTrayIcon(resultBlob);
                  const trayUrl = createTrackedUrl(trayResult.blob);
                  setMetadata((prev) => {
                    if (prev.trayIconBlob) return prev;
                    return {
                      ...prev,
                      trayIconBlob: trayResult.blob,
                      trayIconUrl: trayUrl,
                    };
                  });
                } catch {}
              }
            } catch (err) {
              const errorMessage =
                err instanceof Error ? err.message : "Error al procesar el archivo.";
              setStickers((prev) =>
                prev.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        status: "error",
                        errorMessage,
                      }
                    : item
                )
              );
            }
          })
        );
      }
    },
    [convertViaServerApi, createTrackedUrl, setNotice]
  );

  // Nueva acción: agregar stickers extraídos de TikTok
  const addExtractedStickers = useCallback(
    async (items: ExtractedTikTokSticker[]): Promise<void> => {
      if (items.length === 0) return;

      const currentCount = stickersRef.current.length;
      const availableSlots = WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK - currentCount;

      if (availableSlots <= 0) {
        setNotice(
          `El paquete ya alcanzó el límite máximo de ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK} stickers.`
        );
        return;
      }

      let itemsToConsider = items;
      if (items.length > availableSlots) {
        setNotice(
          `Solo se agregaron ${availableSlots} sticker(s) para no exceder el máximo de ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK}.`
        );
        itemsToConsider = items.slice(0, availableSlots);
      }

      // Convertir dataUrls a Files iniciales para el estado
      const preparedEntries: {
        item: ExtractedTikTokSticker;
        file: File;
        id: string;
      }[] = [];

      for (const item of itemsToConsider) {
        try {
          const res = await fetch(item.previewDataUrl);
          const blob = await res.blob();
          const cleanName = `tiktok_${item.authorHandle || "sticker"}_${item.id.slice(-6)}.webp`;
          const file = new File([blob], cleanName, { type: item.mimeType || "image/webp" });
          const id = `stk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
          preparedEntries.push({ item, file, id });
        } catch {
          // Si falla la decodificación de alguno, ignorar
        }
      }

      if (preparedEntries.length === 0) return;

      const initialItems: StickerItem[] = preparedEntries.map(({ item, file, id }) => ({
        id,
        originalName: file.name,
        originalFile: file,
        originalUrl: createTrackedUrl(file),
        processedBlob: null,
        processedUrl: null,
        sizeBytes: file.size,
        width: item.width || 512,
        height: item.height || 512,
        isAnimated: item.isAnimated,
        backgroundRemoved: false,
        status: "processing",
        createdAt: Date.now(),
      }));

      setStickers((prev) => [...prev, ...initialItems]);

      // Procesar vía /api/convert de 2 en 2
      const CONCURRENCY = 2;
      for (let i = 0; i < preparedEntries.length; i += CONCURRENCY) {
        const chunk = preparedEntries.slice(i, i + CONCURRENCY);

        await Promise.all(
          chunk.map(async ({ item, id }) => {
            try {
              const serverResult = await convertViaServerApi({
                dataUrl: item.previewDataUrl,
                paddingPercent: 4,
              });

              const processedUrl = createTrackedUrl(serverResult.blob);

              setStickers((prev) =>
                prev.map((s) =>
                  s.id === id
                    ? {
                        ...s,
                        processedBlob: serverResult.blob,
                        processedUrl,
                        sizeBytes: serverResult.sizeBytes,
                        width: serverResult.width,
                        height: serverResult.height,
                        isAnimated: serverResult.isAnimated,
                        status: "ready",
                      }
                    : s
                )
              );

              if (!metadataRef.current.trayIconBlob) {
                try {
                  const trayResult = await generateTrayIcon(serverResult.blob);
                  const trayUrl = createTrackedUrl(trayResult.blob);
                  setMetadata((prev) => {
                    if (prev.trayIconBlob) return prev;
                    return {
                      ...prev,
                      trayIconBlob: trayResult.blob,
                      trayIconUrl: trayUrl,
                    };
                  });
                } catch {}
              }
            } catch (err) {
              const errorMessage =
                err instanceof Error ? err.message : "Error al procesar el sticker de TikTok.";
              setStickers((prev) =>
                prev.map((s) => (s.id === id ? { ...s, status: "error", errorMessage } : s))
              );
            }
          })
        );
      }
    },
    [convertViaServerApi, createTrackedUrl, setNotice]
  );

  const reprocessSticker = useCallback(
    async (
      id: string,
      params?: {
        sourceBlob?: Blob;
        options?: ProcessingOptions;
        backgroundRemoved?: boolean;
      }
    ): Promise<void> => {
      const target = stickersRef.current.find((s) => s.id === id);
      if (!target) return;

      setStickers((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: "processing", errorMessage: undefined } : s))
      );

      try {
        const sourceToUse = params?.sourceBlob ?? target.originalFile;
        const result = await convertImageToStickerWebp(sourceToUse, params?.options);

        // Revocar la URL anterior
        revokeTrackedUrl(target.processedUrl);
        const newProcessedUrl = createTrackedUrl(result.blob);

        setStickers((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  processedBlob: result.blob,
                  processedUrl: newProcessedUrl,
                  sizeBytes: result.sizeBytes,
                  width: result.width,
                  height: result.height,
                  backgroundRemoved:
                    params?.backgroundRemoved !== undefined
                      ? params.backgroundRemoved
                      : s.backgroundRemoved,
                  status: "ready",
                }
              : s
          )
        );
      } catch (err) {
        const errorMessage =
          err instanceof Error ? err.message : "Error al reprocesar el sticker.";
        setStickers((prev) =>
          prev.map((s) => (s.id === id ? { ...s, status: "error", errorMessage } : s))
        );
      }
    },
    [createTrackedUrl, revokeTrackedUrl]
  );

  // Valores derivados computados
  const readyStickers = useMemo(
    () => stickers.filter((s) => s.status === "ready" && s.processedBlob !== null),
    [stickers]
  );

  const readyCount = readyStickers.length;
  const processingCount = useMemo(
    () => stickers.filter((s) => s.status === "processing").length,
    [stickers]
  );
  const remainingSlots = Math.max(0, WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK - stickers.length);

  // Valores derivados para separación de estáticos vs animados
  const staticReadyStickers = useMemo(
    () => readyStickers.filter((s) => !s.isAnimated),
    [readyStickers]
  );
  const animatedReadyStickers = useMemo(
    () => readyStickers.filter((s) => s.isAnimated),
    [readyStickers]
  );
  const staticReadyCount = staticReadyStickers.length;
  const animatedReadyCount = animatedReadyStickers.length;
  const hasMixedTypes = staticReadyCount > 0 && animatedReadyCount > 0;

  const canExportStaticWastickers =
    staticReadyCount >= WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK &&
    staticReadyCount <= WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK &&
    processingCount === 0;

  const canExportAnimatedWastickers =
    animatedReadyCount >= WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK &&
    animatedReadyCount <= WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK &&
    processingCount === 0;

  const canExportWastickers = hasMixedTypes
    ? canExportStaticWastickers || canExportAnimatedWastickers
    : readyCount >= WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK &&
      readyCount <= WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK &&
      processingCount === 0;

  const canExportZip = readyCount >= 1 && processingCount === 0;

  return {
    stickers,
    metadata,
    notice,
    readyStickers,
    readyCount,
    processingCount,
    remainingSlots,
    canExportWastickers,
    canExportZip,
    staticReadyStickers,
    animatedReadyStickers,
    staticReadyCount,
    animatedReadyCount,
    hasMixedTypes,
    canExportStaticWastickers,
    canExportAnimatedWastickers,
    addFiles,
    addExtractedStickers,
    reprocessSticker,
    removeSticker,
    clearPack,
    updateMetadata,
    setTrayIconFromSticker,
    clearNotice,
  };
}
