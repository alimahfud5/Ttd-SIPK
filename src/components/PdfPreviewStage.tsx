import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  FileUp,
  ZoomIn,
  ZoomOut,
  Loader2,
} from 'lucide-react';
import type {
  CanvasRect,
  ResizeHandle,
  SignaturePlacement,
  SignatureRole,
} from '../types/signing';
import {
  canvasRectToPdfRect,
  clampCanvasRect,
  pdfRectToCanvasRect,
  resizeCanvasRect,
} from '../utils/pdfCoords';
import { renderPdfPageToCanvas } from '../utils/pdfEngine';

interface PdfPreviewStageProps {
  pdfBytes: Uint8Array | null;
  pdfName: string | null;
  currentPage: number;
  totalPages: number;
  pageWidthPt: number;
  pageHeightPt: number;
  zoom: number;
  isLoadingPdf: boolean;
  isDetecting: boolean;
  detectionMessage: string | null;
  placements: Record<SignatureRole, SignaturePlacement>;
  activeRole: SignatureRole;
  imagePreviewUrls: Map<string, string>;
  onSelectRole: (role: SignatureRole) => void;
  onChangePage: (page: number) => void;
  onChangeZoom: (zoom: number) => void;
  onUpdatePlacementRect: (role: SignatureRole, nextRectPt: SignaturePlacement['rectPt']) => void;
  onAutoDetect: () => void;
  onUploadLocalPdf?: () => void;
}

interface DragSession {
  role: SignatureRole;
  mode: 'move' | 'resize';
  handle?: ResizeHandle;
  startClientX: number;
  startClientY: number;
  startCanvasRect: CanvasRect;
}

const HANDLES: ResizeHandle[] = ['nw', 'ne', 'sw', 'se'];

