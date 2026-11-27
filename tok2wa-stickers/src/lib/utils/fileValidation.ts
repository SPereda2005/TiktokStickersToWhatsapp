import { WHATSAPP_LIMITS } from "@/types/sticker";

export const ACCEPTED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const ACCEPTED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
] as const;

export const MAX_INPUT_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

const IMAGE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".webp", ".gif"];
const VIDEO_EXTENSIONS = [".mp4", ".webm"];

export function isImageFile(file: File): boolean {
  if (ACCEPTED_IMAGE_TYPES.includes(file.type as (typeof ACCEPTED_IMAGE_TYPES)[number])) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function isVideoFile(file: File): boolean {
  if (ACCEPTED_VIDEO_TYPES.includes(file.type as (typeof ACCEPTED_VIDEO_TYPES)[number])) {
    return true;
  }
  const lowerName = file.name.toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
}

export function validateInputFile(file: File): {
  valid: boolean;
  kind?: "image" | "video";
  error?: string;
} {
  if (file.size > MAX_INPUT_FILE_BYTES) {
    return {
      valid: false,
      error: `El archivo supera el tamaño máximo permitido (${formatBytes(MAX_INPUT_FILE_BYTES)}).`,
    };
  }

  if (isImageFile(file)) {
    return { valid: true, kind: "image" };
  }

  if (isVideoFile(file)) {
    return { valid: true, kind: "video" };
  }

  return {
    valid: false,
    error: "Formato no soportado. Usa imágenes (PNG, JPG, WebP, GIF) o videos cortos (MP4, WebM).",
  };
}

export function isWithinWhatsAppLimit(sizeBytes: number, isAnimated: boolean): boolean {
  const maxAllowed = isAnimated
    ? WHATSAPP_LIMITS.MAX_ANIMATED_BYTES
    : WHATSAPP_LIMITS.MAX_STATIC_BYTES;
  return sizeBytes <= maxAllowed;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
}

export function sanitizeFileName(name: string, fallback = "tok2wa_pack"): string {
  const normalized = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Remueve tildes y diacríticos
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "");

  return normalized.length > 0 ? normalized : fallback;
}
