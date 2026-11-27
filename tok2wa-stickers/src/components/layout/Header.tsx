import React from "react";
import { Sticker, ShieldCheck } from "lucide-react";
import { WHATSAPP_LIMITS } from "@/types/sticker";

interface HeaderProps {
  readyCount?: number;
  maxStickers?: number;
}

export const Header: React.FC<HeaderProps> = ({
  readyCount = 0,
  maxStickers = WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md shadow-emerald-950/50">
            <Sticker className="h-5 w-5 text-zinc-950" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white sm:text-lg">
                Tok2WA Stickers
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20">
                v1.0
              </span>
            </div>
            <p className="text-xs text-zinc-400">TikTok → WhatsApp</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-2.5 py-1 text-xs text-zinc-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>100% local</span>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-1 text-xs">
            <span className="text-zinc-400">Stickers:</span>
            <span className="font-mono font-semibold text-emerald-400">
              {readyCount}
            </span>
            <span className="text-zinc-600">/</span>
            <span className="font-mono text-zinc-400">{maxStickers}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
