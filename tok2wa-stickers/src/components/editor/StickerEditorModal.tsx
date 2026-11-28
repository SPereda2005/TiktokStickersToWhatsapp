"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Wand2,
  RotateCcw,
  Star,
  Download,
  SlidersHorizontal,
  Loader2,
  Check,
  AlertCircle,
  Film,
  Info,
} from "lucide-react";
import { StickerItem, ProcessingOptions, WHATSAPP_LIMITS } from "@/types/sticker";
import { formatBytes, isWithinWhatsAppLimit, sanitizeFileName } from "@/lib/utils/fileValidation";
import { downloadBlob } from "@/lib/utils/downloadFile";

interface StickerEditorModalProps {
  sticker: StickerItem | null;
  isRemovingBg: boolean;
  bgRemovalProgress: number;
  disableBgRemoval: boolean;
  onClose: () => void;
  onRemoveBackground: (stickerId: string) => Promise<Blob | null>;
  onReprocess: (
    stickerId: string,
    params: {
      sourceBlob?: Blob;
      options?: ProcessingOptions;
      backgroundRemoved?: boolean;
    }
  ) => Promise<void>;
  onSetAsTrayIcon: (stickerId: string) => Promise<void>;
}

export const StickerEditorModal: React.FC<StickerEditorModalProps> = ({
  sticker,
  isRemovingBg,
  bgRemovalProgress,
  disableBgRemoval,
  onClose,
  onRemoveBackground,
  onReprocess,
  onSetAsTrayIcon,
}) => {
  const [paddingPercent, setPaddingPercent] = useState<number>(4);
  const [qualityPercent, setQualityPercent] = useState<number>(92);
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Reiniciar valores al cambiar de sticker
  useEffect(() => {
    if (sticker) {
      setPaddingPercent(4);
      setQualityPercent(92);
      setIsApplying(false);
      setToastMessage(null);
    }
  }, [sticker?.id]);

  // Cerrar al pulsar Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!sticker) return null;

  const withinLimit = isWithinWhatsAppLimit(sticker.sizeBytes, sticker.isAnimated);
  const isAnimated = sticker.isAnimated;

  const handleApplySliders = async () => {
    if (isAnimated) return;
    setIsApplying(true);
    setToastMessage(null);
    try {
      // Si el sticker ya tiene fondo quitado y contamos con su processedBlob, mantenemos esa fuente
      const sourceBlob =
        sticker.backgroundRemoved && sticker.processedBlob
          ? sticker.processedBlob
          : sticker.originalFile;

      await onReprocess(sticker.id, {
        sourceBlob,
        options: {
          paddingPercent,
          initialQuality: qualityPercent / 100,
        },
        backgroundRemoved: sticker.backgroundRemoved,
      });

      setToastMessage("Ajustes aplicados correctamente.");
      setTimeout(() => setToastMessage(null), 2000);
    } finally {
      setIsApplying(false);
    }
  };

  const handleRestoreOriginal = async () => {
    if (isAnimated) return;
    setIsApplying(true);
    setToastMessage(null);
    try {
      await onReprocess(sticker.id, {
        sourceBlob: sticker.originalFile,
        options: {
          paddingPercent,
          initialQuality: qualityPercent / 100,
        },
        backgroundRemoved: false,
      });
      setToastMessage("Imagen original restaurada.");
      setTimeout(() => setToastMessage(null), 2000);
    } finally {
      setIsApplying(false);
    }
  };

  const handleSetTray = async () => {
    await onSetAsTrayIcon(sticker.id);
    setToastMessage("Asignado como portada del pack.");
    setTimeout(() => setToastMessage(null), 2000);
  };

  const handleDownload = () => {
    if (!sticker.processedBlob) return;
    const baseName = sticker.originalName.replace(/\.[^/.]+$/, "");
    const safeName = sanitizeFileName(baseName, "sticker");
    downloadBlob(sticker.processedBlob, `${safeName}.webp`);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-xl flex-col rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        {/* Cabecera del modal */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-emerald-400" />
            <h3 className="text-base font-semibold text-white">Editar sticker</h3>
            {isAnimated && (
              <span className="flex items-center gap-1 rounded-md bg-purple-500/90 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm">
                <Film className="h-3 w-3" />
                <span>Animado</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Vista previa grande sobre cuadrícula de transparencia */}
        <div className="mt-5 flex flex-col items-center">
          <div
            className="relative aspect-square w-full max-w-[280px] rounded-xl border border-zinc-700/80 bg-zinc-950 overflow-hidden shadow-inner flex items-center justify-center select-none"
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
              className="h-full w-full object-contain p-3 select-none pointer-events-none"
            />

            {(isRemovingBg || isApplying) && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-zinc-950/85 backdrop-blur-sm">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-400 mb-2" />
                <span className="text-xs font-semibold text-zinc-200">
                  {isRemovingBg
                    ? `Quitando fondo con IA... ${bgRemovalProgress > 0 ? `${bgRemovalProgress}%` : ""}`
                    : "Aplicando cambios..."}
                </span>
              </div>
            )}
          </div>

          {/* Información técnica del sticker */}
          <div className="mt-3 flex items-center gap-3 text-xs">
            <span className="text-zinc-400 font-mono">512×512 px</span>
            <span className="text-zinc-600">·</span>
            <span
              className={`font-mono font-semibold ${
                withinLimit ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              {formatBytes(sticker.sizeBytes)}
            </span>
            <span className="text-zinc-600">·</span>
            <span className={withinLimit ? "text-zinc-400" : "text-amber-400 flex items-center gap-1"}>
              {withinLimit
                ? `Dentro del límite (${isAnimated ? "< 500 KB" : "< 100 KB"})`
                : `Excede límite (${isAnimated ? "500 KB" : "100 KB"})`}
            </span>
          </div>
        </div>

        {/* Notificación rápida */}
        {toastMessage && (
          <div className="mt-4 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 py-2 text-xs font-medium text-emerald-300">
            <Check className="h-3.5 w-3.5" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Sección de stickers animados vs estáticos */}
        {isAnimated ? (
          <div className="mt-6 flex items-start gap-2 rounded-xl border border-purple-500/30 bg-purple-500/10 p-4 text-xs text-purple-200">
            <Info className="h-4 w-4 text-purple-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-purple-100">Sticker animado protegido</p>
              <p className="mt-1 text-purple-300">
                Este sticker conserva su animación en WebP (512×512 px, máx. 500 KB). La edición manual de margen y el borrado de fondo con IA están desactivados para no perder el movimiento.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Acciones principales de IA y fondo */}
            <div className="mt-6 flex flex-wrap gap-2 justify-center">
              <button
                type="button"
                disabled={disableBgRemoval || isRemovingBg || isApplying}
                onClick={() => onRemoveBackground(sticker.id)}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-xs font-semibold text-zinc-950 shadow-md shadow-emerald-950/40 hover:from-emerald-400 hover:to-teal-400 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Wand2 className="h-4 w-4" />
                <span>
                  {isRemovingBg
                    ? `Procesando IA (${bgRemovalProgress}%)...`
                    : "Quitar fondo con IA"}
                </span>
              </button>

              {sticker.backgroundRemoved && (
                <button
                  type="button"
                  disabled={isApplying || isRemovingBg}
                  onClick={handleRestoreOriginal}
                  className="flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800/80 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors disabled:opacity-40"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restaurar original</span>
                </button>
              )}
            </div>

            {/* Sliders de personalización */}
            <div className="mt-6 space-y-4 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4">
              <div>
                <div className="flex justify-between text-xs font-medium text-zinc-300 mb-1.5">
                  <span>Margen transparente (padding)</span>
                  <span className="font-mono text-emerald-400">{paddingPercent}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  step={1}
                  value={paddingPercent}
                  onChange={(e) => setPaddingPercent(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-zinc-300 mb-1.5">
                  <span>Calidad WebP inicial</span>
                  <span className="font-mono text-emerald-400">{qualityPercent}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={95}
                  step={1}
                  value={qualityPercent}
                  onChange={(e) => setQualityPercent(Number(e.target.value))}
                  className="w-full accent-emerald-500 cursor-pointer"
                />
              </div>

              <button
                type="button"
                disabled={isApplying || isRemovingBg}
                onClick={handleApplySliders}
                className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 py-2 text-xs font-semibold transition-colors disabled:opacity-40"
              >
                <span>Aplicar ajustes</span>
              </button>
            </div>
          </>
        )}

        {/* Botones secundarios en pie */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-zinc-800">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleSetTray}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-800/60 px-3 py-1.5 text-xs font-medium text-amber-400 hover:bg-amber-500/10 hover:border-amber-500/30 transition-colors"
            >
              <Star className="h-3.5 w-3.5" />
              <span>Usar como portada</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-800/60 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Descargar .webp</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-zinc-800 px-4 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
