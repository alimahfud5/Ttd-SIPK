import { FolderOpen, FileSignature, Move, Upload } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  onUseLocalMode: () => void;
  onOpenGuide: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

export function SignedOutLanding({
  onSignIn,
  onUseLocalMode,
  onOpenGuide,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F172A] flex flex-col">
      <header className="h-16 bg-white border-b border-[#E2E8F0] px-6 md:px-10 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
          TandaTangan PDF
        </span>
        <nav className="hidden sm:flex items-center gap-6 text-sm font-medium text-[#475569]">
          <button
            type="button"
            onClick={onUseLocalMode}
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            File Lokal
          </button>
          <button
            type="button"
            onClick={onOpenGuide}
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Panduan API
          </button>
        </nav>
        <button
          type="button"
          onClick={onSignIn}
          disabled={isSigningIn}
          className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {isSigningIn ? 'Menghubungkan...' : 'Masuk Google'}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-sm font-medium text-[#1E3A5F]">
              Otomatisasi Dokumen PDF &amp; Google Drive
            </p>
            <h1
              className="font-display text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[1.12] tracking-tight text-[#0F172A]"
              style={{ textWrap: 'balance' }}
            >
              Tempatkan tanda tangan PNG transparan pada PDF dengan presisi.
            </h1>
            <p className="text-base leading-relaxed text-[#475569] max-w-xl">
              Hubungkan Google Drive untuk membaca folder dokumen PDF dan folder tanda tangan PNG,
              lalu posisikan tanda tangan Pejabat Penilai serta Anggota Yang Dinilai secara otomatis
              maupun manual tanpa mengubah tata letak dokumen asli.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3">
              <button
                type="button"
                className="gsi-material-button"
                onClick={onSignIn}
                disabled={isSigningIn}
              >
                <svg
                  className="gsi-material-button-icon"
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
                <span>{isSigningIn ? 'Menghubungkan ke Google...' : 'Sign in with Google'}</span>
              </button>

              <button
                type="button"
                onClick={onUseLocalMode}
                className="h-11 px-5 text-sm font-medium text-[#0F172A] bg-transparent border border-[#CBD5E1] rounded-lg hover:bg-white transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#475569]" aria-hidden="true" />
                <span>Gunakan File Lokal</span>
              </button>
            </div>

            {notice && (
              <p
                role="alert"
                className="text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-4 py-3 max-w-xl"
              >
                {notice}
              </p>
            )}

            <p className="text-xs text-[#64748B] max-w-xl leading-relaxed">
              Aplikasi ini mengakses Google Drive dan Google Picker hanya dengan izin Anda untuk
              memilih folder, membaca file PDF serta gambar PNG, dan menyimpan hasil dokumen yang
              telah ditandatangani.
            </p>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-6 md:p-7 space-y-6">
            <h2 className="font-display text-base font-semibold text-[#0F172A]">
              Alur Kerja Utama
            </h2>
            <ol className="space-y-5">
              <li className="flex items-start gap-3.5">
                <FolderOpen
                  className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    1. Pilih Folder PDF &amp; Folder TTD
                  </p>
                  <p className="text-sm text-[#475569] mt-0.5">
                    Pilih langsung lewat Google Picker atau tempelkan ID maupun URL folder Google
                    Drive Anda.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3.5">
                <Move className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    2. Deteksi &amp; Sesuaikan Posisi
                  </p>
                  <p className="text-sm text-[#475569] mt-0.5">
                    Cari area Pejabat Penilai dan Anggota Yang Dinilai secara otomatis, lalu geser
                    atau ubah ukuran PNG di atas pratinjau PDF.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3.5">
                <FileSignature
                  className="w-5 h-5 text-[#1E3A5F] mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    3. Proses Satuan atau Batch
                  </p>
                  <p className="text-sm text-[#475569] mt-0.5">
                    PNG transparan menimpa area dokumen tanpa merusak formasi asli. Unduh hasil atau
                    simpan kembali ke folder output Drive.
                  </p>
                </div>
              </li>
            </ol>

            <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
              <span>Format didukung: PDF · PNG · JPG</span>
              <button
                type="button"
                onClick={onOpenGuide}
                className="font-medium text-[#1E3A5F] hover:underline cursor-pointer"
              >
                Unduh HTML Mandiri
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
