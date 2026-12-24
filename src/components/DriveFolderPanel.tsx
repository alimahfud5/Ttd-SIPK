import {
  FolderOpen,
  FolderPlus,
  RefreshCw,
  FileText,
  ImagePlus,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Download,
  UploadCloud,
  FileUp,
  Loader2,
} from 'lucide-react';
import type {
  DataSourceMode,
  DriveFolderConfig,
  ImageFileItem,
  PdfFileItem,
  SignaturePlacement,
  SignatureRole,
} from '../types/signing';
import { formatFileSize } from '../utils/pdfCoords';

interface DriveFolderPanelProps {
  mode: DataSourceMode;
  onSwitchMode: (mode: DataSourceMode) => void;
  isAuthenticated: boolean;
  // Drive folder configs
  pdfFolder: DriveFolderConfig | null;
  ttdFolder: DriveFolderConfig | null;
  outputFolder: DriveFolderConfig | null;
  pdfFolderInput: string;
  ttdFolderInput: string;
  outputFolderInput: string;
  onChangePdfFolderInput: (val: string) => void;
  onChangeTtdFolderInput: (val: string) => void;
  onChangeOutputFolderInput: (val: string) => void;
  onPickFolder: (kind: 'pdf' | 'ttd' | 'output') => void;
  onLoadDriveFolders: () => void;
  onCreateOutputFolder: () => void;
  isLoadingFolders: boolean;
  driveError: string | null;
  // Files
  pdfFiles: PdfFileItem[];
  imageFiles: ImageFileItem[];
  imagePreviewUrls: Map<string, string>;
  selectedPdfId: string | null;
  onSelectPdf: (pdfId: string) => void;
  onUploadLocalPdfs: (files: FileList | null) => void;
  onUploadLocalImages: (files: FileList | null, targetRole?: SignatureRole) => void;
  // Placements
  activeRole: SignatureRole;
  onSelectRole: (role: SignatureRole) => void;
  placements: Record<SignatureRole, SignaturePlacement>;
  onSelectRoleImage: (role: SignatureRole, imageId: string | null) => void;
  onUpdatePlacement: (role: SignatureRole, patch: Partial<SignaturePlacement>) => void;
  // Export actions
  onDownloadSignedPdf: () => void;
  onSaveSignedPdfToDrive: () => void;
  isExporting: boolean;
  canExport: boolean;
  localPdfInputRef: React.RefObject<HTMLInputElement | null>;
}

