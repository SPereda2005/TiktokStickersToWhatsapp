"use client";

import React, { useState } from "react";
import {
  Download,
  Smartphone,
  FolderArchive,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ImageIcon,
  Sparkles,
  Film,
} from "lucide-react";
import { StickerItem, StickerPackMetadata, DeviceType, WHATSAPP_LIMITS } from "@/types/sticker";
import { buildWastickersPack, WastickersPackMode } from "@/lib/packagers/buildWastickers";
import { buildZipPack } from "@/lib/packagers/buildZipPack";
import { downloadBlob } from "@/lib/utils/downloadFile";

interface ExportPanelProps {
  stickers: StickerItem[];
  metadata: StickerPackMetadata;
  readyCount: number;
  processingCount: number;
  canExportWastickers: boolean;
  canExportZip: boolean;
  device: DeviceType;
  isMobile: boolean;
  isHydrated: boolean;
  staticReadyCount: number;
  animatedReadyCount: number;
  hasMixedTypes: boolean;
  canExportStaticWastickers: boolean;
  canExportAnimatedWastickers: boolean;
  onUpdateMetadata: (patch: Partial<Pick<StickerPackMetadata, "name" | "publisher">>) => void;
  onOpenGuide: () => void;
}

export const ExportPanel: React.FC<ExportPanelProps> = ({
  stickers,
  metadata,
  readyCount,
  processingCount,
  canExportWastickers,
  canExportZip,
  device,
  isMobile,
  isHydrated,
  staticReadyCount,
  animatedReadyCount,
  hasMixedTypes,
  canExportStaticWastickers,
  canExportAnimatedWastickers,
  onUpdateMetadata,
  onOpenGuide,
}) => {
  const [exportingType, setExportingType] = useState<"wastickers-auto" | "wastickers-static" | "wastickers-animated" | "zip" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleExportWastickers = async (mode: WastickersPackMode = "auto") => {
    const isModeAllowed =
      mode === "static"
        ? canExportStaticWastickers
        : mode === "animated"
        ? canExportAnimatedWastickers
        : canExportWastickers;

    if (!isModeAllowed || exportingType !== null) return;

    const opKey =
      mode === "static"
        ? "wastickers-static"
        : mode === "animated"
        ? "wastickers-animated"
        : "wastickers-auto";

    setExportingType(opKey);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const result = await buildWastickersPack(stickers, metadata, mode);
      downloadBlob(result.blob, result.fileName);
      setSuccessMessage(`¡Listo! Archivo ${result.fileName} descargado.`);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error al generar el archivo .wastickers."
      );
    } finally {
      setExportingType(null);
    }
  };

  const handleExportZip = async () => {
    if (!canExportZip || exportingType !== null) return;
    setExportingType("zip");
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const result = await buildZipPack(stickers, metadata);
      downloadBlob(result.blob, result.fileName);
      setSuccessMessage("¡Listo! Archivo .zip descargado.");
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Error al generar el archivo ZIP."
      );
    } finally {
      setExportingType(null);
    }
  };

  const getMissingText = (count: number, label: string) => {
    if (processingCount > 0) return "Espera a que terminen de procesarse los stickers.";
    if (count < WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK) {
      return `Faltan ${WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK - count} sticker(s) ${label} para exportar (tienes ${count}).`;
    }
    if (count > WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK) {
      return `Supera el máximo de ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK} stickers permitidos.`;
    }
    return null;
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-5 shadow-xl backdrop-blur-sm">
      {/* Sección Metadatos del Paquete */}
      <div>
        <h3 className="text-sm font-semibold text-white mb-3">Detalles del paquete</h3>

        <div className="flex items-center gap-3 mb-4 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
          <div
            className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-700 bg-zinc-950 flex items-center justify-center select-none"
            style={{
              backgroundImage: `
                linear-gradient(45deg, #18181b 25%, transparent 25%),
                linear-gradient(-45deg, #18181b 25%, transparent 25%),
                linear-gradient(45deg, transparent 75%, #18181b 75%),
                linear-gradient(-45deg, transparent 75%, #18181b 75%)
              `,
              backgroundSize: "12px 12px",
              backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0px",
            }}
          >
            {metadata.trayIconUrl ? (
              <img
                src={metadata.trayIconUrl}
                alt="Ícono de portada"
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <ImageIcon className="h-6 w-6 text-zinc-600" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <span className="text-xs font-medium text-zinc-300 block truncate">
              Ícono de bandeja (96×96 px)
            </span>
            <span className="text-[11px] text-zinc-500 block truncate">
              {metadata.trayIconUrl
                ? "Portada asignada automáticamente"
                : "Sube stickers para generar la portada"}
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Nombre del pack
            </label>
            <input
              type="text"
              maxLength={60}
              value={metadata.name}
              onChange={(e) => onUpdateMetadata({ name: e.target.value })}
              placeholder="Mi Pack TikTok"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Autor / Creador
            </label>
            <input
              type="text"
              maxLength={40}
              value={metadata.publisher}
              onChange={(e) => onUpdateMetadata({ publisher: e.target.value })}
              placeholder="Tok2WA"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs text-zinc-100 placeholder-zinc-600 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 transition-colors"
            />
          </div>
        </div>
      </div>

      <div className="h-px w-full bg-zinc-800/80" />

      {/* Sección Exportación Dual */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Exportar paquete</h3>
          {isHydrated && (
            <span className="text-[10px] font-medium text-zinc-400 uppercase tracking-wider">
              {isMobile ? (device === "mobile-ios" ? "iPhone" : "Android") : "PC / Web"}
            </span>
          )}
        </div>

        {/* Resumen de composición del pack */}
        {readyCount > 0 && (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="rounded-lg bg-zinc-950 px-2 py-0.5 text-zinc-400 border border-zinc-800">
              Estáticos: <strong className="text-zinc-200">{staticReadyCount}</strong>
            </span>
            <span className="rounded-lg bg-zinc-950 px-2 py-0.5 text-zinc-400 border border-zinc-800">
              Animados: <strong className="text-purple-400">{animatedReadyCount}</strong>
            </span>
          </div>
        )}

        {/* Mensajes de éxito o error */}
        {successMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300 animate-in fade-in">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{successMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs text-rose-300 animate-in fade-in">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Renderizado de botones según si hay mezcla estáticos vs animados */}
        <div className="flex flex-col gap-2.5">
          {hasMixedTypes ? (
            /* CASO A: PACK MIXTO */
            <div className="space-y-2 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3">
              <p className="text-[11px] text-amber-300">
                WhatsApp no permite mezclar estáticos y animados en un mismo <code>.wastickers</code>. Descárgalos por separado:
              </p>

              {/* Botón Animados */}
              <div>
                <button
                  type="button"
                  disabled={!canExportAnimatedWastickers || exportingType !== null}
                  onClick={() => handleExportWastickers("animated")}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold py-2.5 px-3 text-xs shadow-md shadow-purple-950/50 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {exportingType === "wastickers-animated" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Film className="h-4 w-4" />
                  )}
                  <span>Exportar .wastickers Animados ({animatedReadyCount})</span>
                </button>
                {!canExportAnimatedWastickers && (
                  <p className="mt-1 text-[10px] text-zinc-400">
                    {getMissingText(animatedReadyCount, "animados")}
                  </p>
                )}
              </div>

              {/* Botón Estáticos */}
              <div>
                <button
                  type="button"
                  disabled={!canExportStaticWastickers || exportingType !== null}
                  onClick={() => handleExportWastickers("static")}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold py-2.5 px-3 text-xs shadow-md shadow-emerald-950/50 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {exportingType === "wastickers-static" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Smartphone className="h-4 w-4" />
                  )}
                  <span>Exportar .wastickers Estáticos ({staticReadyCount})</span>
                </button>
                {!canExportStaticWastickers && (
                  <p className="mt-1 text-[10px] text-zinc-400">
                    {getMissingText(staticReadyCount, "estáticos")}
                  </p>
                )}
              </div>
            </div>
          ) : (
            /* CASO B: SOLO UN TIPO O VACÍO */
            <div>
              <button
                type="button"
                disabled={!canExportWastickers || exportingType !== null}
                onClick={() => handleExportWastickers(animatedReadyCount > 0 ? "animated" : "static")}
                className={`w-full flex items-center justify-center gap-2 rounded-xl font-bold py-2.5 px-4 text-xs shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                  animatedReadyCount > 0
                    ? "bg-purple-600 hover:bg-purple-500 text-white shadow-purple-950/50"
                    : "bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-emerald-950/50"
                }`}
              >
                {exportingType === "wastickers-auto" || exportingType === "wastickers-animated" || exportingType === "wastickers-static" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Smartphone className="h-4 w-4" />
                )}
                <span>
                  Exportar .wastickers {animatedReadyCount > 0 ? "Animados" : "(Móvil)"}
                </span>
              </button>
              {!canExportWastickers && (
                <p className="mt-1 text-[11px] text-zinc-500">
                  {getMissingText(readyCount, "")}
                </p>
              )}
            </div>
          )}

          {/* Botón ZIP universal (funciona para estáticos, animados o mixtos) */}
          <div>
            {!isMobile && (
              <div className="flex items-center gap-1.5 mb-1 text-[11px] font-medium text-emerald-400">
                <Sparkles className="h-3 w-3" />
                <span>Recomendado para PC (soporta mixtos)</span>
              </div>
            )}
            <button
              type="button"
              disabled={!canExportZip || exportingType !== null}
              onClick={handleExportZip}
              className={`w-full flex items-center justify-center gap-2 rounded-xl border py-2.5 px-4 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                !isMobile
                  ? "border-emerald-500/40 bg-zinc-900 text-emerald-400 hover:bg-zinc-800"
                  : "border-zinc-800 bg-zinc-950 text-zinc-200 hover:bg-zinc-800"
              }`}
            >
              {exportingType === "zip" ? (
                <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
              ) : (
                <FolderArchive className="h-4 w-4" />
              )}
              <span>Descargar .zip (WhatsApp Web / PC)</span>
            </button>
          </div>
        </div>
      </div>

      <div className="h-px w-full bg-zinc-800/80" />

      {/* Enlace a guía de importación */}
      <button
        type="button"
        onClick={onOpenGuide}
        className="w-full flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-zinc-400 hover:text-emerald-400 hover:bg-zinc-950/50 transition-colors"
      >
        <HelpCircle className="h-4 w-4" />
        <span>¿Cómo importarlos a WhatsApp?</span>
      </button>
    </div>
  );
};
