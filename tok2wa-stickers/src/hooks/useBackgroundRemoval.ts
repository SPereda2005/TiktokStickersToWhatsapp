"use client";

import { useState, useCallback } from "react";
import { removeImageBackground } from "@/lib/processing/removeBackground";

export interface UseBackgroundRemovalReturn {
  processingId: string | null;
  isRemoving: boolean;
  progress: number;
  error: string | null;
  runBackgroundRemoval: (stickerId: string, source: Blob | File) => Promise<Blob | null>;
  clearError: () => void;
}

export function useBackgroundRemoval(): UseBackgroundRemovalReturn {
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [progress, setProgress] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const runBackgroundRemoval = useCallback(
    async (stickerId: string, source: Blob | File): Promise<Blob | null> => {
      if (processingId !== null) {
        setError("Espera a que termine de quitarse el fondo del sticker actual.");
        return null;
      }

      setProcessingId(stickerId);
      setProgress(0);
      setError(null);

      try {
        const resultBlob = await removeImageBackground(source, {
          onProgress: (pct) => setProgress(pct),
        });
        return resultBlob;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "No se pudo remover el fondo de la imagen seleccionada.";
        setError(message);
        return null;
      } finally {
        setProcessingId(null);
        setProgress(0);
      }
    },
    [processingId]
  );

  return {
    processingId,
    isRemoving: processingId !== null,
    progress,
    error,
    runBackgroundRemoval,
    clearError,
  };
}
