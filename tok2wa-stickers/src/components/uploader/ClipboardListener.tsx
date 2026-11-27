"use client";

import React, { useEffect, useState, useRef } from "react";
import { ClipboardCheck } from "lucide-react";

interface ClipboardListenerProps {
  onFilesPasted: (files: File[]) => void;
  disabled?: boolean;
}

export const ClipboardListener: React.FC<ClipboardListenerProps> = ({
  onFilesPasted,
  disabled = false,
}) => {
  const [showToast, setShowToast] = useState(false);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (disabled) return;

      // Protección de inputs para permitir pegar texto en formularios
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        return;
      }

      const items = event.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            // Si el nombre es genérico o vacío, asignar un nombre con timestamp
            const isGenericName = !file.name || file.name === "image.png" || file.name === "blob";
            const effectiveName = isGenericName
              ? `captura_tiktok_${Date.now()}_${i + 1}.png`
              : file.name;

            const namedFile = new File([file], effectiveName, { type: file.type });
            pastedFiles.push(namedFile);
          }
        }
      }

      if (pastedFiles.length > 0) {
        event.preventDefault();
        onFilesPasted(pastedFiles);

        // Disparar toast de notificación
        if (toastTimeoutRef.current) {
          clearTimeout(toastTimeoutRef.current);
        }
        setShowToast(true);
        toastTimeoutRef.current = setTimeout(() => {
          setShowToast(false);
        }, 2500);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => {
      window.removeEventListener("paste", handlePaste);
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, [disabled, onFilesPasted]);

  if (!showToast) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-500/30 bg-zinc-900/95 px-4 py-3 text-sm text-zinc-100 shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-200">
      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
        <ClipboardCheck className="h-4 w-4" />
      </div>
      <span className="font-medium">Imagen pegada desde el portapapeles</span>
    </div>
  );
};
