import { chromium, Browser, BrowserContext } from "playwright";
import { existsSync } from "node:fs";
import path from "node:path";
import {
  TikTokExtractResponse,
  ExtractedTikTokSticker,
  TikTokExtractDiagnostics,
} from "@/types/sticker";
import { detectIfAnimated } from "./mediaConverter";

export interface ExtractCommentsOptions {
  maxScrolls?: number; // default 5, acotado 1..12
  maxStickers?: number; // default 30, acotado 1..40
}

interface CandidateSticker {
  url: string;
  origin: "comment-api" | "comment-dom" | "network-media";
  commentText?: string;
  authorHandle?: string;
  width?: number;
  height?: number;
}

export function validateTikTokVideoUrl(rawUrl: string): {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
} {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "Protocolo no válido. Debe ser http o https." };
    }

    const validHosts = [
      "tiktok.com",
      "www.tiktok.com",
      "m.tiktok.com",
      "vm.tiktok.com",
      "vt.tiktok.com",
    ];

    const host = parsed.hostname.toLowerCase();
    const isDomainValid = validHosts.some(
      (valid) => host === valid || host.endsWith("." + valid)
    );

    if (!isDomainValid) {
      return {
        valid: false,
        error: "URL no permitida. Solo se aceptan dominios oficiales de TikTok.",
      };
    }

    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: "La URL proporcionada no tiene un formato válido." };
  }
}

function normalizeUrlKey(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    return `${u.origin}${u.pathname}`;
  } catch {
    return rawUrl.split("?")[0];
  }
}

function findStickerUrlsInObject(obj: unknown, found: string[] = []): string[] {
  if (!obj || typeof obj !== "object") return found;

  const candidateKeys = [
    "sticker",
    "sticker_info",
    "image_list",
    "animate_url",
    "static_url",
    "origin_url",
    "crop_url",
    "url_list",
  ];

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    // Excluir avatars
    if (key.toLowerCase().includes("avatar")) continue;

    if (candidateKeys.includes(key.toLowerCase()) || key.toLowerCase().includes("sticker")) {
      if (typeof value === "string" && value.startsWith("http")) {
        found.push(value);
      } else if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === "string" && item.startsWith("http")) {
            found.push(item);
          } else if (typeof item === "object" && item !== null) {
            findStickerUrlsInObject(item, found);
          }
        }
      } else if (typeof value === "object" && value !== null) {
        findStickerUrlsInObject(value, found);
      }
    } else if (typeof value === "object" && value !== null) {
      findStickerUrlsInObject(value, found);
    }
  }

  return found;
}

