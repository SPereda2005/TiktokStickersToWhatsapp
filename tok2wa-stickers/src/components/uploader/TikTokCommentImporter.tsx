"use client";

import React, { useState } from "react";
import {
  Link2,
  Search,
  Loader2,
  Check,
  AlertTriangle,
  Info,
  Sparkles,
  Film,
  Image as ImageIcon,
  CheckCircle2,
  ExternalLink,
  Copy,
} from "lucide-react";
import {
  ExtractedTikTokSticker,
  TikTokExtractResponse,
  TikTokExtractDiagnostics,
} from "@/types/sticker";

interface TikTokCommentImporterProps {
  remainingSlots: number;
  onImportSelected: (items: ExtractedTikTokSticker[]) => Promise<void> | void;
  disabled?: boolean;
}

export const TikTokCommentImporter: React.FC<TikTokCommentImporterProps> = ({
  remainingSlots,
  onImportSelected,
  disabled = false,
}) => {
  const [url, setUrl] = useState("");
  const [maxScrolls, setMaxScrolls] = useState<number>(6);
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [results, setResults] = useState<ExtractedTikTokSticker[]>([]);
  const [diagnostics, setDiagnostics] = useState<TikTokExtractDiagnostics | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [copiedCmd, setCopiedCmd] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!trimmedUrl) return;

    setIsLoading(true);
    setError(null);
    setResults([]);
    setDiagnostics(null);
    setSelectedIds(new Set());
    setImportNotice(null);

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmedUrl, maxScrolls }),
      });

      const data: TikTokExtractResponse = await response.json();

      if (!response.ok || !data.ok) {
        setError(data.error || "No se pudo extraer stickers de este video de TikTok.");
      }

      setDiagnostics(data.diagnostics);
      const foundStickers = data.stickers || [];
      setResults(foundStickers);

      // Pre-seleccionar los que quepan en el cupo restante
      const initialSelected = new Set<string>();
      const limit = Math.min(foundStickers.length, remainingSlots);
      for (let i = 0; i < limit; i++) {
        initialSelected.add(foundStickers[i].id);
      }
      setSelectedIds(initialSelected);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error de red al conectar con el extractor."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (next.size >= remainingSlots) return prev;
        next.add(id);
      }
      return next;
    });
  };

  const selectAll = () => {
    const next = new Set<string>();
    const limit = Math.min(results.length, remainingSlots);
    for (let i = 0; i < limit; i++) {
      next.add(results[i].id);
    }
    setSelectedIds(next);
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const handleImport = async () => {
    if (selectedIds.size === 0 || remainingSlots <= 0 || isImporting) return;

    const selectedItems = results.filter((r) => selectedIds.has(r.id));
    if (selectedItems.length === 0) return;

    setIsImporting(true);
    setImportNotice(`Agregando ${selectedItems.length} sticker(s) al pack...`);

    try {
      await onImportSelected(selectedItems);
      // Quitar de la vista los stickers importados
      setResults((prev) => prev.filter((r) => !selectedIds.has(r.id)));
      setSelectedIds(new Set());
      setImportNotice(`¡${selectedItems.length} sticker(s) agregados exitosamente!`);
      setTimeout(() => setImportNotice(null), 3000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al agregar los stickers al paquete."
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleCopyCmd = () => {
    navigator.clipboard.writeText("npm run tiktok:login");
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 space-y-4 shadow-xl backdrop-blur-sm">
      {/* Cabecera del extractor */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Link2 className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">
              Extraer stickers de comentarios de TikTok
            </h3>
            <p className="text-xs text-zinc-400">
              Pega el enlace de cualquier video para escanear sus stickers
            </p>
          </div>
        </div>
      </div>

      {/* Formulario */}
      <form onSubmit={handleExtract} className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="flex-1 flex items-center rounded-xl border border-zinc-800 bg-zinc-950 px-3 focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-colors">
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://www.tiktok.com/@usuario/video/..."
              disabled={disabled || isLoading || isImporting}
              className="min-w-0 flex-1 bg-transparent py-2.5 text-xs text-zinc-100 placeholder-zinc-600 outline-none disabled:opacity-50"
            />
            {url && (
              <button
                type="button"
                onClick={() => setUrl("")}
                className="shrink-0 ml-2 rounded px-1.5 py-0.5 text-xs text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors"
              >
                Limpiar
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <select
              value={maxScrolls}
              onChange={(e) => setMaxScrolls(Number(e.target.value))}
              disabled={disabled || isLoading || isImporting}
              className="rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs text-zinc-300 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-50"
            >
              <option value={4}>Rápido (4 scrolls)</option>
              <option value={6}>Normal (6 scrolls)</option>
              <option value={10}>Profundo (10 scrolls)</option>
            </select>

            <button
              type="submit"
              disabled={disabled || isLoading || !url.trim() || isImporting}
              className="flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold px-4 py-2.5 text-xs shadow-md shadow-emerald-950/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Escaneando...</span>
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  <span>Extraer</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Diagnósticos tras escaneo */}
      {diagnostics && (
        <div className="space-y-2 pt-2 border-t border-zinc-800/60">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="rounded-lg bg-zinc-950 px-2.5 py-1 text-zinc-400 border border-zinc-800">
              Comentarios escaneados: <strong className="text-zinc-200">{diagnostics.commentsScanned}</strong>
            </span>
            <span className="rounded-lg bg-zinc-950 px-2.5 py-1 text-zinc-400 border border-zinc-800">
              Encontrados: <strong className="text-emerald-400">{results.length}</strong>
            </span>
            <span
              className={`rounded-lg px-2.5 py-1 font-medium border ${
                diagnostics.usedSavedSession
                  ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                  : "bg-zinc-950 text-zinc-500 border-zinc-800"
              }`}
            >
              {diagnostics.usedSavedSession ? "✓ Sesión TikTok activa" : "Sin sesión guardada"}
            </span>
          </div>

          {/* Advertencia de Captcha o placeholders */}
          {(diagnostics.captchaOrLoginWallDetected ||
            (results.length === 0 && diagnostics.placeholderStickersDetected > 0)) && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                <p>
                  {diagnostics.captchaOrLoginWallDetected
                    ? "TikTok detectó una solicitud anónima o presentó una verificación visual. Para obtener todos los stickers sin límites, inicia sesión una sola vez en la terminal:"
                    : `Se detectaron ${diagnostics.placeholderStickersDetected} comentarios con [Sticker], pero TikTok no expuso sus imágenes en modo público. Inicia sesión para desbloquearlos:`}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-zinc-950/80 px-3 py-1.5 font-mono text-[11px] text-emerald-400 border border-zinc-800">
                <code>npm run tiktok:login</code>
                <button
                  type="button"
                  onClick={handleCopyCmd}
                  className="flex items-center gap-1 text-zinc-400 hover:text-white"
                >
                  {copiedCmd ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCmd ? "Copiado" : "Copiar"}</span>
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}
        </div>
      )}

      {importNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{importNotice}</span>
        </div>
      )}

      {/* Galería de resultados */}
      {results.length > 0 && (
        <div className="space-y-3 pt-3 border-t border-zinc-800">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={selectAll}
                className="text-emerald-400 hover:underline font-medium"
              >
                Seleccionar todos
              </button>
              <span className="text-zinc-600">·</span>
              <button
                type="button"
                onClick={clearSelection}
                className="text-zinc-400 hover:text-zinc-200"
              >
                Limpiar selección
              </button>
            </div>

            <button
              type="button"
              disabled={selectedIds.size === 0 || remainingSlots <= 0 || isImporting}
              onClick={handleImport}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold py-2 px-4 text-xs shadow-md shadow-emerald-950/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isImporting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Importando...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Agregar seleccionados al pack ({selectedIds.size})</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {results.map((item) => {
              const isSelected = selectedIds.has(item.id);

              return (
                <div
                  key={item.id}
                  onClick={() => toggleSelect(item.id)}
                  className={`group relative flex flex-col rounded-xl border overflow-hidden cursor-pointer transition-all select-none ${
                    isSelected
                      ? "border-emerald-500 bg-emerald-500/10 shadow-md shadow-emerald-500/10"
                      : "border-zinc-800 bg-zinc-950/60 hover:border-zinc-700"
                  }`}
                >
                  <div
                    className="relative aspect-square w-full overflow-hidden flex items-center justify-center"
                    style={{
                      backgroundImage: `
                        linear-gradient(45deg, #18181b 25%, transparent 25%),
                        linear-gradient(-45deg, #18181b 25%, transparent 25%),
                        linear-gradient(45deg, transparent 75%, #18181b 75%),
                        linear-gradient(-45deg, transparent 75%, #18181b 75%)
                      `,
                      backgroundSize: "14px 14px",
                      backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0px",
                    }}
                  >
                    <img
                      src={item.previewDataUrl}
                      alt={item.commentText || "Sticker de TikTok"}
                      className="h-full w-full object-contain p-2"
                      loading="lazy"
                    />

                    {/* Badge Animado / Estático */}
                    <div className="absolute top-2 left-2 z-10">
                      {item.isAnimated ? (
                        <span className="flex items-center gap-1 rounded-md bg-purple-500/90 px-1.5 py-0.5 text-[10px] font-bold text-white shadow-sm backdrop-blur">
                          <Film className="h-3 w-3" />
                          <span>Animado</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 rounded-md bg-zinc-800/90 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300 shadow-sm backdrop-blur">
                          <ImageIcon className="h-3 w-3" />
                          <span>Estático</span>
                        </span>
                      )}
                    </div>

                    {/* Checkbox visual */}
                    <div className="absolute top-2 right-2 z-10">
                      <div
                        className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                          isSelected
                            ? "bg-emerald-500 border-emerald-400 text-zinc-950"
                            : "border-zinc-700 bg-zinc-900/80 text-transparent"
                        }`}
                      >
                        <Check className="h-3 w-3 stroke-[3]" />
                      </div>
                    </div>
                  </div>

                  {item.authorHandle && (
                    <div className="px-2 py-1 text-[11px] text-zinc-400 truncate bg-zinc-900/80 border-t border-zinc-800/60">
                      @{item.authorHandle}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tip de uso */}
      <div className="flex items-start gap-2 rounded-xl bg-zinc-950/60 p-3 border border-zinc-800/60 text-xs text-zinc-400">
        <Info className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
        <p>
          <strong>Tip:</strong> Para extraer tus propios stickers guardados de TikTok antes de la fase de DMs, comenta tus stickers favoritos en un video público tuyo y pega aquí el enlace de ese video.
        </p>
      </div>
    </div>
  );
};
