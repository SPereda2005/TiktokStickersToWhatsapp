import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import path from "path";
import readline from "readline";

async function main() {
  const sessionPath = process.env.TIKTOK_SESSION_PATH || "./data/tiktok-session.json";
  const sessionDir = path.dirname(path.resolve(sessionPath));

  await mkdir(sessionDir, { recursive: true });

  console.log("==================================================");
  console.log("   Tok2WA - Guardado de Sesión de TikTok");
  console.log("==================================================");
  console.log("Abriendo navegador Chromium...");

  const browser = await chromium.launch({
    headless: false,
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    locale: "es-CL",
  });

  const page = await context.newPage();

  console.log("Navegando a https://www.tiktok.com/login ...");
  await page.goto("https://www.tiktok.com/login", { waitUntil: "domcontentloaded" });

  console.log("\nINSTRUCCIONES:");
  console.log("1. Inicia sesión en tu cuenta de TikTok en la ventana abierta.");
  console.log("2. Resuelve cualquier captcha o verificación si aparece.");
  console.log("3. Una vez dentro de tu cuenta (viendo tu feed o perfil),");
  console.log("   REGRESA A ESTA TERMINAL Y PRESIONA ENTER PARA GUARDAR LA SESIÓN.\n");

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  await new Promise((resolve) => {
    rl.question("Presiona [ENTER] cuando hayas iniciado sesión exitosamente: ", () => {
      rl.close();
      resolve();
    });
  });

  console.log("\nGuardando estado de sesión y cookies...");
  await context.storageState({ path: sessionPath });
  console.log(`✓ Sesión guardada con éxito en: ${sessionPath}`);
  console.log("Ahora el extractor de comentarios y futuros módulos usarán esta sesión autenticada.");

  await browser.close();
  process.exit(0);
}

main().catch((err) => {
  console.error("Error durante el guardado de sesión:", err);
  process.exit(1);
});
