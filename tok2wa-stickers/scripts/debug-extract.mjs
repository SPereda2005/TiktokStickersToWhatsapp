import { chromium } from "playwright";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";

async function main() {
  const targetUrl = process.argv[2];
  if (!targetUrl) {
    console.log("Uso: npm run tiktok:debug -- \"https://www.tiktok.com/@usuario/video/...\"");
    process.exit(1);
  }

  const sessionPath = process.env.TIKTOK_SESSION_PATH || "./data/tiktok-session.json";
  const resolvedSessionPath = path.resolve(sessionPath);
  const hasSession = existsSync(resolvedSessionPath);

  console.log("==================================================");
  console.log("   Tok2WA - Script de Diagnóstico de Extracción   ");
  console.log("==================================================");
  console.log(`URL objetivo: ${targetUrl}`);
  console.log(`Sesión encontrada: ${hasSession ? `SÍ (${resolvedSessionPath})` : "NO"}`);
  console.log(`Modo headless: ${process.env.PLAYWRIGHT_HEADLESS !== "false" ? "Activado (true)" : "Desactivado (false)"}`);

  const browser = await chromium.launch({
    headless: process.env.PLAYWRIGHT_HEADLESS !== "false",
    args: [
      "--disable-blink-features=AutomationControlled",
      "--no-sandbox",
      "--disable-dev-shm-usage",
    ],
  });

  const contextOptions = {
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36",
    locale: "es-CL",
    viewport: { width: 1366, height: 900 },
  };

  if (hasSession) {
    contextOptions.storageState = resolvedSessionPath;
  }

  const context = await browser.newContext(contextOptions);

  await context.addInitScript(() => {
    Object.defineProperty(navigator, "webdriver", { get: () => undefined });
  });

  const page = await context.newPage();

  const networkCommentEvents = [];

  page.on("response", async (response) => {
    const u = response.url();
    if (u.includes("comment")) {
      const status = response.status();
      let commentsCount = 0;
      let sampleKeys = [];
      let hasImageOrSticker = false;
      let stickerFoundInCmtStruct = false;
      let rawLength = 0;

      try {
        const rawText = await response.text();
        rawLength = rawText.length;
        if (rawText.trim().length > 0) {
          const json = JSON.parse(rawText);
          const comments = json.comments || json.data?.comments || [];
          commentsCount = comments.length;
          if (comments.length > 0) {
            const sample = comments[0];
            sampleKeys = Object.keys(sample);
            for (const c of comments) {
              if (c.cmt_sticker_struct || c.image_list || c.sticker || c.sticker_info || c.gif_info) {
                hasImageOrSticker = true;
                if (c.cmt_sticker_struct) stickerFoundInCmtStruct = true;
                break;
              }
            }
          }
        }
      } catch {}

      networkCommentEvents.push({
        url: u.split("?")[0],
        status,
        rawLength,
        commentsCount,
        sampleKeys,
        hasImageOrSticker,
        stickerFoundInCmtStruct,
      });
    }
  });

  console.log("\nNavegando a la URL...");
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 40000 });
  await page.waitForTimeout(3000);

  const title = await page.title();
  const currentUrl = page.url();
  console.log(`Título de página: "${title}"`);
  console.log(`URL tras redirecciones: ${currentUrl}`);

  // Verificar Captcha o Muro
  const wallCheck = await page.evaluate(() => {
    const captchaEl = document.querySelector('[id*="captcha"], iframe[src*="captcha"], [class*="captcha"]');
    const verifyText = document.body.innerText.includes("Verificación") ||
      document.body.innerText.includes("Verification") ||
      document.body.innerText.includes("Inicia sesión en TikTok") ||
      document.body.innerText.includes("Log in to TikTok");
    return { hasCaptcha: !!captchaEl, verifyText };
  });

  console.log(`Muro de verificación / Captcha detectado: ${wallCheck.hasCaptcha || wallCheck.verifyText ? "SÍ" : "NO"}`);

  // Abrir panel si estuviese cerrado
  await page.evaluate(() => {
    const btn = document.querySelector('button[data-e2e="comment-icon"], div[data-e2e="comment-icon"], [data-e2e="browse-comment-icon"]');
    if (btn) btn.click();
  });
  await page.waitForTimeout(1500);

  // Scroll
  console.log("Ejecutando scrolls en el panel de comentarios...");
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => {
      const mainContainer = document.querySelector('div[class*="DivCommentMain"]');
      if (mainContainer && mainContainer.scrollHeight > mainContainer.clientHeight) {
        mainContainer.scrollTop = mainContainer.scrollHeight;
        return;
      }

      const sample = document.querySelector('div[class*="DivCommentItemWrapper"], [data-e2e="comment-level-1"], [class*="CommentItem"], [class*="CommentList"]');
      if (sample) {
        let curr = sample;
        while (curr && curr !== document.body) {
          const style = window.getComputedStyle(curr);
          if ((style.overflowY === "auto" || style.overflowY === "scroll") && curr.scrollHeight > curr.clientHeight) {
            curr.scrollTop = curr.scrollHeight;
            return;
          }
          curr = curr.parentElement;
        }
      }
      window.scrollBy({ top: 800, behavior: "smooth" });
    });
    try {
      await page.mouse.move(1050, 450);
      await page.mouse.wheel(0, 900);
    } catch {}
    await page.waitForTimeout(1500);
  }

  // Inspección del DOM
  const domStats = await page.evaluate(() => {
    const nodes = document.querySelectorAll('div[class*="DivCommentItemWrapper"], [data-e2e="comment-level-1"], [class*="CommentItem"]');
    const nonAvatarImages = [];

    nodes.forEach((n) => {
      const imgs = n.querySelectorAll("img");
      imgs.forEach((img) => {
        const src = img.currentSrc || img.src || "";
        const isExplicitSticker =
          img.className.includes("ImgStickerMedia") ||
          img.alt === "sticker" ||
          img.alt.toLowerCase().includes("sticker");

        const isAvatar =
          img.closest('[data-e2e*="avatar"]') !== null ||
          img.closest('[class*="Avatar"]') !== null ||
          src.includes("avatar") ||
          src.includes("avt-") ||
          src.includes("musically-maliva-obj/default");

        const rect = img.getBoundingClientRect();
        if ((isExplicitSticker || !isAvatar) && (isExplicitSticker || rect.width > 36 || img.naturalWidth > 36)) {
          nonAvatarImages.push({
            src: src.substring(0, 90) + "...",
            isExplicitSticker,
            width: img.naturalWidth || Math.round(rect.width),
            height: img.naturalHeight || Math.round(rect.height),
          });
        }
      });
    });

    return {
      commentNodesCount: nodes.length,
      nonAvatarImages,
    };
  });

  console.log(`\n--- RESULTADOS DEL DOM ---`);
  console.log(`Nodos de comentario encontrados: ${domStats.commentNodesCount}`);
  console.log(`Imágenes no-avatar encontradas en comentarios: ${domStats.nonAvatarImages.length}`);
  if (domStats.nonAvatarImages.length > 0) {
    console.log("Muestra de imágenes detectadas en DOM:", domStats.nonAvatarImages.slice(0, 5));
  }

  console.log(`\n--- PETICIONES DE RED INTERCEPTADAS ---`);
  console.log(`Total peticiones con 'comment': ${networkCommentEvents.length}`);
  networkCommentEvents.forEach((ev, idx) => {
    console.log(`  [${idx + 1}] Status: ${ev.status} | Body bytes: ${ev.rawLength} | Comentarios: ${ev.commentsCount} | cmt_sticker_struct: ${ev.stickerFoundInCmtStruct} | Trae stickers/img: ${ev.hasImageOrSticker} | URL: ${ev.url}`);
    if (ev.sampleKeys.length > 0) {
      console.log(`      Keys del 1er comentario: ${ev.sampleKeys.join(", ")}`);
    }
  });

  // Guardar captura
  const debugDir = path.resolve("./data");
  await mkdir(debugDir, { recursive: true });
  const screenshotPath = path.join(debugDir, "debug-last-extract.png");
  await page.screenshot({ path: screenshotPath });
  console.log(`\n✓ Captura visual guardada en: ${screenshotPath}`);

  await browser.close();
}

main().catch((err) => {
  console.error("Error en debug:", err);
  process.exit(1);
});
