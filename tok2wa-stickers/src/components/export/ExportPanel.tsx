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
} from "lucide-react";
import { StickerItem, StickerPackMetadata, DeviceType, WHATSAPP_LIMITS } from "@/types/sticker";
import { buildWastickersPack } from "@/lib/packagers/buildWastickers";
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
  onUpdateMetadata,
  onOpenGuide,
}) => {
  const [exportingType, setExportingType] = useState<"wastickers" | "zip" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleExportWastickers = async () => {
    if (!canExportWastickers || exportingType !== null) return;
    setExportingType("wastickers");
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const result = await buildWastickersPack(stickers, metadata);
      downloadBlob(result.blob, result.fileName);
      setSuccessMessage("¡Listo! Archivo .wastickers descargado.");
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

  // Razón por la que no se puede exportar a .wastickers
  const getWastickersDisabledReason = (): string | null => {
    if (processingCount > 0) {
      return "Espera a que terminen de procesarse los stickers.";
    }
    if (readyCount < WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK) {
      return `Agrega al menos ${WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK} stickers listos para crear un .wastickers (tienes ${readyCount}).`;
    }
    if (readyCount > WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK) {
      return `El máximo permitido es de ${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK} stickers.`;
    }
    return null;
  };

  const wastickersDisabledReason = getWastickersDisabledReason();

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

        {/* Botones adaptativos según dispositivo */}
        <div className="flex flex-col gap-2.5">
          {/* Si es móvil, se muestra .wastickers primero */}
          {isMobile ? (
            <>
              {/* Botón Móvil Primario */}
              <div>
                <button
                  type="button"
                  disabled={!canExportWastickers || exportingType !== null}
                  onClick={handleExportWastickers}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold py-2.5 px-4 text-xs shadow-lg shadow-emerald-950/50 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {exportingType === "wastickers" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Smartphone className="h-4 w-4" />
                  )}
                  <span>Exportar .wastickers (Móvil)</span>
                </button>
                {wastickersDisabledReason && (
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {wastickersDisabledReason}
                  </p>
                )}
              </div>

              {/* Botón Secundario ZIP */}
              <button
                type="button"
                disabled={!canExportZip || exportingType !== null}
                onClick={handleExportZip}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 font-medium py-2.5 px-4 text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {exportingType === "zip" ? (
                  <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                ) : (
                  <FolderArchive className="h-4 w-4 text-zinc-400" />
                )}
                <span>Descargar .zip (PC / Web)</span>
              </button>
            </>
          ) : (
            /* Si es Desktop, se muestra ZIP primero */
            <>
              {/* Botón Primario ZIP */}
              <div>
                <div className="flex items-center gap-1.5 mb-1 text-[11px] font-medium text-emerald-400">
                  <Sparkles className="h-3 w-3" />
                  <span>Recomendado para tu PC</span>
                </div>
                <button
                  type="button"
                  disabled={!canExportZip || exportingType !== null}
                  onClick={handleExportZip}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold py-2.5 px-4 text-xs shadow-lg shadow-emerald-950/50 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {exportingType === "zip" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FolderArchive className="h-4 w-4" />
                  )}
                  <span>Descargar .zip (WhatsApp Web / PC)</span>
                </button>
              </div>

              {/* Botón Secundario .wastickers */}
              <div>
                <button
                  type="button"
                  disabled={!canExportWastickers || exportingType !== null}
                  onClick={handleExportWastickers}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 font-medium py-2.5 px-4 text-xs transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {exportingType === "wastickers" ? (
                    <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />
                  ) : (
                    <Smartphone className="h-4 w-4 text-zinc-400" />
                  )}
                  <span>Exportar .wastickers (Para celular)</span>
                </button>
                {wastickersDisabledReason && (
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {wastickersDisabledReason}
                  </p>
                )}
              </div>
            </>
          )}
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
