"use client";

import React, { useState, useEffect, useRef } from "react";
import { Images, AlertTriangle, Trash2 } from "lucide-react";
import { StickerItem } from "@/types/sticker";
import { StickerCard } from "./StickerCard";

interface PackGridProps {
  stickers: StickerItem[];
  readyCount: number;
  maxStickers: number;
  minStickersForWastickers: number;
  traySourceId: string | null;
  bgProcessingId: string | null;
  bgRemovalProgress: number;
  onEditSticker: (sticker: StickerItem) => void;
  onRemoveBackground: (stickerId: string) => void;
  onSetAsTrayIcon: (stickerId: string) => void;
  onRemoveSticker: (stickerId: string) => void;
  onClearPack: () => void;
}

export const PackGrid: React.FC<PackGridProps> = ({
  stickers,
  readyCount,
  maxStickers,
  minStickersForWastickers,
  traySourceId,
  bgProcessingId,
  bgRemovalProgress,
  onEditSticker,
  onRemoveBackground,
  onSetAsTrayIcon,
  onRemoveSticker,
  onClearPack,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const clearTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    };
  }, []);

  const handleClearClick = () => {
    if (confirmClear) {
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      setConfirmClear(false);
      onClearPack();
    } else {
      setConfirmClear(true);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => {
        setConfirmClear(false);
      }, 3000);
    }
  };

  if (stickers.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/30 p-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-800/60 text-zinc-500 mb-4">
          <Images className="h-7 w-7" />
        </div>
        <h4 className="text-base font-semibold text-zinc-200">
          Tu pack todavía está vacío
        </h4>
        <p className="mt-1.5 max-w-sm text-xs text-zinc-400">
          Sube imágenes/videos cortos o presiona <kbd className="rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 font-mono text-[11px] text-zinc-300">Ctrl + V</kbd> para pegar capturas de TikTok.
        </p>
      </div>
    );
  }

  const missingForWastickers = Math.max(0, minStickersForWastickers - readyCount);

  return (
    <div className="space-y-4">
      {/* Encabezado superior del grid */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-white">Tu paquete</span>
          <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 font-mono text-xs text-zinc-300">
            {stickers.length} / {maxStickers}
          </span>
        </div>

        <button
          type="button"
          onClick={handleClearClick}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
            confirmClear
              ? "bg-rose-500 text-white font-semibold animate-pulse"
              : "border border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-rose-500/50 hover:bg-rose-500/10 hover:text-rose-400"
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>{confirmClear ? "¿Confirmar vaciado?" : "Vaciar pack"}</span>
        </button>
      </div>

      {/* Aviso de stickers faltantes para móvil si corresponde */}
      {readyCount > 0 && missingForWastickers > 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Te faltan <strong>{missingForWastickers}</strong> sticker(s) más para exportar como <code>.wastickers</code> en móvil (ya puedes descargar en <code>.zip</code> para PC).
          </span>
        </div>
      )}

      {/* Grilla responsiva de stickers */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
        {stickers.map((sticker) => {
          const isTraySource = traySourceId === sticker.id;
          const isRemovingBg = bgProcessingId === sticker.id;

          return (
            <StickerCard
              key={sticker.id}
              sticker={sticker}
              isTrayIconSource={isTraySource}
              isRemovingBg={isRemovingBg}
              bgRemovalProgress={bgRemovalProgress}
              disableBgRemoval={bgProcessingId !== null}
              onEdit={onEditSticker}
              onRemoveBackground={onRemoveBackground}
              onSetAsTrayIcon={onSetAsTrayIcon}
              onRemove={onRemoveSticker}
            />
          );
        })}
      </div>
    </div>
  );
};
