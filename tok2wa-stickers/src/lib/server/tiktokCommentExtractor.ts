import { chromium, Browser, BrowserContext } from "playwright";
import { existsSync } from "node:fs";
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import {
  TikTokExtractResponse,
  ExtractedTikTokSticker,
  TikTokExtractDiagnostics,
} from "@/types/sticker";
import { detectIfAnimated } from "./mediaConverter";

import { createHash } from "node:crypto";
import sharp from "sharp";

export interface ExtractCommentsOptions {
  maxScrolls?: number; // default 5, acotado 1..12
  maxStickers?: number; // default 30, acotado 1..40
}

interface CandidateSticker {
  url: string;
  fallbackUrls?: string[];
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

    // Limpieza de parámetros innecesarios si es una URL estándar (/video/... o /photo/...)
    if (parsed.pathname.includes("/video/") || parsed.pathname.includes("/photo/")) {
      const cleanUrl = new URL(`${parsed.origin}${parsed.pathname}`);
      return { valid: true, normalizedUrl: cleanUrl.toString() };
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

/**
 * Ordena URLs alternativas dando máxima prioridad a formatos que los navegadores sí renderizan
 * (.awebp/.webp > .gif > .png > .jpeg/.jpg > .heic/.heif al final).
 */
export function sortPreferredUrls(urls: string[]): string[] {
  const uniqueUrls = Array.from(new Set(urls.filter((u) => typeof u === "string" && u.startsWith("http"))));

  const scoreUrl = (u: string): number => {
    const lower = u.toLowerCase();
    const isHeic =
      lower.includes(".heic") ||
      lower.includes(".heif") ||
      lower.includes("~tplv-") && lower.includes("heic");

    if (isHeic) return 10;
    if (lower.includes(".awebp") || lower.includes(".webp")) return 1;
    if (lower.includes(".gif")) return 2;
    if (lower.includes(".png")) return 3;
    if (lower.includes(".jpeg") || lower.includes(".jpg")) return 4;
    return 5;
  };

  return uniqueUrls.sort((a, b) => scoreUrl(a) - scoreUrl(b));
}

/**
 * Extrae candidatos limpios de un comentario de TikTok sin duplicar variantes del mismo recurso.
 */
function extractCandidatesFromComment(
  comment: Record<string, unknown>,
  commentText: string,
  authorHandle: string
): CandidateSticker[] {
  const results: CandidateSticker[] = [];

  // A) comment.cmt_sticker_struct: UN solo candidato por sticker
  const cmtSticker = (comment.cmt_sticker_struct ||
    comment.sticker ||
    comment.sticker_info) as Record<string, unknown> | undefined;

  if (cmtSticker && typeof cmtSticker === "object") {
    const allUrls: string[] = [];

    const animUrl = cmtSticker.animated_url as Record<string, unknown> | undefined;
    if (animUrl) {
      const highRes = animUrl.high_resolution_url as Record<string, unknown> | undefined;
      const list = (highRes?.url_list || animUrl.url_list) as string[] | undefined;
      if (Array.isArray(list)) allUrls.push(...list);
    }

    const staticUrl = cmtSticker.static_url as Record<string, unknown> | undefined;
    if (staticUrl) {
      const highRes = staticUrl.high_resolution_url as Record<string, unknown> | undefined;
      const list = (highRes?.url_list || staticUrl.url_list) as string[] | undefined;
      if (Array.isArray(list)) allUrls.push(...list);
    }

    const sorted = sortPreferredUrls(allUrls);
    if (sorted.length > 0) {
      results.push({
        url: sorted[0],
        fallbackUrls: sorted.slice(1),
        origin: "comment-api",
        commentText,
        authorHandle,
      });
    }
  }

  // B) comment.image_list: UN solo candidato por cada elemento del arreglo image_list
  if (Array.isArray(comment.image_list)) {
    for (const imgItem of comment.image_list as Record<string, unknown>[]) {
      if (typeof imgItem === "object" && imgItem !== null) {
        const itemUrls: string[] = [];

        // Combinar origin_url, medium_url, crop_url, animated_url y static_url en una sola lista
        const originObj = imgItem.origin_url as Record<string, unknown> | undefined;
        if (Array.isArray(originObj?.url_list)) itemUrls.push(...(originObj.url_list as string[]));

        const mediumObj = imgItem.medium_url as Record<string, unknown> | undefined;
        if (Array.isArray(mediumObj?.url_list)) itemUrls.push(...(mediumObj.url_list as string[]));

        const cropObj = imgItem.crop_url as Record<string, unknown> | undefined;
        if (Array.isArray(cropObj?.url_list)) itemUrls.push(...(cropObj.url_list as string[]));

        const animUrl = imgItem.animated_url as Record<string, unknown> | undefined;
        if (Array.isArray(animUrl?.url_list)) itemUrls.push(...(animUrl.url_list as string[]));

        const staticUrl = imgItem.static_url as Record<string, unknown> | undefined;
        if (Array.isArray(staticUrl?.url_list)) itemUrls.push(...(staticUrl.url_list as string[]));

        if (Array.isArray(imgItem.url_list)) itemUrls.push(...(imgItem.url_list as string[]));

        const sorted = sortPreferredUrls(itemUrls);
        if (sorted.length > 0) {
          results.push({
            url: sorted[0],
            fallbackUrls: sorted.slice(1),
            origin: "comment-api",
            commentText,
            authorHandle,
          });
        }
      }
    }
  }

  // C) Fallback recursivo genérico: ÚNICAMENTE si no se halló nada ni en cmt_sticker_struct ni en image_list
  if (results.length === 0) {
    const rawFound: string[] = [];
    const candidateKeys = [
      "sticker",
      "sticker_info",
      "animate_url",
      "static_url",
      "origin_url",
      "crop_url",
      "url_list",
      "gif_info",
    ];

    const findRecursive = (obj: unknown): void => {
      if (!obj || typeof obj !== "object") return;
      for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        const lowerKey = key.toLowerCase();
        if (
          lowerKey.includes("avatar") ||
          lowerKey === "user" ||
          lowerKey === "author" ||
          lowerKey === "user_info"
        ) {
          continue;
        }

        if (candidateKeys.some((ck) => lowerKey.includes(ck))) {
          if (typeof value === "string" && value.startsWith("http")) {
            rawFound.push(value);
          } else if (Array.isArray(value)) {
            for (const item of value) {
              if (typeof item === "string" && item.startsWith("http")) {
                rawFound.push(item);
              } else if (typeof item === "object" && item !== null) {
                findRecursive(item);
              }
            }
          } else if (typeof value === "object" && value !== null) {
            findRecursive(value);
          }
        } else if (typeof value === "object" && value !== null) {
          findRecursive(value);
        }
      }
    };

    findRecursive(comment);
    const sorted = sortPreferredUrls(rawFound);
    if (sorted.length > 0) {
      results.push({
        url: sorted[0],
        fallbackUrls: sorted.slice(1),
        origin: "comment-api",
        commentText,
        authorHandle,
      });
    }
  }

  return results;
}

interface PassResult {
  candidatesMap: Map<string, CandidateSticker>;
  commentsScanned: number;
  placeholderStickersDetected: number;
  emptyCommentApiResponses: number;
  captchaOrLoginWallDetected: boolean;
  warnings: string[];
  context: BrowserContext;
  browser: Browser;
}

async function runExtractionPass(
  targetUrl: string,
  options: ExtractCommentsOptions,
  headed: boolean,
  resolvedSessionPath: string,
  hasSessionFile: boolean
): Promise<PassResult> {
  const maxScrolls = Math.max(1, Math.min(12, options.maxScrolls ?? 5));
  const candidatesMap = new Map<string, CandidateSticker>();
  const warnings: string[] = [];

  let commentsScanned = 0;
  let placeholderStickersDetected = 0;
  let emptyCommentApiResponses = 0;
  let captchaOrLoginWallDetected = false;

  const browser = await chromium.launch({
    headless: !headed,
    args: [
      "--disable-blink-features=AutomationControlled",
      "--no-sandbox",
      "--disable-dev-shm-usage",
    ],
  });

  const contextOptions: Parameters<Browser["newContext"]>[0] = {
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36",
    locale: "es-CL",
    viewport: { width: 1366, height: 900 },
  };

  if (hasSessionFile) {
    contextOptions.storageState = resolvedSessionPath;
  }

  const context: BrowserContext = await browser.newContext(contextOptions);

  await context.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
  });

  const page = await context.newPage();

  // Intercepción de /api/comment/list
  page.on("response", async (response) => {
    const respUrl = response.url();
    if (respUrl.includes("/api/comment/list")) {
      try {
        const rawText = await response.text();
        if (!rawText || rawText.trim().length === 0) {
          emptyCommentApiResponses++;
          return;
        }

        const json = JSON.parse(rawText) as Record<string, unknown>;
        const dataObj = json.data as Record<string, unknown> | undefined;
        const commentsList: Record<string, unknown>[] =
          (json.comments as Record<string, unknown>[]) ||
          (dataObj?.comments as Record<string, unknown>[]) ||
          [];

        commentsScanned += commentsList.length;

        for (const comment of commentsList) {
          const commentText = String(comment.text || "");
          const isPlaceholderSticker =
            commentText.includes("[Sticker]") || commentText.includes("[sticker]");

          const authorInfo = (comment.user || {}) as Record<string, unknown>;
          const authorHandle = String(
            authorInfo.unique_id || authorInfo.nickname || ""
          );

          const candidates = extractCandidatesFromComment(comment, commentText, authorHandle);

          if (candidates.length > 0) {
            for (const cand of candidates) {
              const key = normalizeUrlKey(cand.url);
              if (!candidatesMap.has(key)) {
                candidatesMap.set(key, cand);
              }
            }
          } else if (isPlaceholderSticker) {
            placeholderStickersDetected += 1;
          }
        }
      } catch {
        // En caso de parse error
      }
    }
  });

  // Navegación
  await page.goto(targetUrl, {
    waitUntil: "domcontentloaded",
    timeout: 35000,
  });

  // 1. Espera inicial de hasta 4500ms por respuesta de API o botón visible de comentarios
  try {
    await Promise.race([
      page.waitForResponse(
        (resp) =>
          resp.url().includes("/api/comment/list") &&
          resp.status() === 200 &&
          commentsScanned > 0,
        { timeout: 4500 }
      ),
      page.waitForSelector(
        'button:has([data-e2e="comment-icon"]), [data-e2e="comment-icon"], button:has([data-e2e="browse-comment-icon"]), [data-e2e="browse-comment-icon"], button[aria-label*="comentario" i], button[aria-label*="comment" i]',
        { timeout: 4500 }
      ),
    ]);
  } catch {
    // Continuar si agotó la espera inicial
  }

  // 2. Apertura forzosa y multi-selector del panel de comentarios
  // Solo se asume abierto si commentsScanned > 0 o si existen nodos visibles en DOM
  const checkCommentsOpen = async (): Promise<boolean> => {
    if (commentsScanned > 0) return true;
    return await page.evaluate(() => {
      const items = document.querySelectorAll('div[class*="DivCommentItemWrapper"]');
      for (let i = 0; i < items.length; i++) {
        const el = items[i] as HTMLElement;
        if (el.offsetHeight > 0) return true;
      }
      return false;
    });
  };

  let isOpen = await checkCommentsOpen();

  if (!isOpen) {
    const candidateSelectors = [
      'button:has([data-e2e="comment-icon"])',
      '[data-e2e="comment-icon"]',
      'button:has([data-e2e="browse-comment-icon"])',
      '[data-e2e="browse-comment-icon"]',
      'button[aria-label*="comentario" i]',
      'button[aria-label*="comment" i]',
      '[role="tab"]:has-text("Comentarios")',
      '[role="tab"]:has-text("Comments")',
    ];

    const clickCommentControl = async (): Promise<boolean> => {
      for (const sel of candidateSelectors) {
        try {
          const loc = page.locator(sel).first();
          if ((await loc.count()) > 0) {
            await loc.waitFor({ state: "visible", timeout: 1500 });
            try {
              await loc.click({ timeout: 5000 });
              return true;
            } catch {
              try {
                await loc.click({ force: true, timeout: 2000 });
                return true;
              } catch {
                await page.evaluate((selector) => {
                  const el = document.querySelector(selector) as HTMLElement | null;
                  if (el) {
                    const btn = el.closest("button") || el;
                    btn.click();
                  }
                }, sel);
                return true;
              }
            }
          }
        } catch {
          // Probar siguiente selector
        }
      }
      return false;
    };

    // Primer intento de clic
    await clickCommentControl();

    // Esperar hasta 10000ms a que lleguen comentarios en API o en DOM
    const waitForComments = async (timeoutMs: number): Promise<boolean> => {
      const start = Date.now();
      while (Date.now() - start < timeoutMs) {
        if (await checkCommentsOpen()) return true;
        await page.waitForTimeout(250);
      }
      return false;
    };

    let opened = await waitForComments(5000);

    // Si tras 5 segundos no abrió, reintentar segundo clic
    if (!opened) {
      await clickCommentControl();
      opened = await waitForComments(5000);
    }
  }

  await page.waitForTimeout(1000);

  // Verificación de Captcha / Login Wall
  const hasCaptcha = await page.evaluate(() => {
    const captchaEl = document.querySelector(
      '[id*="captcha"], iframe[src*="captcha"], [class*="captcha"]'
    );
    const verifyText =
      document.body.innerText.includes("Verificación") ||
      document.body.innerText.includes("Verification") ||
      document.body.innerText.includes("Inicia sesión en TikTok") ||
      document.body.innerText.includes("Log in to TikTok");
    return !!captchaEl || verifyText;
  });

  if (hasCaptcha) {
    captchaOrLoginWallDetected = true;
    warnings.push(
      "Se detectó un muro de verificación o inicio de sesión en TikTok. Si faltan stickers, inicia sesión en la terminal ejecutando: npm run tiktok:login"
    );
  }

  // Screenshot de debug si está configurado
  if (process.env.TIKTOK_DEBUG_SCREENSHOT === "true") {
    try {
      const debugDir = path.join(process.cwd(), "data");
      await mkdir(debugDir, { recursive: true });
      await page.screenshot({ path: path.join(debugDir, "debug-last-extract.png") });
    } catch {}
  }

  // 3. Scroll real y verificado sobre la columna de comentarios (paginación > 18 comentarios)
  let consecutiveStagnantScrolls = 0;

  for (let scroll = 0; scroll < maxScrolls; scroll++) {
    const prevScanned = commentsScanned;
    const prevDomCount = await page.evaluate(() => {
      return document.querySelectorAll('div[class*="DivCommentItemWrapper"]').length;
    });

    // Encontrar último elemento y realizar scroll en DivCommentMain
    await page.evaluate(() => {
      const mainContainer = document.querySelector('div[class*="DivCommentMain"]') as HTMLElement | null;
      if (mainContainer) {
        mainContainer.scrollTop = mainContainer.scrollHeight;
      }

      const commentItems = document.querySelectorAll('div[class*="DivCommentItemWrapper"]');
      const lastItem = commentItems.length > 0 ? (commentItems[commentItems.length - 1] as HTMLElement) : null;
      if (lastItem) {
        lastItem.scrollIntoView({ behavior: "instant", block: "end" });
      }

      if (!mainContainer && document.scrollingElement) {
        document.scrollingElement.scrollTop = document.scrollingElement.scrollHeight;
      }
    });

    // Posicionar mouse sobre el panel de comentarios y disparar rueda
    try {
      await page.mouse.move(1050, 450);
      for (let w = 0; w < 3; w++) {
        await page.mouse.wheel(0, 800);
        await page.waitForTimeout(150);
      }
    } catch {}

    // Polling activo de hasta 3000ms esperando nuevos comentarios
    const pollStart = Date.now();
    let hasNewComments = false;
    while (Date.now() - pollStart < 3000) {
      const currentDomCount = await page.evaluate(() => {
        return document.querySelectorAll('div[class*="DivCommentItemWrapper"]').length;
      });

      if (commentsScanned > prevScanned || currentDomCount > prevDomCount) {
        hasNewComments = true;
        break;
      }
      await page.waitForTimeout(200);
    }

    if (!hasNewComments) {
      consecutiveStagnantScrolls++;
      if (consecutiveStagnantScrolls >= 2) {
        break;
      }
    } else {
      consecutiveStagnantScrolls = 0;
    }
  }

  // Inspección del DOM en comentarios
  const domInspection = await page.evaluate(() => {
    const commentNodes = document.querySelectorAll(
      'div[class*="DivCommentItemWrapper"], [data-e2e*="comment-level-1"], [class*="CommentItemContainer"], [class*="DivCommentContentContainer"]'
    );

    const domCommentsCount = commentNodes.length;
    const imagesFound: {
      url: string;
      width: number;
      height: number;
      commentText?: string;
      authorHandle?: string;
    }[] = [];

    commentNodes.forEach((node) => {
      // Extraer autor de enlace de perfil (@username) o de título
      const authorLink = node.querySelector('a[href^="/@"]') as HTMLAnchorElement | null;
      let authorHandle = "";
      if (authorLink) {
        const href = authorLink.getAttribute("href") || "";
        authorHandle = href.replace(/^\/@/, "").split("?")[0].trim();
      }
      if (!authorHandle) {
        const authorEl = node.querySelector(
          '[data-e2e="comment-username"], [class*="AuthorTitle"], [class*="user-name"]'
        );
        authorHandle = authorEl
          ? (authorEl as HTMLElement).innerText.replace(/^@/, "").trim()
          : "";
      }

      // Extraer texto del comentario
      const textEl = node.querySelector(
        '[data-e2e="comment-level-1-text"], [class*="PCommentText"], [class*="text"]'
      );
      let commentText = textEl ? (textEl as HTMLElement).innerText.trim() : "";
      if (!commentText) {
        const allLines = (node as HTMLElement).innerText.split("\n").map(l => l.trim()).filter(Boolean);
        // Excluir líneas comunes de UI como 'Responder', 'Hace X d', conteos numéricos
        const filteredLines = allLines.filter(l => 
          l !== "Responder" && 
          l !== "Reply" && 
          !/^\d+$/.test(l) && 
          !l.startsWith("Hace ") && 
          l !== authorHandle
        );
        commentText = filteredLines[0] || "";
      }

      const imgs = node.querySelectorAll("img");
      imgs.forEach((img) => {
        const src = img.currentSrc || img.src || "";
        if (!src || !src.startsWith("http")) return;

        const isExplicitSticker =
          img.className.includes("ImgStickerMedia") ||
          img.alt === "sticker" ||
          img.alt.toLowerCase().includes("sticker");

        const isExplicitPhoto =
          img.alt === "Foto" ||
          img.alt === "Photo" ||
          src.includes("comment-sign");

        const isAvatar =
          img.closest('[data-e2e*="avatar"]') !== null ||
          img.closest('[class*="Avatar"]') !== null ||
          img.closest('[class*="avatar"]') !== null ||
          img.className.includes("Avatar") ||
          img.className.includes("avatar") ||
          (img.alt && img.alt.toLowerCase().includes("avatar")) ||
          src.includes("avatar") ||
          src.includes("avt-") ||
          src.includes("musically-maliva-obj/default");

        const isSvgOrData =
          src.startsWith("data:image/svg") || src.includes(".svg");

        const rect = img.getBoundingClientRect();
        const isTooSmall =
          !isExplicitSticker &&
          !isExplicitPhoto &&
          ((img.naturalWidth > 0 && img.naturalWidth < 44) ||
            (img.naturalHeight > 0 && img.naturalHeight < 44) ||
            (rect.width > 0 && rect.width < 44) ||
            (rect.height > 0 && rect.height < 44));

        const parentLink = img.closest("a");
        const isProfileLink = parentLink && parentLink.getAttribute("href")?.startsWith("/@");
        const style = window.getComputedStyle(img);
        const isCircular = style.borderRadius === "50%" || style.borderRadius === "9999px";

        if (isAvatar || isSvgOrData || isTooSmall || (isProfileLink && isCircular)) {
          return;
        }

        imagesFound.push({
          url: src,
          width: img.naturalWidth || Math.round(rect.width),
          height: img.naturalHeight || Math.round(rect.height),
          commentText,
          authorHandle,
        });
      });
    });

    return {
      domCommentsCount,
      imagesFound,
    };
  });

  if (commentsScanned === 0 && domInspection.domCommentsCount > 0) {
    commentsScanned = domInspection.domCommentsCount;
  }

  for (const dImg of domInspection.imagesFound) {
    const key = normalizeUrlKey(dImg.url);
    if (!candidatesMap.has(key)) {
      candidatesMap.set(key, {
        url: dImg.url,
        origin: "comment-dom",
        width: dImg.width,
        height: dImg.height,
        commentText: dImg.commentText,
        authorHandle: dImg.authorHandle,
      });
    }
  }

  return {
    candidatesMap,
    commentsScanned,
    placeholderStickersDetected,
    emptyCommentApiResponses,
    captchaOrLoginWallDetected,
    warnings,
    context,
    browser,
  };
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
  const maxStickers = Math.max(1, Math.min(40, options?.maxStickers ?? 30));

  const diagnostics: TikTokExtractDiagnostics = {
    commentsScanned: 0,
    placeholderStickersDetected: 0,
    usedSavedSession: false,
    captchaOrLoginWallDetected: false,
    warnings: [],
  };

  const sessionPath =
    process.env.TIKTOK_SESSION_PATH || path.join(process.cwd(), "data", "tiktok-session.json");
  const resolvedSessionPath = path.isAbsolute(sessionPath)
    ? sessionPath
    : path.join(/*turbopackIgnore: true*/ process.cwd(), sessionPath);
  const hasSessionFile = existsSync(resolvedSessionPath);
  diagnostics.usedSavedSession = hasSessionFile;

  let activeBrowser: Browser | null = null;

  try {
    const headlessEnv = (process.env.PLAYWRIGHT_HEADLESS || "auto").trim().toLowerCase();
    const forceHeaded = headlessEnv === "false";
    const forceHeadless = headlessEnv === "true";

    let firstPassHeaded = forceHeaded;
    let passResult = await runExtractionPass(
      effectiveUrl,
      options ?? {},
      firstPassHeaded,
      resolvedSessionPath,
      hasSessionFile
    );
    activeBrowser = passResult.browser;

    const shouldFallbackToHeaded =
      !firstPassHeaded &&
      !forceHeadless &&
      (passResult.emptyCommentApiResponses > 0 ||
        (passResult.commentsScanned === 0 && passResult.candidatesMap.size === 0));

    if (shouldFallbackToHeaded) {
      await activeBrowser.close().catch(() => {});
      activeBrowser = null;

      diagnostics.warnings.push(
        "TikTok devolvió respuesta vacía en modo headless (anti-bot). Activando modo ventana de respaldo..."
      );

      passResult = await runExtractionPass(
        effectiveUrl,
        options ?? {},
        true,
        resolvedSessionPath,
        hasSessionFile
      );
      activeBrowser = passResult.browser;
    }

    diagnostics.commentsScanned = passResult.commentsScanned;
    diagnostics.placeholderStickersDetected = passResult.placeholderStickersDetected;
    diagnostics.captchaOrLoginWallDetected = passResult.captchaOrLoginWallDetected;
    diagnostics.warnings.push(...passResult.warnings);

    if (diagnostics.commentsScanned === 0 && !diagnostics.captchaOrLoginWallDetected) {
      diagnostics.warnings.push(
        "TikTok no cargó el listado de comentarios. Ejecuta 'npm run tiktok:debug <URL>' o verifica que el video no tenga los comentarios desactivados."
      );
    }

    const candidateList = Array.from(passResult.candidatesMap.values()).slice(0, maxStickers);
    const extractedStickers: ExtractedTikTokSticker[] = [];
    const seenHashes = new Set<string>();
    let downloadErrorsCount = 0;

    for (let i = 0; i < candidateList.length; i++) {
      const cand = candidateList[i];
      const urlsToTry = [cand.url, ...(cand.fallbackUrls || [])];

      let downloadedBuffer: Buffer | null = null;
      let effectiveContentType = "image/webp";
      let effectiveSourceUrl = cand.url;

      for (const tryUrl of urlsToTry) {
        try {
          const res = await passResult.context.request.get(tryUrl, {
            headers: {
              Referer: "https://www.tiktok.com/",
              "User-Agent":
                "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36",
            },
            timeout: 15000,
          });

          if (!res.ok()) continue;

          let cType = res.headers()["content-type"] || "image/webp";
          const buf = await res.body();

          if (buf.length > 15 * 1024 * 1024) continue;

          // Si devuelve HEIC/HEIF y hay más URLs disponibles en fallbackUrls, intentar la siguiente
          const isHeic = cType.includes("heic") || cType.includes("heif");
          if (isHeic) {
            // Comprobar si hay una URL no HEIC pendiente en urlsToTry
            const hasNonHeicLater = urlsToTry
              .slice(urlsToTry.indexOf(tryUrl) + 1)
              .some((u) => !u.toLowerCase().includes("heic"));

            if (hasNonHeicLater) {
              continue;
            }

            // Si es la última o única disponible, intentar convertir a WebP con Sharp
            try {
              const convertedBuf = await sharp(buf).webp({ quality: 88 }).toBuffer();
              downloadedBuffer = convertedBuf;
              effectiveContentType = "image/webp";
              effectiveSourceUrl = tryUrl;
              break;
            } catch {
              // Si sharp no puede decodificar este HEIC, omitir este candidato sin enviar formato roto
              continue;
            }
          }

          downloadedBuffer = buf;
          effectiveContentType = cType;
          effectiveSourceUrl = tryUrl;
          break;
        } catch {
          // Intentar siguiente URL alternativa
        }
      }

      if (!downloadedBuffer) {
        downloadErrorsCount++;
        if (downloadErrorsCount <= 3) {
          diagnostics.warnings.push(`Fallo al descargar o decodificar asset: ${cand.url.substring(0, 80)}...`);
        }
        continue;
      }

      // Deduplicación por hash SHA-256
      const hash = createHash("sha256").update(downloadedBuffer).digest("hex");
      if (seenHashes.has(hash)) {
        continue;
      }
      seenHashes.add(hash);

      const isAnimated = await detectIfAnimated(downloadedBuffer, effectiveContentType);
      const previewDataUrl = `data:${effectiveContentType};base64,${downloadedBuffer.toString("base64")}`;

      extractedStickers.push({
        id: `ttk_stk_${Date.now()}_${i + 1}`,
        sourceUrl: effectiveSourceUrl,
        previewDataUrl,
        mimeType: effectiveContentType,
        isAnimated,
        width: cand.width,
        height: cand.height,
        authorHandle: cand.authorHandle,
        commentText: cand.commentText,
        origin: cand.origin,
      });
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
    if (activeBrowser) {
      await activeBrowser.close().catch(() => {});
    }
  }
}