export async function extractStickersFromTikTokComments(
  videoUrl: string,
  options?: ExtractCommentsOptions
): Promise<TikTokExtractResponse> {
  const validation = validateTikTokVideoUrl(videoUrl);
  if (!validation.valid || !validation.normalizedUrl) {
    return {
      ok: false,
      videoUrl,
      stickers: [],
      diagnostics: {
        commentsScanned: 0,
        placeholderStickersDetected: 0,
        usedSavedSession: false,
        captchaOrLoginWallDetected: false,
        warnings: [validation.error || "URL de TikTok no válida."],
      },
      error: validation.error || "URL de TikTok no válida.",
    };
  }

  const effectiveUrl = validation.normalizedUrl;
  const maxScrolls = Math.max(1, Math.min(12, options?.maxScrolls ?? 5));
  const maxStickers = Math.max(1, Math.min(40, options?.maxStickers ?? 30));

  const diagnostics: TikTokExtractDiagnostics = {
    commentsScanned: 0,
    placeholderStickersDetected: 0,
    usedSavedSession: false,
    captchaOrLoginWallDetected: false,
    warnings: [],
  };

  const candidatesMap = new Map<string, CandidateSticker>();

  const sessionPath =
    process.env.TIKTOK_SESSION_PATH || path.join(process.cwd(), "data", "tiktok-session.json");
  const resolvedSessionPath = path.isAbsolute(sessionPath)
    ? sessionPath
    : path.join(/*turbopackIgnore: true*/ process.cwd(), sessionPath);
  const hasSessionFile = existsSync(resolvedSessionPath);

  let browser: Browser | null = null;

  try {
    const headless = process.env.PLAYWRIGHT_HEADLESS !== "false";

    browser = await chromium.launch({
      headless,
    });

    const contextOptions: Parameters<Browser["newContext"]>[0] = {
      userAgent:
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36",
      locale: "es-CL",
      viewport: { width: 1366, height: 900 },
    };

    if (hasSessionFile) {
      contextOptions.storageState = resolvedSessionPath;
      diagnostics.usedSavedSession = true;
    }

    const context: BrowserContext = await browser.newContext(contextOptions);
    const page = await context.newPage();

    // Listener para capturar JSON de las APIs de comentarios
    page.on("response", async (response) => {
      const respUrl = response.url();
      if (
        respUrl.includes("/api/comment/list") ||
        respUrl.includes("/api/comment/list/reply")
      ) {
        try {
          const json = await response.json();
          const commentsList: Record<string, unknown>[] =
            (json.comments as Record<string, unknown>[]) ||
            (json.data?.comments as Record<string, unknown>[]) ||
            [];

          diagnostics.commentsScanned += commentsList.length;

          for (const comment of commentsList) {
            const commentText = String(comment.text || "");
            const isPlaceholderSticker =
              commentText.includes("[Sticker]") || commentText.includes("[sticker]");

            const authorInfo = (comment.user || {}) as Record<string, unknown>;
            const authorHandle = String(
              authorInfo.unique_id || authorInfo.nickname || ""
            );

            const urls = findStickerUrlsInObject(comment);

            if (urls.length > 0) {
              for (const u of urls) {
                const key = normalizeUrlKey(u);
                if (!candidatesMap.has(key)) {
                  candidatesMap.set(key, {
                    url: u,
                    origin: "comment-api",
                    commentText,
                    authorHandle,
                  });
                }
              }
            } else if (isPlaceholderSticker) {
              diagnostics.placeholderStickersDetected += 1;
            }
          }
        } catch {
          // Si no es JSON legible o falló el parse, ignorar silenciosamente
        }
      }
    });

    // Navegar al video
    await page.goto(effectiveUrl, {
      waitUntil: "domcontentloaded",
      timeout: 35000,
    });

    await page.waitForTimeout(2500);

    // Detección de captcha o login wall
    const hasCaptcha = await page.evaluate(() => {
      const captchaEl = document.querySelector(
        '[id*="captcha"], iframe[src*="captcha"], [class*="captcha"]'
      );
      const verifyText = document.body.innerText.includes("Verificación") ||
        document.body.innerText.includes("Verification") ||
        document.body.innerText.includes("Inicia sesión en TikTok") ||
        document.body.innerText.includes("Log in to TikTok");
      return !!captchaEl || verifyText;
    });

    if (hasCaptcha) {
      diagnostics.captchaOrLoginWallDetected = true;
      diagnostics.warnings.push(
        "Se detectó un muro de verificación o inicio de sesión en TikTok. Si faltan stickers, inicia sesión en la terminal ejecutando: npm run tiktok:login"
      );
    }

    // Scroll para cargar comentarios
    for (let scroll = 0; scroll < maxScrolls; scroll++) {
      await page.evaluate(() => {
        window.scrollBy({ top: 750, behavior: "smooth" });
        // También intentar hacer scroll en posibles contenedores dedicados de comentarios
        const commentPanels = document.querySelectorAll(
          '[class*="CommentList"], [class*="comment-list"], [data-e2e="comment-list"]'
        );
        commentPanels.forEach((panel) => {
          panel.scrollTop += 750;
        });
      });

      await page.waitForTimeout(1400);
    }

    // Inspeccionar DOM real para capturar imágenes renderizadas en comentarios
    const domImages = await page.evaluate(() => {
      const results: { url: string; width: number; height: number }[] = [];
      const commentNodes = document.querySelectorAll(
        '[data-e2e*="comment"], [class*="CommentItem"], [class*="comment-item"], [class*="CommentContent"]'
      );

      commentNodes.forEach((node) => {
        const imgs = node.querySelectorAll("img");
        imgs.forEach((img) => {
          // Filtro anti-avatares y anti-iconos
          const isAvatar =
            img.closest('[data-e2e*="avatar"]') !== null ||
            img.closest('[class*="avatar"]') !== null ||
            (img.alt && img.alt.toLowerCase().includes("avatar")) ||
            img.src.includes("avatar") ||
            img.src.includes("musically-maliva-obj/default");

          const isSvgOrData =
            img.src.startsWith("data:image/svg") || img.src.includes(".svg");

          const isTooSmall =
            (img.naturalWidth > 0 && img.naturalWidth < 36) ||
            (img.naturalHeight > 0 && img.naturalHeight < 36);

          if (!isAvatar && !isSvgOrData && !isTooSmall && img.src.startsWith("http")) {
            results.push({
              url: img.currentSrc || img.src,
              width: img.naturalWidth,
              height: img.naturalHeight,
            });
          }
        });
      });

      return results;
    });

    for (const dImg of domImages) {
      const key = normalizeUrlKey(dImg.url);
      if (!candidatesMap.has(key)) {
        candidatesMap.set(key, {
          url: dImg.url,
          origin: "comment-dom",
          width: dImg.width,
          height: dImg.height,
        });
      }
    }

    // Descarga autenticada y armado de resultados
    const candidateList = Array.from(candidatesMap.values()).slice(0, maxStickers);
    const extractedStickers: ExtractedTikTokSticker[] = [];

    for (let i = 0; i < candidateList.length; i++) {
      const cand = candidateList[i];
      try {
        const res = await context.request.get(cand.url, {
          headers: {
            Referer: "https://www.tiktok.com/",
            "User-Agent":
              "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36",
          },
          timeout: 15000,
        });

        if (!res.ok()) continue;

        const contentType = res.headers()["content-type"] || "image/webp";
        const buffer = await res.body();

        // Máximo 15 MB por asset
        if (buffer.length > 15 * 1024 * 1024) continue;

        const isAnimated = await detectIfAnimated(buffer, contentType);
        const previewDataUrl = `data:${contentType};base64,${buffer.toString("base64")}`;

        extractedStickers.push({
          id: `ttk_stk_${Date.now()}_${i + 1}`,
          sourceUrl: cand.url,
          previewDataUrl,
          mimeType: contentType,
          isAnimated,
          width: cand.width,
          height: cand.height,
          authorHandle: cand.authorHandle,
          commentText: cand.commentText,
          origin: cand.origin,
        });
      } catch {
        // Ignorar si un recurso individual del CDN falló
      }
    }

    if (
      diagnostics.placeholderStickersDetected > 0 &&
      extractedStickers.length === 0
    ) {
      diagnostics.warnings.push(
        `Se detectaron ${diagnostics.placeholderStickersDetected} comentarios con [Sticker], pero TikTok no expuso la URL del asset multimedia en la vista web anónima. Prueba iniciar sesión con 'npm run tiktok:login'.`
      );
    }

    return {
      ok: true,
      videoUrl: effectiveUrl,
      stickers: extractedStickers,
      diagnostics,
    };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Error desconocido durante la extracción de comentarios de TikTok.";

    diagnostics.warnings.push(errorMsg);

    return {
      ok: false,
      videoUrl: effectiveUrl,
      stickers: [],
      diagnostics,
      error: errorMsg,
    };
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