export function PdfPreviewStage({
  pdfBytes,
  pdfName,
  currentPage,
  totalPages,
  pageWidthPt,
  pageHeightPt,
  zoom,
  isLoadingPdf,
  isDetecting,
  detectionMessage,
  placements,
  activeRole,
  imagePreviewUrls,
  onSelectRole,
  onChangePage,
  onChangeZoom,
  onUpdatePlacementRect,
  onAutoDetect,
  onUploadLocalPdf,
}: PdfPreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 595, height: 842 });
  const [renderError, setRenderError] = useState<string | null>(null);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [liveCanvasRect, setLiveCanvasRect] = useState<CanvasRect | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      const canvas = canvasRef.current;
      if (!pdfBytes || !canvas || isLoadingPdf) return;
      setRenderError(null);
      try {
        const result = await renderPdfPageToCanvas(pdfBytes, currentPage, canvas, zoom);
        if (!cancelled) {
          setCanvasSize({
            width: result.renderWidthPx,
            height: result.renderHeightPx,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : 'Gagal merender halaman PDF.');
        }
      }
    }
    render();
    return () => {
      cancelled = true;
    };
  }, [pdfBytes, currentPage, zoom, isLoadingPdf]);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLElement>,
    role: SignatureRole,
    mode: 'move' | 'resize',
    handle?: ResizeHandle
  ) => {
    e.stopPropagation();
    const placement = placements[role];
    const startCanvasRect = pdfRectToCanvasRect(
      placement.rectPt,
      pageWidthPt,
      pageHeightPt,
      canvasSize.width,
      canvasSize.height
    );

    onSelectRole(role);
    setDragSession({
      role,
      mode,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startCanvasRect,
    });
    setLiveCanvasRect(startCanvasRect);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!dragSession) return;
    const dx = e.clientX - dragSession.startClientX;
    const dy = e.clientY - dragSession.startClientY;
    const placement = placements[dragSession.role];

    const nextCanvasRect =
      dragSession.mode === 'move'
        ? clampCanvasRect(
            {
              ...dragSession.startCanvasRect,
              x: dragSession.startCanvasRect.x + dx,
              y: dragSession.startCanvasRect.y + dy,
            },
            canvasSize.width,
            canvasSize.height
          )
        : resizeCanvasRect(dragSession.startCanvasRect, dragSession.handle ?? 'se', dx, dy, {
            lockAspect: placement.lockAspect,
            aspectRatio: placement.aspectRatio,
            containerWidth: canvasSize.width,
            containerHeight: canvasSize.height,
          });

    setLiveCanvasRect(nextCanvasRect);
  };

  const handlePointerUp = () => {
    if (!dragSession || !liveCanvasRect) {
      setDragSession(null);
      setLiveCanvasRect(null);
      return;
    }
    const nextPdfRect = canvasRectToPdfRect(
      liveCanvasRect,
      pageWidthPt,
      pageHeightPt,
      canvasSize.width,
      canvasSize.height
    );
    onUpdatePlacementRect(dragSession.role, nextPdfRect);
    setDragSession(null);
    setLiveCanvasRect(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>, role: SignatureRole) => {
    const step = e.shiftKey ? 10 : 1;
    const placement = placements[role];
    let dx = 0;
    let dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = step;
    else if (e.key === 'ArrowDown') dy = -step;
    else return;

    e.preventDefault();
    const nextX = Math.max(0, Math.min(pageWidthPt - placement.rectPt.width, placement.rectPt.x + dx));
    const nextY = Math.max(0, Math.min(pageHeightPt - placement.rectPt.height, placement.rectPt.y + dy));
    onUpdatePlacementRect(role, {
      ...placement.rectPt,
      x: Math.round(nextX * 100) / 100,
      y: Math.round(nextY * 100) / 100,
    });
  };

  const activePlacement = placements[activeRole];

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-[520px] pdf-desk-grid">
      {/* Compact studio toolbar */}
      <div className="bg-white border-b border-[#E2E8F0] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onAutoDetect}
            disabled={!pdfBytes || isDetecting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#152C4A] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDetecting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Deteksi Otomatis</span>
          </button>

          {detectionMessage && (
            <span className="text-xs text-[#475569] truncate max-w-[320px]">{detectionMessage}</span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Page navigation */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangePage(currentPage - 1)}
              disabled={!pdfBytes || currentPage <= 1}
              aria-label="Halaman sebelumnya"
              className="p-1.5 rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums text-[#0F172A] min-w-[68px] text-center">
              {totalPages > 0 ? `${currentPage} / ${totalPages}` : '0 / 0'}
            </span>
            <button
              type="button"
              onClick={() => onChangePage(currentPage + 1)}
              disabled={!pdfBytes || currentPage >= totalPages}
              aria-label="Halaman berikutnya"
              className="p-1.5 rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center gap-1.5 border-l border-[#E2E8F0] pl-3">
            <button
              type="button"
              onClick={() => onChangeZoom(Math.max(0.6, Math.round((zoom - 0.15) * 100) / 100))}
              disabled={!pdfBytes || zoom <= 0.6}
              aria-label="Perkecil pratinjau"
              className="p-1.5 rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums text-[#0F172A] min-w-[44px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => onChangeZoom(Math.min(1.8, Math.round((zoom + 0.15) * 100) / 100))}
              disabled={!pdfBytes || zoom >= 1.8}
              aria-label="Perbesar pratinjau"
              className="p-1.5 rounded-md border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Canvas desk */}
      <div className="flex-1 overflow-auto p-6 md:p-8 flex flex-col items-center">
        {isLoadingPdf ? (
          <div className="w-full max-w-[595px] aspect-[1/1.414] bg-white border border-[#E2E8F0] rounded-sm shadow-sm flex flex-col items-center justify-center gap-3 text-[#475569]">
            <Loader2 className="w-6 h-6 animate-spin text-[#1E3A5F]" />
            <p className="text-sm font-medium">Memuat dokumen PDF...</p>
          </div>
        ) : !pdfBytes ? (
          <div className="w-full max-w-[560px] my-auto bg-white border border-dashed border-[#CBD5E1] rounded-xl p-10 text-center space-y-4">
            <FileUp className="w-9 h-9 mx-auto text-[#1E3A5F]" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                Belum ada dokumen PDF dipilih
              </h2>
              <p className="text-sm text-[#475569] max-w-sm mx-auto">
                Pilih file PDF dari daftar folder di panel kiri atau unggah dokumen PDF dari
                perangkat Anda untuk mulai menempatkan tanda tangan.
              </p>
            </div>
            {onUploadLocalPdf && (
              <button
                type="button"
                onClick={onUploadLocalPdf}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] transition-colors cursor-pointer"
              >
                <FileUp className="w-4 h-4" aria-hidden="true" />
                <span>Pilih Dokumen PDF</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {renderError && (
              <div
                role="alert"
                className="mb-4 px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-sm rounded-lg"
              >
                {renderError}
              </div>
            )}

            <div
              className="relative bg-white shadow-[0_6px_28px_rgba(15,23,42,0.14)] border border-[#CBD5E1] select-none shrink-0"
              style={{ width: canvasSize.width, height: canvasSize.height }}
              data-testid="pdf-preview-stage"
            >
              <canvas ref={canvasRef} className="block" />

              {/* Interactive signature overlays */}
              {(['anggota', 'pejabat'] as SignatureRole[]).map((role) => {
                const placement = placements[role];
                if (!placement.visible || placement.pageNumber !== currentPage) return null;

                const isDraggingThis = dragSession?.role === role && liveCanvasRect;
                const rect = isDraggingThis
                  ? liveCanvasRect
                  : pdfRectToCanvasRect(
                      placement.rectPt,
                      pageWidthPt,
                      pageHeightPt,
                      canvasSize.width,
                      canvasSize.height
                    );

                const isSelected = activeRole === role;
                const isPejabat = role === 'pejabat';
                const accentHex = isPejabat ? '#1E3A5F' : '#0F766E';
                const tintBg = isPejabat
                  ? 'rgba(30, 58, 95, 0.06)'
                  : 'rgba(15, 118, 110, 0.06)';
                const previewUrl = placement.selectedImageId
                  ? imagePreviewUrls.get(placement.selectedImageId)
                  : undefined;

                return (
                  <div
                    key={role}
                    role="button"
                    tabIndex={0}
                    aria-label={`Area tanda tangan ${placement.label}. Geser untuk memindah atau gunakan tombol panah.`}
                    data-testid={`sig-box-${role}`}
                    onPointerDown={(e) => handlePointerDown(e, role, 'move')}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onKeyDown={(e) => handleKeyDown(e, role)}
                    style={{
                      left: rect.x,
                      top: rect.y,
                      width: rect.width,
                      height: rect.height,
                      borderColor: accentHex,
                      backgroundColor: previewUrl ? 'transparent' : tintBg,
                    }}
                    className={`absolute border-2 border-dashed cursor-move touch-none transition-shadow focus-visible:outline-2 focus-visible:outline-offset-2 ${
                      isSelected ? 'z-20 shadow-sm' : 'z-10'
                    }`}
                  >
                    {/* Crisp role label tag */}
                    <span
                      style={{ backgroundColor: accentHex }}
                      className="absolute -top-[21px] left-[-2px] text-[10px] font-semibold tracking-tight text-white px-1.5 py-0.5 rounded-t whitespace-nowrap pointer-events-none"
                    >
                      {placement.label}
                    </span>

                    {previewUrl ? (
                      <img
                        src={previewUrl}
                        alt={`Tanda tangan ${placement.label}`}
                        draggable={false}
                        style={{ opacity: placement.opacity }}
                        className="w-full h-full object-contain pointer-events-none block"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] font-medium px-2 text-center pointer-events-none" style={{ color: accentHex }}>
                        Pilih PNG {isPejabat ? 'Pejabat' : 'Anggota'}
                      </div>
                    )}

                    {/* 4-corner resize handles */}
                    {isSelected &&
                      HANDLES.map((handle) => {
                        const posClass =
                          handle === 'nw'
                            ? '-top-1.5 -left-1.5 cursor-nw-resize'
                            : handle === 'ne'
                              ? '-top-1.5 -right-1.5 cursor-ne-resize'
                              : handle === 'sw'
                                ? '-bottom-1.5 -left-1.5 cursor-sw-resize'
                                : '-bottom-1.5 -right-1.5 cursor-se-resize';

                        return (
                          <span
                            key={handle}
                            aria-label={`Ubah ukuran ${placement.label} sudut ${handle}`}
                            onPointerDown={(e) => handlePointerDown(e, role, 'resize', handle)}
                            onPointerMove={handlePointerMove}
                            onPointerUp={handlePointerUp}
                            onPointerCancel={handlePointerUp}
                            style={{ borderColor: accentHex }}
                            className={`absolute w-3 h-3 bg-white border-2 rounded-[2px] touch-none ${posClass}`}
                          />
                        );
                      })}
                  </div>
                );
              })}
            </div>

            {/* Quiet coordinate status strip */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[#475569] tabular-nums">
              <span className="truncate max-w-[260px] font-medium text-[#0F172A]">
                {pdfName || 'Dokumen'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {Math.round(pageWidthPt)} × {Math.round(pageHeightPt)} pt
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono" data-testid="active-coords">
                {activePlacement.label}: x={activePlacement.rectPt.x.toFixed(1)}, y=
                {activePlacement.rectPt.y.toFixed(1)}, {activePlacement.rectPt.width.toFixed(1)}×
                {activePlacement.rectPt.height.toFixed(1)} pt
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
