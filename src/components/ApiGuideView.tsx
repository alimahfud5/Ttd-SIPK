import { useMemo, useState } from 'react';
import { Check, Copy, Download, ExternalLink } from 'lucide-react';
import { generateStandaloneHtml } from '../utils/standaloneHtmlTemplate';
import { triggerBlobDownload } from '../utils/pdfEngine';

export function ApiGuideView() {
  const [copied, setCopied] = useState(false);
  const htmlCode = useMemo(() => generateStandaloneHtml(), []);

  const handleDownloadHtml = () => {
    const encoder = new TextEncoder();
    triggerBlobDownload(encoder.encode(htmlCode), 'otomatis-ttd-pdf.html', 'text/html;charset=utf-8');
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(htmlCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex-1 bg-[#F4F5F7] p-6 md:p-8 overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              Panduan Google Drive API &amp; Kode HTML Mandiri
            </h1>
            <p className="text-sm text-[#475569]">
              Langkah singkat konfigurasi Client ID &amp; API Key serta file HTML tunggal siap
              pakai (CDN <span className="font-mono">pdf-lib</span>,{' '}
              <span className="font-mono">pdfjs-dist</span>, Drive &amp; Picker API).
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Unduh HTML Mandiri</span>
          </button>
        </div>

        {/* Configuration guide */}
        <section className="bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Petunjuk Konfigurasi Google Drive API &amp; Google Picker
          </h2>
          <ol className="space-y-3 text-sm text-[#475569] list-decimal list-inside leading-relaxed">
            <li>
              Buka <span className="font-medium text-[#0F172A]">Google Cloud Console</span>, buat
              atau pilih project, lalu aktifkan{' '}
              <span className="font-medium text-[#0F172A]">Google Drive API</span> dan{' '}
              <span className="font-medium text-[#0F172A]">Google Picker API</span> pada menu{' '}
              <span className="font-mono text-xs bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                APIs &amp; Services &gt; Library
              </span>
              .
            </li>
            <li>
              Atur <span className="font-medium text-[#0F172A]">OAuth Consent Screen</span> (pilih
              External atau Internal) lalu tambahkan scope:{' '}
              <code className="text-xs font-mono bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                drive.file
              </code>
              ,{' '}
              <code className="text-xs font-mono bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                drive.readonly
              </code>
              , dan{' '}
              <code className="text-xs font-mono bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                drive.metadata.readonly
              </code>
              .
            </li>
            <li>
              Pada menu <span className="font-medium text-[#0F172A]">Credentials</span>, buat{' '}
              <span className="font-medium text-[#0F172A]">OAuth 2.0 Client ID</span> (tipe Web
              application) dan tambahkan origin Anda di{' '}
              <span className="font-medium text-[#0F172A]">Authorized JavaScript origins</span>{' '}
              (contoh: <code className="text-xs font-mono">http://localhost:5500</code> atau domain
              HTTPS Anda).
            </li>
            <li>
              Buat <span className="font-medium text-[#0F172A]">API Key</span> dan batasi agar
              hanya dapat digunakan untuk Google Drive API dan Google Picker API dari HTTP referrer
              domain Anda.
            </li>
            <li>
              Jalankan file{' '}
              <code className="text-xs font-mono bg-[#F1F5F9] px-1.5 py-0.5 rounded">
                otomatis-ttd-pdf.html
              </code>{' '}
              melalui local web server (mis. VS Code Live Server atau{' '}
              <code className="text-xs font-mono">npx serve</code>)—jangan dibuka lewat{' '}
              <code className="text-xs font-mono">file://</code> agar OAuth dan Google Picker dapat
              berjalan normal.
            </li>
          </ol>

          <div className="pt-2 flex flex-wrap gap-4 text-xs">
            <a
              href="https://console.cloud.google.com/apis/library"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] hover:underline"
            >
              <span>Buka Google Cloud Console</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
            <a
              href="https://pdf-lib.js.org/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] hover:underline"
            >
              <span>Dokumentasi pdf-lib</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* Single-file HTML code viewer */}
        <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#0F172A]">
                Kode Lengkap Satu File HTML
              </h2>
              <p className="text-xs text-[#64748B]">
                otomatis-ttd-pdf.html · CSS &amp; JavaScript internal + CDN
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD5E1] rounded-md hover:bg-[#F8FAFC] cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin Kode</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 bg-[#0F172A] text-[#E2E8F0] text-xs font-mono leading-relaxed overflow-auto max-h-[420px]">
            <code>{htmlCode}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
