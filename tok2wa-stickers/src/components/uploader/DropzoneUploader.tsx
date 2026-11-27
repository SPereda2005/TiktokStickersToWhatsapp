"use client";

import React, { useRef, useState } from "react";
import { UploadCloud, FolderPlus, Sparkles } from "lucide-react";
import { WHATSAPP_LIMITS } from "@/types/sticker";

interface DropzoneUploaderProps {
  onFilesAdded: (files: File[]) => void;
  remainingSlots: number;
  disabled?: boolean;
}

export const DropzoneUploader: React.FC<DropzoneUploaderProps> = ({
  onFilesAdded,
  remainingSlots,
  disabled = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isFull = remainingSlots <= 0;
  const isInteractionDisabled = disabled || isFull;

  const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isInteractionDisabled) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isInteractionDisabled && !isDragging) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    // Solo desactiva si el cursor sale del contenedor y no sobre un hijo
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (isInteractionDisabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files);
      onFilesAdded(droppedFiles);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFiles = Array.from(e.target.files);
      onFilesAdded(selectedFiles);
      // Limpia para permitir volver a seleccionar el mismo archivo si es necesario
      e.target.value = "";
    }
  };

  const handleZoneClick = () => {
    if (!isInteractionDisabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  return (
    <div
      onClick={handleZoneClick}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 transition-all duration-200 select-none ${
        isInteractionDisabled
          ? "cursor-not-allowed border-zinc-800 bg-zinc-900/30 opacity-60"
          : isDragging
          ? "cursor-copy border-emerald-400 bg-emerald-500/10 shadow-lg shadow-emerald-500/10 scale-[1.005]"
          : "cursor-pointer border-zinc-700/80 bg-zinc-900/40 hover:border-emerald-500/50 hover:bg-zinc-900/70"
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
        className="hidden"
        onChange={handleFileInputChange}
        disabled={isInteractionDisabled}
      />

      <div
        className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-colors duration-200 ${
          isDragging
            ? "bg-emerald-500 text-zinc-950 scale-110"
            : "bg-zinc-800/80 text-emerald-400"
        }`}
      >
        <UploadCloud className="h-7 w-7" />
      </div>

      <div className="mt-4 text-center">
        <h3 className="text-base font-semibold text-zinc-100 sm:text-lg">
          Arrastra tus stickers o capturas de TikTok aquí
        </h3>
        <p className="mt-1 text-xs text-zinc-400 sm:text-sm">
          También puedes pegar capturas directo con <kbd className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300">Ctrl + V</kbd> (PNG, JPG, WebP, GIF o MP4/WebM)
        </p>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          disabled={isInteractionDisabled}
          onClick={(e) => {
            e.stopPropagation();
            if (!isInteractionDisabled && fileInputRef.current) {
              fileInputRef.current.click();
            }
          }}
          className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition-colors ${
            isInteractionDisabled
              ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
              : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400 font-semibold shadow-md shadow-emerald-950/40"
          }`}
        >
          <FolderPlus className="h-4 w-4" />
          <span>Seleccionar archivos</span>
        </button>

        <span
          className={`rounded-xl px-3 py-2 text-xs font-medium border ${
            isFull
              ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
              : "border-zinc-800 bg-zinc-900/80 text-zinc-400"
          }`}
        >
          {isFull ? (
            `Pack completo (${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK}/${WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK})`
          ) : (
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              <span>Quedan {remainingSlots} espacios de {WHATSAPP_LIMITS.MAX_STICKERS_PER_PACK}</span>
            </span>
          )}
        </span>
      </div>
    </div>
  );
};
