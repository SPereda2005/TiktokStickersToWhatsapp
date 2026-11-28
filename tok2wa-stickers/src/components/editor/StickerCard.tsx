"use client";

import React from "react";
import {
  Loader2,
  AlertCircle,
  Star,
  Trash2,
  Wand2,
  SlidersHorizontal,
  Download,
  Sparkles,
  Film,
} from "lucide-react";
import { StickerItem } from "@/types/sticker";
import { formatBytes, isWithinWhatsAppLimit, sanitizeFileName } from "@/lib/utils/fileValidation";
import { downloadBlob } from "@/lib/utils/downloadFile";

interface StickerCardProps {
  sticker: StickerItem;
  isTrayIconSource?: boolean;
  isRemovingBg?: boolean;
  bgRemovalProgress?: number;
  disableBgRemoval?: boolean;
  onEdit: (sticker: StickerItem) => void;
  onRemoveBackground: (stickerId: string) => void;
  onSetAsTrayIcon: (stickerId: string) => void;
  onRemove: (stickerId: string) => void;
}

export const StickerCard: React.FC<StickerCardProps> = ({
  sticker,
  isTrayIconSource = false,
  isRemovingBg = false,
  bgRemovalProgress = 0,
  disableBgRemoval = false,
  onEdit,
  onRemoveBackground,
  onSetAsTrayIcon,
  onRemove,
}) => {
  const isReady = sticker.status === "ready";
  const isProcessing = sticker.status === "processing" || isRemovingBg;
  const isError = sticker.status === "error";
  const withinLimit = isWithinWhatsAppLimit(sticker.sizeBytes, sticker.isAnimated);

  const handleDownloadSingle = () => {
    if (!sticker.processedBlob) return;
    const baseName = sticker.originalName.replace(/\.[^/.]+$/, "");
    const safeName = sanitizeFileName(baseName, "sticker");
    downloadBlob(sticker.processedBlob, `${safeName}.webp`);
  };

  return (
    <div className="group relative flex flex-col rounded-xl border border-zinc-800 bg-zinc-900/70 overflow-hidden transition-all duration-200 hover:border-zinc-700 hover:shadow-lg hover:shadow-black/40">
      {/* Área de vista previa cuadrada con fondo checkerboard */}
      <div
        className="relative aspect-square w-full overflow-hidden bg-zinc-950 flex items-center justify-center select-none"
        style={{
          backgroundImage: `
            linear-gradient(45deg, #18181b 25%, transparent 25%),
            linear-gradient(-45deg, #18181b 25%, transparent 25%),
            linear-gradient(45deg, transparent 75%, #18181b 75%),
            linear-gradient(-45deg, transparent 75%, #18181b 75%)
          `,
          backgroundSize: "16px 16px",
          backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px",
        }}
      >
        <img
          src={sticker.processedUrl ?? sticker.originalUrl}
          alt={sticker.originalName}
          className="h-full w-full object-contain p-2 select-none pointer-events-none"
          loading="lazy"
        />

        {/* Badges superiores izquierdos */}
        <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
          {sticker.isAnimated && (
            <span className="flex items-center gap-1 rounded-md bg-purple-500/90 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur">
              <Film className="h-3 w-3" />
              <span>Animado</span>
            </span>
          )}
          {isTrayIconSource && (
            <span className="flex items-center gap-1 rounded-md bg-amber-500/90 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950 shadow-sm backdrop-blur">
              <Star className="h-3 w-3 fill-current" />
              <span>Portada</span>
            </span>
          )}
          {sticker.backgroundRemoved && (
            <span className="flex items-center gap-1 rounded-md bg-emerald-500/90 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950 shadow-sm backdrop-blur">
              <Sparkles className="h-3 w-3" />
              <span>Sin fondo</span>
            </span>
          )}
        </div>

        {/* Botón superior derecho: Eliminar */}
        <button
          type="button"
          aria-label="Eliminar sticker"
          title="Eliminar sticker"
          onClick={() => onRemove(sticker.id)}
          className="absolute top-2 right-2 z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-950/70 text-zinc-400 opacity-80 backdrop-blur hover:bg-rose-500/90 hover:text-white hover:opacity-100 transition-all sm:opacity-0 sm:group-hover:opacity-100"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>

        {/* Overlay de procesamiento */}
        {isProcessing && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/85 p-3 text-center backdrop-blur-sm animate-in fade-in duration-150">
            <Loader2 className="h-7 w-7 animate-spin text-emerald-400 mb-2" />
            <span className="text-xs font-medium text-zinc-200">
              {isRemovingBg
                ? `Quitando fondo... ${bgRemovalProgress > 0 ? `${bgRemovalProgress}%` : ""}`
                : "Convirtiendo..."}
            </span>
          </div>
        )}

        {/* Overlay de error */}
        {isError && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-rose-950/85 p-3 text-center backdrop-blur-sm">
            <AlertCircle className="h-6 w-6 text-rose-400 mb-1" />
            <span className="text-xs font-semibold text-rose-200 line-clamp-2">
              {sticker.errorMessage || "Error al procesar"}
            </span>
          </div>
        )}
      </div>

      {/* Pie de tarjeta con info y botones de acción */}
      <div className="flex flex-col border-t border-zinc-800/80 bg-zinc-900/90 p-2.5">
        <div className="flex items-center justify-between gap-1 mb-2">
          <span
            className="truncate text-xs font-medium text-zinc-300"
            title={sticker.originalName}
          >
            {sticker.originalName}
          </span>
          <span
            className={`font-mono text-[11px] font-semibold shrink-0 ${
              withinLimit ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {formatBytes(sticker.sizeBytes)}
          </span>
        </div>

        {/* Barra de acciones compactas */}
        <div className="grid grid-cols-4 gap-1 pt-1 border-t border-zinc-800/60">
          <button
            type="button"
            title={
              sticker.isAnimated
                ? "No disponible en stickers animados (perdería el movimiento)"
                : "Quitar fondo con IA"
            }
            aria-label="Quitar fondo con IA"
            disabled={disableBgRemoval || !isReady || isProcessing || sticker.isAnimated}
            onClick={() => onRemoveBackground(sticker.id)}
            className="flex h-8 items-center justify-center rounded-lg bg-zinc-800/70 text-zinc-300 transition-colors hover:bg-emerald-500 hover:text-zinc-950 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <Wand2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Ajustar márgenes y calidad"
            aria-label="Editar ajustes"
            disabled={!isReady || isProcessing}
            onClick={() => onEdit(sticker)}
            className="flex h-8 items-center justify-center rounded-lg bg-zinc-800/70 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Usar como portada del paquete"
            aria-label="Usar como portada"
            disabled={!isReady || isProcessing}
            onClick={() => onSetAsTrayIcon(sticker.id)}
            className={`flex h-8 items-center justify-center rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
              isTrayIconSource
                ? "bg-amber-500/20 text-amber-400 hover:bg-amber-500/30 border border-amber-500/40"
                : "bg-zinc-800/70 text-zinc-300 hover:bg-amber-500 hover:text-zinc-950"
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isTrayIconSource ? "fill-current" : ""}`} />
          </button>

          <button
            type="button"
            title="Descargar este sticker (.webp)"
            aria-label="Descargar .webp"
            disabled={!sticker.processedBlob || isProcessing}
            onClick={handleDownloadSingle}
            className="flex h-8 items-center justify-center rounded-lg bg-zinc-800/70 text-zinc-300 transition-colors hover:bg-emerald-500 hover:text-zinc-950 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
