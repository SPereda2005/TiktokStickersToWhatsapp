export const WHATSAPP_LIMITS = {
  STICKER_SIZE_PX: 512,
  TRAY_ICON_SIZE_PX: 96,
  MAX_STATIC_BYTES: 100 * 1024, // 100 KB
  MAX_ANIMATED_BYTES: 500 * 1024, // 500 KB
  MAX_TRAY_ICON_BYTES: 50 * 1024, // 50 KB
  MIN_STICKERS_PER_PACK: 3,
  MAX_STICKERS_PER_PACK: 30,
} as const;

export type StickerStatus = "pending" | "processing" | "ready" | "error";

export type DeviceType = "mobile-android" | "mobile-ios" | "desktop";

export type ExportFormat = "wastickers" | "zip" | "single-webp";

export interface StickerItem {
  id: string;
  originalName: string;
  originalFile: File;
  originalUrl: string;
  processedBlob: Blob | null;
  processedUrl: string | null;
  sizeBytes: number;
  width: number;
  height: number;
  isAnimated: boolean;
  backgroundRemoved: boolean;
  status: StickerStatus;
  errorMessage?: string;
  createdAt: number;
}

export interface StickerPackMetadata {
  identifier: string;
  name: string;
  publisher: string;
  trayIconBlob: Blob | null;
  trayIconUrl: string | null;
}

export interface ProcessingOptions {
  removeBackground?: boolean;
  paddingPercent?: number; // Margen transparente interior (ej. 4%)
  initialQuality?: number; // 0.0 - 1.0 para compresión WebP
}

export type StickerSourceOrigin = "upload" | "tiktok-comment" | "tiktok-dm";

export interface ExtractedTikTokSticker {
  id: string;
  sourceUrl: string;
  previewDataUrl: string; // data:image/...;base64,... para evitar bloqueos CORS/403 del CDN en el navegador
  mimeType: string;
  isAnimated: boolean;
  width?: number;
  height?: number;
  authorHandle?: string;
  commentText?: string;
  origin: "comment-api" | "comment-dom" | "network-media";
}

export interface TikTokExtractDiagnostics {
  commentsScanned: number;
  placeholderStickersDetected: number; // Comentarios con "[Sticker]" cuyo asset no vino expuesto en JSON
  usedSavedSession: boolean;
  captchaOrLoginWallDetected: boolean;
  warnings: string[];
}

export interface TikTokExtractResponse {
  ok: boolean;
  videoUrl: string;
  stickers: ExtractedTikTokSticker[];
  diagnostics: TikTokExtractDiagnostics;
  error?: string;
}
