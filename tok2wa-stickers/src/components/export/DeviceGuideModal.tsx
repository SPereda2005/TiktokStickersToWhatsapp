"use client";

import React, { useState, useEffect } from "react";
import { X, Smartphone, Apple, Monitor, ExternalLink, CheckCircle2 } from "lucide-react";
import { DeviceType } from "@/types/sticker";

interface DeviceGuideModalProps {
  isOpen: boolean;
  initialDevice: DeviceType;
  onClose: () => void;
}

type TabType = "android" | "ios" | "desktop";

export const DeviceGuideModal: React.FC<DeviceGuideModalProps> = ({
  isOpen,
  initialDevice,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>("desktop");

  useEffect(() => {
    if (initialDevice === "mobile-android") {
      setActiveTab("android");
    } else if (initialDevice === "mobile-ios") {
      setActiveTab("ios");
    } else {
      setActiveTab("desktop");
    }
  }, [initialDevice, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-150"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex w-full max-w-xl flex-col rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
          <div>
            <h3 className="text-base font-semibold text-white">
              ¿Cómo importar tus stickers a WhatsApp?
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Instrucciones paso a paso según tu dispositivo.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Pestañas de plataforma */}
        <div className="mt-5 grid grid-cols-3 gap-2 rounded-xl bg-zinc-950 p-1 border border-zinc-800/80">
          <button
            type="button"
            onClick={() => setActiveTab("android")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
              activeTab === "android"
                ? "bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-950/50"
                : "text-zinc-400 hover:text-white hover:bg-zinc-900"
            }`}
          >
            <Smartphone className="h-4 w-4" />
            <span>Android</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("ios")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
              activeTab === "ios"
                ? "bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-950/50"
                : "text-zinc-400 hover:text-white hover:bg-zinc-900"
            }`}
          >
            <Apple className="h-4 w-4" />
            <span>iPhone (iOS)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("desktop")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all ${
              activeTab === "desktop"
                ? "bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-950/50"
                : "text-zinc-400 hover:text-white hover:bg-zinc-900"
            }`}
          >
            <Monitor className="h-4 w-4" />
            <span>PC / Web</span>
          </button>
        </div>

        {/* Contenido según pestaña */}
        <div className="mt-5 space-y-3">
          {activeTab === "android" && (
            <div className="space-y-3">
              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  1
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Descarga el paquete .wastickers</p>
                  <p className="mt-0.5 text-zinc-400">
                    Asegúrate de tener entre 3 y 30 stickers listos y pulsa <strong>"Exportar .wastickers"</strong>.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  2
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Instala Sticker Maker</p>
                  <p className="mt-0.5 text-zinc-400">
                    Descarga la app gratuita <strong>Sticker Maker (de Viko & Co)</strong> desde Google Play si aún no la tienes instalada.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  3
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Abre el archivo descargado</p>
                  <p className="mt-0.5 text-zinc-400">
                    Toca la notificación de descarga o abre el archivo <code>.wastickers</code> desde tu gestor de archivos y selecciona <strong>Sticker Maker</strong> para abrirlo.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  4
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Añadir a WhatsApp</p>
                  <p className="mt-0.5 text-zinc-400">
                    Dentro de Sticker Maker, presiona <strong>"Añadir a WhatsApp"</strong> y confirma. ¡Tus stickers aparecerán en tu teclado de WhatsApp!
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "ios" && (
            <div className="space-y-3">
              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  1
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Descarga el archivo .wastickers</p>
                  <p className="mt-0.5 text-zinc-400">
                    Pulsa <strong>"Exportar .wastickers"</strong> desde Safari o tu navegador móvil.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  2
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Instala Sticker Maker Studio</p>
                  <p className="mt-0.5 text-zinc-400">
                    Instala la app oficial <strong>Sticker Maker Studio</strong> desde la App Store en tu iPhone.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  3
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Abrir con Sticker Maker</p>
                  <p className="mt-0.5 text-zinc-400">
                    Abre la app <strong>Archivos → Descargas</strong>, toca el archivo <code>.wastickers</code>, pulsa el botón Compartir y elige <strong>Sticker Maker</strong>.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  4
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Guardar en WhatsApp</p>
                  <p className="mt-0.5 text-zinc-400">
                    Pulsa <strong>"Añadir a WhatsApp"</strong> para guardar el paquete completo en tu cuenta.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "desktop" && (
            <div className="space-y-3">
              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  1
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Descarga el paquete .zip</p>
                  <p className="mt-0.5 text-zinc-400">
                    Pulsa <strong>"Descargar .zip"</strong> (o descarga stickers individuales con el botón de flecha en cada tarjeta).
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  2
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Descomprime los archivos</p>
                  <p className="mt-0.5 text-zinc-400">
                    Extrae la carpeta ZIP en tu computadora. Encontrarás tus stickers listos en formato <code>.webp</code> a 512×512 px.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  3
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Arrastra a WhatsApp Web / Desktop</p>
                  <p className="mt-0.5 text-zinc-400">
                    Abre WhatsApp en tu navegador o app de escritorio y <strong>arrastra directamente cualquier archivo .webp al chat</strong>. WhatsApp lo detectará automáticamente y te permitirá enviarlo como sticker.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-400">
                  4
                </span>
                <div className="text-xs text-zinc-300">
                  <p className="font-semibold text-white">Agrégalo a Favoritos</p>
                  <p className="mt-0.5 text-zinc-400">
                    Puedes enviarte los stickers a un chat contigo mismo y tocarlos para <strong>"Añadir a favoritos"</strong>, sincronizándolos de inmediato con tu teléfono.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pie con botón de cerrar */}
        <div className="mt-6 flex justify-end border-t border-zinc-800 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 px-5 py-2 text-xs font-semibold transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
