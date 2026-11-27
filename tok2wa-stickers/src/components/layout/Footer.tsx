import React from "react";
import { ShieldCheck, Sparkles } from "lucide-react";

export const Footer: React.FC = () => {
  return (
    <footer className="mt-auto w-full border-t border-zinc-800/80 bg-zinc-950/60 py-6 text-center text-xs text-zinc-500">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-center gap-3 px-4 sm:flex-row sm:justify-between">
        <div className="flex items-center gap-1.5 text-zinc-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>
            Procesamiento 100% en tu navegador (tus imágenes no se suben a ningún servidor).
          </span>
        </div>

        <div className="flex items-center gap-1 text-zinc-500">
          <Sparkles className="h-3.5 w-3.5 text-emerald-500/60" />
          <span>
            Estándar WhatsApp: WebP 512×512 px · Máx. 100 KB · Packs de 3 a 30 stickers
          </span>
        </div>
      </div>
    </footer>
  );
};
