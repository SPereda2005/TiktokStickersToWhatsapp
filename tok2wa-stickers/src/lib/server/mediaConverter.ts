import sharp, { Metadata } from "sharp";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { WHATSAPP_LIMITS } from "@/types/sticker";

const execFileAsync = promisify(execFile);

export interface ConvertedStickerResult {
  buffer: Buffer;
  mimeType: "image/webp";
  width: number;
  height: number;
  sizeBytes: number;
  isAnimated: boolean;
  qualityUsed: number;
  fpsUsed?: number;
}

export async function detectIfAnimated(
  buffer: Buffer,
  mimeType?: string
): Promise<boolean> {
  const normMime = mimeType?.toLowerCase() || "";

  // 1. Formatos estrictamente estáticos
  if (
    normMime === "image/jpeg" ||
    normMime === "image/jpg" ||
    normMime === "image/png" ||
    normMime === "image/heic" ||
    normMime === "image/heif"
  ) {
    return false;
  }

  // 2. Videos obvios
  if (normMime.startsWith("video/")) {
    return true;
  }

  // 3. Inspección mediante Sharp (WebP animado, GIF animado, etc.)
  try {
    const meta = await sharp(buffer, { animated: true }).metadata();
    if ((meta.pages ?? 1) > 1) {
      return true;
    }
  } catch {
    // Si sharp falla (por ejemplo con formatos de video o firmas no soportadas por libvips)
  }

  // 4. Firmas binarias básicas y defensivas
  if (buffer.length >= 12) {
    // WebP animado contiene chunk ANIM
    const header = buffer.subarray(0, 64).toString("latin1");
    if (header.includes("WEBP") && header.includes("ANIM")) {
      return true;
    }
    // GIF animado
    if (buffer.subarray(0, 3).toString("ascii") === "GIF") {
      const hex = buffer.toString("hex");
      // 0021f904 es el Graphic Control Extension de GIF (presente múltiples veces en GIFs animados)
      const matches = hex.match(/0021f904/g);
      if (matches && matches.length > 1) {
        return true;
      }
    }
    // WebM contenedor (EBML header)
    if (buffer.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) {
      return true;
    }
    // MP4/MOV contenedor: inspeccionar brand 'ftyp'
    // Los contenedores HEIC/HEIF usan 'ftyp' pero con major_brand tipo heic, heix, hevc, mif1, msf1
    const ftypIdx = buffer.indexOf(Buffer.from("ftyp"));
    if (ftypIdx !== -1 && ftypIdx <= 16 && buffer.length >= ftypIdx + 8) {
      const brand = buffer.subarray(ftypIdx + 4, ftypIdx + 8).toString("latin1");
      const videoBrands = ["mp41", "mp42", "isom", "iso2", "M4V ", "qt  ", "avc1"];
      const heicBrands = ["heic", "heix", "hevc", "mif1", "msf1", "heim", "heis"];

      if (heicBrands.includes(brand)) {
        return false;
      }
      if (videoBrands.includes(brand)) {
        return true;
      }
    }
  }

  return false;
}

