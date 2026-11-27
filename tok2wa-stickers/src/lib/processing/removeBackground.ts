export interface RemoveBackgroundOptions {
  onProgress?: (progressPercent: number) => void;
}

export async function removeImageBackground(
  source: Blob | File,
  options?: RemoveBackgroundOptions
): Promise<Blob> {
  if (typeof window === "undefined") {
    throw new Error("removeImageBackground solo puede ejecutarse en el navegador.");
  }

  const { removeBackground } = await import("@imgly/background-removal");

  const resultBlob = await removeBackground(source, {
    output: {
      format: "image/png",
    },
    progress: (_key: string, current: number, total: number) => {
      if (options?.onProgress && total > 0) {
        const percent = Math.min(100, Math.max(0, Math.round((current / total) * 100)));
        options.onProgress(percent);
      }
    },
  });

  return resultBlob;
}
