"use client";

import React, { useState, useMemo } from "react";
import {
  AlertCircle,
  AlertTriangle,
  X,
  Sparkles,
  Link2,
  Upload,
} from "lucide-react";
import { WHATSAPP_LIMITS, StickerItem } from "@/types/sticker";
import { useStickerPack } from "@/hooks/useStickerPack";
import { useBackgroundRemoval } from "@/hooks/useBackgroundRemoval";
import { useDeviceDetect } from "@/hooks/useDeviceDetect";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { DropzoneUploader } from "@/components/uploader/DropzoneUploader";
import { TikTokCommentImporter } from "@/components/uploader/TikTokCommentImporter";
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
    staticReadyCount,
    animatedReadyCount,
    hasMixedTypes,
    canExportStaticWastickers,
    canExportAnimatedWastickers,
    addFiles,
    addExtractedStickers,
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

  const [inputTab, setInputTab] = useState<"tiktok" | "upload">("tiktok");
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
            <span>Extractor y creador de stickers para WhatsApp</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Stickers de TikTok directo a WhatsApp
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Extrae stickers (estáticos y animados) desde comentarios de TikTok o sube tus fotos y videos. Conviértelos a WebP 512×512 px listos para WhatsApp (.wastickers y .zip).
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
          {/* Columna izquierda: Tabs + Uploader + PackGrid */}
          <div className="lg:col-span-8 space-y-6">
            {/* Selector de pestañas */}
            <div className="flex p-1 rounded-xl bg-zinc-900 border border-zinc-800">
              <button
                type="button"
                onClick={() => setInputTab("tiktok")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  inputTab === "tiktok"
                    ? "bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-950/40"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Link2 className="h-4 w-4" />
                <span>Desde comentarios de TikTok</span>
              </button>

              <button
                type="button"
                onClick={() => setInputTab("upload")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                  inputTab === "upload"
                    ? "bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-950/40"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Upload className="h-4 w-4" />
                <span>Subir archivos / Pegar</span>
              </button>
            </div>

            {/* Contenido de la pestaña activa */}
            {inputTab === "tiktok" ? (
              <TikTokCommentImporter
                remainingSlots={remainingSlots}
                onImportSelected={addExtractedStickers}
                disabled={remainingSlots <= 0}
              />
            ) : (
              <DropzoneUploader
                onFilesAdded={(files) => void addFiles(files)}
                remainingSlots={remainingSlots}
                disabled={remainingSlots <= 0}
              />
            )}

            {/* Grilla del paquete */}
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
              staticReadyCount={staticReadyCount}
              animatedReadyCount={animatedReadyCount}
              hasMixedTypes={hasMixedTypes}
              canExportStaticWastickers={canExportStaticWastickers}
              canExportAnimatedWastickers={canExportAnimatedWastickers}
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
