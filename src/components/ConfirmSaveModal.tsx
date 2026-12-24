import { X, UploadCloud } from 'lucide-react';

interface ConfirmSaveModalProps {
  open: boolean;
  title: string;
  destinationName: string;
  fileNames: string[];
  isSubmitting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmSaveModal({
  open,
  title,
  destinationName,
  fileNames,
  isSubmitting,
  onConfirm,
  onCancel,
}: ConfirmSaveModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-save-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E2E8F0] rounded-xl shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <UploadCloud className="w-5 h-5 text-[#1E3A5F]" aria-hidden="true" />
            <h2 id="confirm-save-title" className="font-display text-base font-semibold text-[#0F172A]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Tutup dialog konfirmasi"
            className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-[#475569] leading-relaxed">
            Anda akan mengunggah <span className="font-semibold text-[#0F172A] tabular-nums">{fileNames.length}</span>{' '}
            dokumen PDF bertanda tangan ke folder Google Drive{' '}
            <span className="font-semibold text-[#0F172A]">{destinationName}</span>.
          </p>

          <ul className="max-h-40 overflow-y-auto border border-[#E2E8F0] rounded-lg divide-y divide-[#E2E8F0] text-xs font-mono text-[#0F172A] bg-[#F8FAFC]">
            {fileNames.map((name, idx) => (
              <li key={`${name}-${idx}`} className="px-3 py-2 truncate">
                {name}
              </li>
            ))}
          </ul>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onCancel}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan ke Drive'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
