import { CheckCircle2, Download, Loader2, Play, UploadCloud, AlertCircle } from 'lucide-react';
import type {
  BatchQueueItem,
  DriveFolderConfig,
  ImageFileItem,
  PdfFileItem,
} from '../types/signing';
import { formatFileSize } from '../utils/pdfCoords';

interface BatchProcessorProps {
  pdfFiles: PdfFileItem[];
  imageFiles: ImageFileItem[];
  queue: BatchQueueItem[];
  isRunning: boolean;
  autoDetectEach: boolean;
  isAuthenticated: boolean;
  outputFolder: DriveFolderConfig | null;
  onToggleAutoDetectEach: (val: boolean) => void;
  onToggleSelect: (pdfId: string) => void;
  onToggleSelectAll: (selected: boolean) => void;
  onUpdateMapping: (
    pdfId: string,
    field: 'pejabatImageId' | 'anggotaImageId',
    value: string | null
  ) => void;
  onRunBatch: (saveToDrive: boolean) => void;
  onDownloadItem: (item: BatchQueueItem) => void;
  onGoToEditor: () => void;
}

export function BatchProcessor({
  pdfFiles,
  imageFiles,
  queue,
  isRunning,
  autoDetectEach,
  isAuthenticated,
  outputFolder,
  onToggleAutoDetectEach,
  onToggleSelect,
  onToggleSelectAll,
  onUpdateMapping,
  onRunBatch,
  onDownloadItem,
  onGoToEditor,
}: BatchProcessorProps) {
  const selectedCount = queue.filter((q) => q.selected).length;
  const doneCount = queue.filter((q) => q.status === 'done').length;
  const allSelected = queue.length > 0 && selectedCount === queue.length;

  const pdfMap = new Map(pdfFiles.map((p) => [p.id, p]));

  return (
    <div className="flex-1 bg-[#F4F5F7] p-6 md:p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              Pemrosesan Batch Dokumen PDF
            </h1>
            <p className="text-sm text-[#475569]">
              Terapkan posisi tanda tangan saat ini ke banyak dokumen PDF sekaligus, lalu unduh atau
              simpan ke folder output Google Drive.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onRunBatch(false)}
              disabled={isRunning || selectedCount === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
            >
              {isRunning ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Proses &amp; Unduh ({selectedCount})</span>
            </button>

            {isAuthenticated && (
              <button
                type="button"
                onClick={() => onRunBatch(true)}
                disabled={isRunning || selectedCount === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#1E3A5F] bg-white border border-[#1E3A5F] rounded-lg hover:bg-[#EFF4F9] disabled:opacity-50 transition-colors whitespace-nowrap cursor-pointer"
              >
                <UploadCloud className="w-4 h-4" aria-hidden="true" />
                <span>Simpan ke Drive</span>
              </button>
            )}
          </div>
        </div>

        {/* Batch options bar */}
        <div className="bg-white border border-[#E2E8F0] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4 text-sm">
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-[#0F172A]">
            <input
              type="checkbox"
              checked={autoDetectEach}
              onChange={(e) => onToggleAutoDetectEach(e.target.checked)}
              className="w-4 h-4 accent-[#1E3A5F] rounded"
            />
            <span>Deteksi posisi teks otomatis per dokumen (fallback ke posisi Editor)</span>
          </label>

          <div className="flex items-center gap-3 text-xs text-[#475569] tabular-nums">
            <span>{queue.length} dokumen</span>
            <span aria-hidden="true">·</span>
            <span>{doneCount} selesai</span>
            {outputFolder && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[200px]">Output: {outputFolder.name}</span>
              </>
            )}
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="bg-white border border-dashed border-[#CBD5E1] rounded-xl p-12 text-center space-y-3">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Antrean PDF masih kosong
            </h2>
            <p className="text-sm text-[#475569] max-w-md mx-auto">
              Muat folder dokumen PDF dari Google Drive atau unggah beberapa file PDF lokal di tab
              Editor terlebih dahulu.
            </p>
            <button
              type="button"
              onClick={onGoToEditor}
              className="mt-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] cursor-pointer"
            >
              Kembali ke Editor
            </button>
          </div>
        ) : (
          <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-xs font-semibold text-[#475569]">
                    <th className="py-3 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        aria-label="Pilih semua dokumen"
                        checked={allSelected}
                        onChange={(e) => onToggleSelectAll(e.target.checked)}
                        className="w-4 h-4 accent-[#1E3A5F]"
                      />
                    </th>
                    <th className="py-3 px-3">Dokumen PDF</th>
                    <th className="py-3 px-3">TTD Pejabat Penilai</th>
                    <th className="py-3 px-3">TTD Anggota Yang Dinilai</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 pl-3 pr-4 text-right">Hasil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-xs">
                  {queue.map((item) => {
                    const pdf = pdfMap.get(item.pdfId);
                    if (!pdf) return null;

                    return (
                      <tr key={item.pdfId} className="hover:bg-[#F8FAFC]/80">
                        <td className="py-2.5 pl-4 pr-2">
                          <input
                            type="checkbox"
                            aria-label={`Pilih ${pdf.name}`}
                            checked={item.selected}
                            onChange={() => onToggleSelect(item.pdfId)}
                            className="w-4 h-4 accent-[#1E3A5F]"
                          />
                        </td>
                        <td className="py-2.5 px-3 max-w-[260px]">
                          <p className="font-medium text-[#0F172A] truncate">{pdf.name}</p>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {formatFileSize(pdf.size)} · Output: {item.outputFileName}
                          </p>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            aria-label={`TTD Pejabat Penilai untuk ${pdf.name}`}
                            value={item.pejabatImageId ?? ''}
                            onChange={(e) =>
                              onUpdateMapping(
                                item.pdfId,
                                'pejabatImageId',
                                e.target.value || null
                              )
                            }
                            className="w-full min-w-[160px] px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
                          >
                            <option value="">-- Tidak dipasang --</option>
                            {imageFiles.map((img) => (
                              <option key={img.id} value={img.id}>
                                {img.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <select
                            aria-label={`TTD Anggota Yang Dinilai untuk ${pdf.name}`}
                            value={item.anggotaImageId ?? ''}
                            onChange={(e) =>
                              onUpdateMapping(
                                item.pdfId,
                                'anggotaImageId',
                                e.target.value || null
                              )
                            }
                            className="w-full min-w-[160px] px-2.5 py-1.5 text-xs bg-white border border-[#CBD5E1] rounded-md"
                          >
                            <option value="">-- Tidak dipasang --</option>
                            {imageFiles.map((img) => (
                              <option key={img.id} value={img.id}>
                                {img.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {item.status === 'processing' && (
                            <span className="inline-flex items-center gap-1.5 text-[#1E3A5F] font-medium">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              Memproses
                            </span>
                          )}
                          {item.status === 'done' && (
                            <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              {item.driveFileId ? 'Tersimpan Drive' : 'Selesai'}
                            </span>
                          )}
                          {item.status === 'error' && (
                            <span
                              className="inline-flex items-center gap-1.5 text-[#B91C1C] font-medium"
                              title={item.errorMessage}
                            >
                              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Gagal
                            </span>
                          )}
                          {(item.status === 'idle' || item.status === 'pending') && (
                            <span className="text-[#64748B]">Menunggu</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                          {item.outputBytes ? (
                            <button
                              type="button"
                              onClick={() => onDownloadItem(item)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Unduh</span>
                            </button>
                          ) : (
                            <span className="text-[#94A3B8]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
