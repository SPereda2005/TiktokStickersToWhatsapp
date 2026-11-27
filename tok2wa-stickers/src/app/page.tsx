"use client";

import React, { useState, useMemo } from "react";
import { AlertCircle, AlertTriangle, X, Sparkles } from "lucide-react";
import { WHATSAPP_LIMITS, StickerItem } from "@/types/sticker";
import { useStickerPack } from "@/hooks/useStickerPack";
import { useBackgroundRemoval } from "@/hooks/useBackgroundRemoval";
import { useDeviceDetect } from "@/hooks/useDeviceDetect";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { DropzoneUploader } from "@/components/uploader/DropzoneUploader";
import { ClipboardListener } from "@/components/uploader/ClipboardListener";
import { PackGrid } from "@/components/editor/PackGrid";
import { StickerEditorModal } from "@/components/editor/StickerEditorModal";
import { ExportPanel } from "@/components/export/ExportPanel";
import { DeviceGuideModal } from "@/components/export/DeviceGuideModal";

export default function Home() {
  const {
    stickers,
    metadata,
    notice,
    readyStickers,
    readyCount,
    processingCount,
    remainingSlots,
    canExportWastickers,
    canExportZip,
    addFiles,
    reprocessSticker,
    removeSticker,
    clearPack,
    updateMetadata,
    setTrayIconFromSticker,
    clearNotice,
  } = useStickerPack();

  const {
    processingId: bgProcessingId,
    progress: bgRemovalProgress,
    error: bgError,
    runBackgroundRemoval,
    clearError: clearBgError,
  } = useBackgroundRemoval();

  const { device, isMobile, isHydrated } = useDeviceDetect();

  const [editingStickerId, setEditingStickerId] = useState<string | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [traySourceId, setTraySourceId] = useState<string | null>(null);

  // Derivar sticker en edición para que siempre tenga el estado más reciente
  const editingSticker = useMemo(() => {
    if (!editingStickerId) return null;
    return stickers.find((s) => s.id === editingStickerId) ?? null;
  }, [editingStickerId, stickers]);

  // Si no hay traySourceId seleccionado explícitamente pero hay un sticker listo, usar el primero como portada por defecto
  const effectiveTraySourceId = useMemo(() => {
    if (traySourceId && stickers.some((s) => s.id === traySourceId)) {
      return traySourceId;
    }
    const firstReady = readyStickers[0];
    return firstReady ? firstReady.id : null;
  }, [traySourceId, stickers, readyStickers]);

  const handleRemoveBackground = async (stickerId: string): Promise<Blob | null> => {
    const target = stickers.find((s) => s.id === stickerId);
    if (!target || target.status !== "ready") return null;

    const transparentBlob = await runBackgroundRemoval(stickerId, target.originalFile);
    if (transparentBlob) {
      await reprocessSticker(stickerId, {
        sourceBlob: transparentBlob,
        backgroundRemoved: true,
      });

      if (effectiveTraySourceId === stickerId) {
        setTrayIconFromSticker(stickerId).catch(() => {});
      }
    }
    return transparentBlob;
  };

  const handleSetAsTrayIcon = async (stickerId: string) => {
    setTraySourceId(stickerId);
    await setTrayIconFromSticker(stickerId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 text-zinc-100 selection:bg-emerald-500 selection:text-zinc-950">
      <ClipboardListener
        onFilesPasted={(files) => void addFiles(files)}
        disabled={remainingSlots <= 0}
      />

      <Header
        readyCount={readyCount}
        maxStickers={WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Encabezado y bienvenida concisa */}
        <div className="mb-6 sm:mb-8 text-center sm:text-left">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400 mb-2">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Convertidor local de stickers y capturas</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Crea paquetes de stickers para WhatsApp
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Convierte fotos, capturas y clips cortos en stickers WebP a 512×512 px optimizados para móvil y WhatsApp Web. Todo el procesamiento se hace 100% en tu navegador.
          </p>
        </div>

        {/* Notificaciones globales dismissibles */}
        <div className="space-y-3 mb-6">
          {notice && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 animate-in fade-in">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                <span>{notice}</span>
              </div>
              <button
                type="button"
                onClick={clearNotice}
                className="rounded-lg p-1 text-amber-400 hover:bg-amber-500/20 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {bgError && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 animate-in fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{bgError}</span>
              </div>
              <button
                type="button"
                onClick={clearBgError}
                className="rounded-lg p-1 text-rose-400 hover:bg-rose-500/20 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Layout responsivo de 2 columnas */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Columna izquierda: Uploader y PackGrid */}
          <div className="lg:col-span-8 space-y-6">
            <DropzoneUploader
              onFilesAdded={(files) => void addFiles(files)}
              remainingSlots={remainingSlots}
            />

            <PackGrid
              stickers={stickers}
              readyCount={readyCount}
              maxStickers={WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK}
              minStickersForWastickers={WHATSAPP_LIMITS.MIN_STICKERS_PER_PACK}
              traySourceId={effectiveTraySourceId}
              bgProcessingId={bgProcessingId}
              bgRemovalProgress={bgRemovalProgress}
              onEditSticker={(sticker) => setEditingStickerId(sticker.id)}
              onRemoveBackground={(id) => void handleRemoveBackground(id)}
              onSetAsTrayIcon={(id) => void handleSetAsTrayIcon(id)}
              onRemoveSticker={removeSticker}
              onClearPack={clearPack}
            />
          </div>

          {/* Columna derecha: Panel de exportación fijo en scroll */}
          <div className="lg:col-span-4 lg:sticky lg:top-20">
            <ExportPanel
              stickers={stickers}
              metadata={metadata}
              readyCount={readyCount}
              processingCount={processingCount}
              canExportWastickers={canExportWastickers}
              canExportZip={canExportZip}
              device={device}
              isMobile={isMobile}
              isHydrated={isHydrated}
              onUpdateMetadata={updateMetadata}
              onOpenGuide={() => setIsGuideOpen(true)}
            />
          </div>
        </div>
      </main>

      <Footer />

      {/* Modales */}
      <StickerEditorModal
        sticker={editingSticker}
        isRemovingBg={bgProcessingId === editingSticker?.id}
        bgRemovalProgress={bgRemovalProgress}
        disableBgRemoval={bgProcessingId !== null}
        onClose={() => setEditingStickerId(null)}
        onRemoveBackground={handleRemoveBackground}
        onReprocess={reprocessSticker}
        onSetAsTrayIcon={handleSetAsTrayIcon}
      />

      <DeviceGuideModal
        isOpen={isGuideOpen}
        initialDevice={device}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
}