export async function convertMediaToWhatsAppWebp(
  inputBuffer: Buffer,
  options?: {
    mimeType?: string;
    paddingPercent?: number;
    maxDurationSec?: number;
  }
): Promise<ConvertedStickerResult> {
  const isAnimated = await detectIfAnimated(inputBuffer, options?.mimeType);

  // 1. CASO ESTÁTICO (!isAnimated)
  if (!isAnimated) {
    const paddingPercent = Math.max(0, Math.min(20, options?.paddingPercent ?? 4));
    const targetSize = WHATSAPP_LIMITS.STICKER_SIZE_PX; // 512
    const innerSize = Math.round(targetSize * (1 - (paddingPercent * 2) / 100));

    const staticQualities = [90, 82, 74, 65, 55, 45, 35, 25];

    let chosenBuffer: Buffer | null = null;
    let chosenQuality = staticQualities[staticQualities.length - 1];

    for (const q of staticQualities) {
      const out = await sharp(inputBuffer)
        .resize(innerSize, innerSize, {
          fit: "contain",
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .extend({
          top: Math.floor((targetSize - innerSize) / 2),
          bottom: Math.ceil((targetSize - innerSize) / 2),
          left: Math.floor((targetSize - innerSize) / 2),
          right: Math.ceil((targetSize - innerSize) / 2),
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        })
        .webp({ quality: q, effort: 6 })
        .toBuffer();

      if (out.length <= WHATSAPP_LIMITS.MAX_STATIC_BYTES) {
        chosenBuffer = out;
        chosenQuality = q;
        break;
      }
    }

    // Red de seguridad si supera 100 KB
    if (!chosenBuffer) {
      const fallbackInner = Math.round(targetSize * 0.85);
      const fallbackQualities = [60, 45, 30];

      for (const q of fallbackQualities) {
        const out = await sharp(inputBuffer)
          .resize(fallbackInner, fallbackInner, {
            fit: "contain",
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .extend({
            top: Math.floor((targetSize - fallbackInner) / 2),
            bottom: Math.ceil((targetSize - fallbackInner) / 2),
            left: Math.floor((targetSize - fallbackInner) / 2),
            right: Math.ceil((targetSize - fallbackInner) / 2),
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .webp({ quality: q, effort: 6 })
          .toBuffer();

        if (out.length <= WHATSAPP_LIMITS.MAX_STATIC_BYTES) {
          chosenBuffer = out;
          chosenQuality = q;
          break;
        }
      }

      if (!chosenBuffer) {
        chosenBuffer = await sharp(inputBuffer)
          .resize(fallbackInner, fallbackInner, {
            fit: "contain",
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .extend({
            top: Math.floor((targetSize - fallbackInner) / 2),
            bottom: Math.ceil((targetSize - fallbackInner) / 2),
            left: Math.floor((targetSize - fallbackInner) / 2),
            right: Math.ceil((targetSize - fallbackInner) / 2),
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .webp({ quality: 20, effort: 6 })
          .toBuffer();
        chosenQuality = 20;
      }
    }

    return {
      buffer: chosenBuffer,
      mimeType: "image/webp",
      width: targetSize,
      height: targetSize,
      sizeBytes: chosenBuffer.length,
      isAnimated: false,
      qualityUsed: chosenQuality,
    };
  }

  // 2. CASO ANIMADO (isAnimated)
  let meta: Metadata | null = null;
  try {
    meta = await sharp(inputBuffer, { animated: true }).metadata();
  } catch {
    meta = null;
  }

  // Fast-path para WebP animado ya compatible
  if (
    meta &&
    meta.format === "webp" &&
    meta.width === 512 &&
    (meta.pageHeight ?? meta.height) === 512 &&
    inputBuffer.length <= WHATSAPP_LIMITS.MAX_ANIMATED_BYTES
  ) {
    return {
      buffer: inputBuffer,
      mimeType: "image/webp",
      width: 512,
      height: 512,
      sizeBytes: inputBuffer.length,
      isAnimated: true,
      qualityUsed: 80,
    };
  }

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), "tok2wa-"));

  try {
    const paddingPercent = Math.max(0, Math.min(20, options?.paddingPercent ?? 4));
    const targetSize = WHATSAPP_LIMITS.STICKER_SIZE_PX; // 512
    const innerSize = Math.round(targetSize * (1 - (paddingPercent * 2) / 100));

    let isFrameSequence = false;
    let sequencePattern = "";
    let sourceFps = 12;

    if (meta && meta.format === "webp" && (meta.pages ?? 1) > 1) {
      // Prevención del bug de decodificación de WebP animado en FFmpeg:
      // Desempaquetar fotogramas con sharp
      const totalPages = Math.min(meta.pages || 1, 120);

      // Calcular FPS desde meta.delay (promedio en ms)
      if (Array.isArray(meta.delay) && meta.delay.length > 0) {
        const delays = meta.delay as number[];
        const avgDelay =
          delays.reduce((sum: number, d: number) => sum + d, 0) / delays.length;
        if (avgDelay > 0) {
          sourceFps = Math.max(6, Math.min(24, Math.round(1000 / avgDelay)));
        }
      }

      for (let i = 0; i < totalPages; i++) {
        const framePaddedIndex = String(i + 1).padStart(4, "0");
        const frameFileName = path.join(tmpDir, `frame_${framePaddedIndex}.png`);

        await sharp(inputBuffer, { page: i, pages: 1 })
          .resize(innerSize, innerSize, {
            fit: "contain",
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .extend({
            top: Math.floor((targetSize - innerSize) / 2),
            bottom: Math.ceil((targetSize - innerSize) / 2),
            left: Math.floor((targetSize - innerSize) / 2),
            right: Math.ceil((targetSize - innerSize) / 2),
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .png()
          .toFile(frameFileName);
      }

      isFrameSequence = true;
      sequencePattern = path.join(tmpDir, "frame_%04d.png");
    } else {
      // GIF, MP4, WebM
      let ext = ".mp4";
      if (options?.mimeType === "image/gif" || inputBuffer.subarray(0, 3).toString("ascii") === "GIF") {
        ext = ".gif";
      } else if (options?.mimeType === "video/webm") {
        ext = ".webm";
      }

      const inputFilePath = path.join(tmpDir, `input${ext}`);
      await writeFile(inputFilePath, inputBuffer);
      sequencePattern = inputFilePath;
    }

    // Bucle adaptativo de FFmpeg para garantizar <= 500 KB
    const attempts = [
      { fps: 15, quality: 75, maxDuration: 10 },
      { fps: 12, quality: 65, maxDuration: 10 },
      { fps: 10, quality: 55, maxDuration: 10 },
      { fps: 8, quality: 45, maxDuration: 8 },
      { fps: 8, quality: 32, maxDuration: 6 },
      { fps: 6, quality: 22, maxDuration: 5 },
    ];

    let finalBuffer: Buffer | null = null;
    let usedQuality = attempts[attempts.length - 1].quality;
    let usedFps = attempts[attempts.length - 1].fps;

    for (let i = 0; i < attempts.length; i++) {
      const { fps, quality, maxDuration } = attempts[i];
      const outputPath = path.join(tmpDir, `out_att_${i}.webp`);

      const ffmpegArgs: string[] = [];

      if (isFrameSequence) {
        ffmpegArgs.push(
          "-y",
          "-framerate",
          String(sourceFps),
          "-i",
          sequencePattern,
          "-vf",
          `fps=${fps}`,
          "-c:v",
          "libwebp",
          "-lossless",
          "0",
          "-compression_level",
          "6",
          "-q:v",
          String(quality),
          "-loop",
          "0",
          "-preset",
          "default",
          "-an",
          outputPath
        );
      } else {
        const effectiveMaxDuration = options?.maxDurationSec ?? maxDuration;
        ffmpegArgs.push(
          "-y",
          "-t",
          String(effectiveMaxDuration),
          "-i",
          sequencePattern,
          "-vf",
          `fps=${fps},scale=${innerSize}:${innerSize}:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
          "-c:v",
          "libwebp",
          "-lossless",
          "0",
          "-compression_level",
          "6",
          "-q:v",
          String(quality),
          "-loop",
          "0",
          "-preset",
          "default",
          "-an",
          outputPath
        );
      }

      try {
        await execFileAsync("ffmpeg", ffmpegArgs);
        const outBuf = await readFile(outputPath);

        if (outBuf.length <= WHATSAPP_LIMITS.MAX_ANIMATED_BYTES) {
          finalBuffer = outBuf;
          usedQuality = quality;
          usedFps = fps;
          break;
        }
      } catch (err: unknown) {
        const errorObject = err as { code?: string; message?: string };
        if (errorObject.code === "ENOENT") {
          throw new Error(
            "FFmpeg no está instalado en el sistema. Instálalo en CachyOS con: sudo pacman -S ffmpeg"
          );
        }
        // Continuar al siguiente intento si falló por codificación
      }
    }

    if (!finalBuffer) {
      // Si por duración extrema aún excede 500 KB, recortar a 3s y calidad baja
      const lastOutputPath = path.join(tmpDir, "out_extreme.webp");
      const extremeArgs: string[] = isFrameSequence
        ? [
            "-y",
            "-framerate",
            String(sourceFps),
            "-i",
            sequencePattern,
            "-vf",
            "fps=6",
            "-c:v",
            "libwebp",
            "-lossless",
            "0",
            "-compression_level",
            "6",
            "-q:v",
            "18",
            "-loop",
            "0",
            "-an",
            lastOutputPath,
          ]
        : [
            "-y",
            "-t",
            "3",
            "-i",
            sequencePattern,
            "-vf",
            `fps=6,scale=${innerSize}:${innerSize}:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000`,
            "-c:v",
            "libwebp",
            "-lossless",
            "0",
            "-compression_level",
            "6",
            "-q:v",
            "18",
            "-loop",
            "0",
            "-an",
            lastOutputPath,
          ];

      await execFileAsync("ffmpeg", extremeArgs);
      finalBuffer = await readFile(lastOutputPath);
      usedQuality = 18;
      usedFps = 6;
    }

    return {
      buffer: finalBuffer,
      mimeType: "image/webp",
      width: 512,
      height: 512,
      sizeBytes: finalBuffer.length,
      isAnimated: true,
      qualityUsed: usedQuality,
      fpsUsed: usedFps,
    };
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