export function DriveFolderPanel({
  mode,
  onSwitchMode,
  isAuthenticated,
  pdfFolder,
  ttdFolder,
  outputFolder,
  pdfFolderInput,
  ttdFolderInput,
  outputFolderInput,
  onChangePdfFolderInput,
  onChangeTtdFolderInput,
  onChangeOutputFolderInput,
  onPickFolder,
  onLoadDriveFolders,
  onCreateOutputFolder,
  isLoadingFolders,
  driveError,
  pdfFiles,
  imageFiles,
  imagePreviewUrls,
  selectedPdfId,
  onSelectPdf,
  onUploadLocalPdfs,
  onUploadLocalImages,
  activeRole,
  onSelectRole,
  placements,
  onSelectRoleImage,
  onUpdatePlacement,
  onDownloadSignedPdf,
  onSaveSignedPdfToDrive,
  isExporting,
  canExport,
  localPdfInputRef,
}: DriveFolderPanelProps) {
  const activePlacement = placements[activeRole];

  return (
    <aside className="w-full lg:w-[372px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-[#E2E8F0] flex flex-col lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto">
      {/* Data Source Mode Switch */}
      <div className="px-5 pt-5 pb-4 border-b border-[#E2E8F0]">
        <div
          className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg"
          role="tablist"
          aria-label="Sumber dokumen"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'drive'}
            onClick={() => onSwitchMode('drive')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'drive'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Google Drive
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'local'}
            onClick={() => onSwitchMode('local')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'local'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            File Lokal
          </button>
        </div>
      </div>

      {/* Section 1: Folder Settings / Local Upload */}
      <section className="px-5 py-4 border-b border-[#E2E8F0] space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#0F172A]">
            {mode === 'drive' ? '1. Lokasi Folder Drive' : '1. Sumber Dokumen & PNG'}
          </h2>
          {mode === 'drive' && isAuthenticated && (
            <button
              type="button"
              onClick={onLoadDriveFolders}
              disabled={isLoadingFolders}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingFolders ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Muat Ulang</span>
            </button>
          )}
        </div>

        {mode === 'drive' ? (
          <div className="space-y-3">
            {/* Folder Input PDF */}
            <div className="space-y-1">
              <label htmlFor="drive-pdf-folder" className="text-xs font-medium text-[#475569]">
                Folder Input PDF
              </label>
              <div className="flex gap-2">
                <input
                  id="drive-pdf-folder"
                  type="text"
                  value={pdfFolderInput}
                  onChange={(e) => onChangePdfFolderInput(e.target.value)}
                  placeholder="ID atau URL folder PDF"
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
                <button
                  type="button"
                  onClick={() => onPickFolder('pdf')}
                  disabled={!isAuthenticated}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pilih</span>
                </button>
              </div>
              {pdfFolder && (
                <p className="text-[11px] text-[#475569] truncate">
                  Terpilih: <span className="font-medium text-[#0F172A]">{pdfFolder.name}</span>
                </p>
              )}
            </div>

            {/* Folder TTD PNG */}
            <div className="space-y-1">
              <label htmlFor="drive-ttd-folder" className="text-xs font-medium text-[#475569]">
                Folder Tanda Tangan PNG
              </label>
              <div className="flex gap-2">
                <input
                  id="drive-ttd-folder"
                  type="text"
                  value={ttdFolderInput}
                  onChange={(e) => onChangeTtdFolderInput(e.target.value)}
                  placeholder="ID atau URL folder TTD"
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
                <button
                  type="button"
                  onClick={() => onPickFolder('ttd')}
                  disabled={!isAuthenticated}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pilih</span>
                </button>
              </div>
              {ttdFolder && (
                <p className="text-[11px] text-[#475569] truncate">
                  Terpilih: <span className="font-medium text-[#0F172A]">{ttdFolder.name}</span>
                </p>
              )}
            </div>

            {/* Folder Output */}
            <div className="space-y-1">
              <label htmlFor="drive-out-folder" className="text-xs font-medium text-[#475569]">
                Folder Output Hasil PDF (Opsional)
              </label>
              <div className="flex gap-2">
                <input
                  id="drive-out-folder"
                  type="text"
                  value={outputFolderInput}
                  onChange={(e) => onChangeOutputFolderInput(e.target.value)}
                  placeholder="ID atau URL folder output"
                  className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
                />
                <button
                  type="button"
                  onClick={() => onPickFolder('output')}
                  disabled={!isAuthenticated}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pilih</span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-[#475569] truncate">
                  {outputFolder ? `Output: ${outputFolder.name}` : 'Kosong = simpan di My Drive'}
                </span>
                <button
                  type="button"
                  onClick={onCreateOutputFolder}
                  disabled={!isAuthenticated || isLoadingFolders}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderPlus className="w-3 h-3" aria-hidden="true" />
                  <span>Buat Folder Baru</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={onLoadDriveFolders}
              disabled={!isAuthenticated || isLoadingFolders}
              className="w-full py-2 px-3 text-xs font-semibold text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoadingFolders ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Membaca Folder Drive...</span>
                </>
              ) : (
                <span>Baca Daftar File dari Drive</span>
              )}
            </button>

            {driveError && (
              <p
                role="alert"
                className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
              >
                {driveError}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            <div>
              <input
                ref={localPdfInputRef}
                id="local-pdf-upload"
                type="file"
                accept="application/pdf"
                multiple
                className="sr-only"
                onChange={(e) => {
                  onUploadLocalPdfs(e.target.files);
                  e.target.value = '';
                }}
              />
              <label
                htmlFor="local-pdf-upload"
                className="w-full py-2.5 px-3 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-dashed border-[#94A3B8] rounded-lg hover:border-[#1E3A5F] hover:bg-[#EFF4F9] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileUp className="w-4 h-4 text-[#1E3A5F]" aria-hidden="true" />
                <span>Unggah Dokumen PDF (Bisa Multi-File)</span>
              </label>
            </div>
            <div>
              <input
                id="local-png-upload"
                type="file"
                accept="image/png,image/jpeg"
                multiple
                className="sr-only"
                onChange={(e) => {
                  onUploadLocalImages(e.target.files);
                  e.target.value = '';
                }}
              />
              <label
                htmlFor="local-png-upload"
                className="w-full py-2.5 px-3 text-xs font-semibold text-[#0F172A] bg-[#F8FAFC] border border-dashed border-[#94A3B8] rounded-lg hover:border-[#0F766E] hover:bg-[#F0FDFA] transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                <span>Unggah Gambar TTD PNG / JPG</span>
              </label>
            </div>
          </div>
        )}
      </section>

      {/* Section 2: PDF Document List */}
      <section className="px-5 py-4 border-b border-[#E2E8F0] space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <h2 className="font-display text-sm font-semibold text-[#0F172A]">2. Dokumen PDF</h2>
          <span className="text-[#64748B] tabular-nums">{pdfFiles.length} file</span>
        </div>

        {pdfFiles.length === 0 ? (
          <p className="text-xs text-[#64748B] py-2">
            {mode === 'drive'
              ? 'Belum ada PDF dimuat dari folder Google Drive.'
              : 'Unggah satu atau beberapa file PDF untuk mulai.'}
          </p>
        ) : (
          <ul className="max-h-40 overflow-y-auto border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0]">
            {pdfFiles.map((file) => {
              const isSelected = file.id === selectedPdfId;
              return (
                <li key={file.id}>
                  <button
                    type="button"
                    onClick={() => onSelectPdf(file.id)}
                    className={`w-full text-left px-3 py-2 flex items-center gap-2.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#EFF4F9] text-[#1E3A5F]' : 'hover:bg-[#F8FAFC] text-[#0F172A]'
                    }`}
                  >
                    <FileText
                      className={`w-4 h-4 shrink-0 ${
                        isSelected ? 'text-[#1E3A5F]' : 'text-[#64748B]'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{file.name}</p>
                      <p className="text-[11px] text-[#64748B] tabular-nums">
                        {formatFileSize(file.size)}
                      </p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Section 3: Signature Mapping & Placement Controls */}
      <section className="px-5 py-4 border-b border-[#E2E8F0] space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#0F172A]">
            3. Tanda Tangan &amp; Posisi
          </h2>
          <span className="text-xs text-[#64748B] tabular-nums">{imageFiles.length} PNG</span>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-lg">
          {(['pejabat', 'anggota'] as SignatureRole[]).map((role) => {
            const p = placements[role];
            const isSelected = activeRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => onSelectRole(role)}
                className={`px-2 py-1.5 text-xs font-semibold rounded-md transition-colors truncate cursor-pointer ${
                  isSelected
                    ? role === 'pejabat'
                      ? 'bg-[#1E3A5F] text-white'
                      : 'bg-[#0F766E] text-white'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {p.role === 'pejabat' ? 'Pejabat Penilai' : 'Anggota Dinilai'}
              </button>
            );
          })}
        </div>

        {/* Active Role PNG Picker */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor={`sig-select-${activeRole}`} className="text-xs font-medium text-[#475569]">
              Gambar {activePlacement.label}
            </label>
            <button
              type="button"
              onClick={() => onUpdatePlacement(activeRole, { visible: !activePlacement.visible })}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              {activePlacement.visible ? (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tampil</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sembunyi</span>
                </>
              )}
            </button>
          </div>

          <select
            id={`sig-select-${activeRole}`}
            value={activePlacement.selectedImageId ?? ''}
            onChange={(e) => onSelectRoleImage(activeRole, e.target.value || null)}
            className="w-full px-3 py-2 text-xs bg-[#F8FAFC] border border-[#CBD5E1] rounded-lg focus:outline-none focus:border-[#1E3A5F]"
          >
            <option value="">-- Pilih file PNG tanda tangan --</option>
            {imageFiles.map((img) => (
              <option key={img.id} value={img.id}>
                {img.name}
              </option>
            ))}
          </select>

          {activePlacement.selectedImageId && imagePreviewUrls.get(activePlacement.selectedImageId) && (
            <div className="h-14 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC] p-1.5 flex items-center justify-center">
              <img
                src={imagePreviewUrls.get(activePlacement.selectedImageId)}
                alt={`Pratinjau ${activePlacement.label}`}
                className="max-h-full max-w-full object-contain"
              />
            </div>
          )}

          {mode === 'local' && (
            <div>
              <input
                id={`direct-sig-upload-${activeRole}`}
                type="file"
                accept="image/png,image/jpeg"
                className="sr-only"
                onChange={(e) => {
                  onUploadLocalImages(e.target.files, activeRole);
                  e.target.value = '';
                }}
              />
              <label
                htmlFor={`direct-sig-upload-${activeRole}`}
                className="inline-block text-[11px] font-medium text-[#1E3A5F] hover:underline cursor-pointer"
              >
                + Ganti langsung dengan file PNG lokal
              </label>
            </div>
          )}
        </div>

        {/* Opacity & Aspect Ratio */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="sig-opacity" className="text-[#475569]">
              Transparansi (Opasitas)
            </label>
            <span className="font-mono tabular-nums text-[#0F172A]">
              {Math.round(activePlacement.opacity * 100)}%
            </span>
          </div>
          <input
            id="sig-opacity"
            type="range"
            min={0.2}
            max={1}
            step={0.05}
            value={activePlacement.opacity}
            onChange={(e) =>
              onUpdatePlacement(activeRole, { opacity: parseFloat(e.target.value) })
            }
            className="w-full accent-[#1E3A5F]"
          />

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() =>
                onUpdatePlacement(activeRole, { lockAspect: !activePlacement.lockAspect })
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
            >
              {activePlacement.lockAspect ? (
                <Lock className="w-3.5 h-3.5 text-[#1E3A5F]" aria-hidden="true" />
              ) : (
                <Unlock className="w-3.5 h-3.5 text-[#64748B]" aria-hidden="true" />
              )}
              <span>
                {activePlacement.lockAspect ? 'Rasio Dikunci' : 'Rasio Bebas'}
              </span>
            </button>

            <span className="text-[11px] text-[#64748B] font-mono tabular-nums">
              Hal. {activePlacement.pageNumber}
            </span>
          </div>

          {/* Numeric Coordinate Inputs */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            {(
              [
                ['x', 'X (pt)'],
                ['y', 'Y (pt)'],
                ['width', 'Lebar (pt)'],
                ['height', 'Tinggi (pt)'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-0.5">
                <label htmlFor={`coord-${key}`} className="text-[11px] text-[#64748B]">
                  {label}
                </label>
                <input
                  id={`coord-${key}`}
                  type="number"
                  step={1}
                  value={Math.round(activePlacement.rectPt[key])}
                  onChange={(e) => {
                    const num = parseFloat(e.target.value);
                    if (!Number.isFinite(num)) return;
                    onUpdatePlacement(activeRole, {
                      rectPt: {
                        ...activePlacement.rectPt,
                        [key]: Math.max(key === 'width' || key === 'height' ? 20 : 0, num),
                      },
                    });
                  }}
                  className="w-full px-2.5 py-1.5 text-xs font-mono tabular-nums bg-[#F8FAFC] border border-[#CBD5E1] rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Export Actions */}
      <section className="px-5 py-4 space-y-2.5 mt-auto">
        <button
          type="button"
          onClick={onDownloadSignedPdf}
          disabled={!canExport || isExporting}
          className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {isExporting ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="w-4 h-4" aria-hidden="true" />
          )}
          <span>Unduh PDF Bertanda Tangan</span>
        </button>

        {isAuthenticated && (
          <button
            type="button"
            onClick={onSaveSignedPdfToDrive}
            disabled={!canExport || isExporting}
            className="w-full py-2 px-4 text-xs font-semibold text-[#1E3A5F] bg-white border border-[#1E3A5F] rounded-lg hover:bg-[#EFF4F9] disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" aria-hidden="true" />
            <span>Simpan ke Folder Output Drive</span>
          </button>
        )}
      </section>
    </aside>
  );
}
