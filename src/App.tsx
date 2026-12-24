import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Loader2, LogOut, CheckCircle2, AlertCircle, X } from 'lucide-react';
import {
  clearCachedToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import { pickDriveFolder } from './services/googlePicker';
import {
  createDriveFolder,
  downloadDriveFileBytes,
  DriveAuthError,
  getFolderMetadata,
  listPdfFilesInFolder,
  listSignatureImagesInFolder,
  uploadSignedPdfToDrive,
} from './services/googleDrive';
import type {
  ActiveTab,
  BatchQueueItem,
  DataSourceMode,
  DriveFolderConfig,
  ImageFileItem,
  PdfFileItem,
  SignaturePlacement,
  SignatureRole,
} from './types/signing';
import {
  buildSignedFileName,
  detectSignatureAnchors,
  extractDriveFolderId,
  getDefaultSignatureRects,
  matchSignatureFile,
} from './utils/pdfCoords';
import {
  embedSignaturesOnPdf,
  extractPdfTextItems,
  inspectPdf,
  readImageDimensions,
  triggerBlobDownload,
} from './utils/pdfEngine';
import { SignedOutLanding } from './components/SignedOutLanding';
import { DriveFolderPanel } from './components/DriveFolderPanel';
import { PdfPreviewStage } from './components/PdfPreviewStage';
import { BatchProcessor } from './components/BatchProcessor';
import { ApiGuideView } from './components/ApiGuideView';
import { ConfirmSaveModal } from './components/ConfirmSaveModal';

function createInitialPlacements(): Record<SignatureRole, SignaturePlacement> {
  const defaults = getDefaultSignatureRects(595.28, 841.89);
  return {
    pejabat: {
      role: 'pejabat',
      label: 'Pejabat Penilai',
      pageNumber: 1,
      rectPt: defaults.pejabat,
      opacity: 1,
      aspectRatio: 2.4,
      lockAspect: true,
      visible: true,
      selectedImageId: null,
    },
    anggota: {
      role: 'anggota',
      label: 'Anggota Yang Dinilai',
      pageNumber: 1,
      rectPt: defaults.anggota,
      opacity: 1,
      aspectRatio: 2.4,
      lockAspect: true,
      visible: true,
      selectedImageId: null,
    },
  };
}

interface PendingConfirmSave {
  kind: 'single' | 'batch';
  fileNames: string[];
}

export default function App() {
  // Auth state (strictly gated per Workspace integration guidelines)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Navigation & mode state
  const [enteredWorkspace, setEnteredWorkspace] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'local' || params.get('tab') === 'guide';
  });
  const [mode, setMode] = useState<DataSourceMode>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'local' ? 'local' : 'drive';
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('tab');
    if (t === 'batch' || t === 'guide') return t;
    return 'editor';
  });

  // Google Drive folders
  const [pdfFolderInput, setPdfFolderInput] = useState('');
  const [ttdFolderInput, setTtdFolderInput] = useState('');
  const [outputFolderInput, setOutputFolderInput] = useState('');
  const [pdfFolder, setPdfFolder] = useState<DriveFolderConfig | null>(null);
  const [ttdFolder, setTtdFolder] = useState<DriveFolderConfig | null>(null);
  const [outputFolder, setOutputFolder] = useState<DriveFolderConfig | null>(null);
  const [isLoadingFolders, setIsLoadingFolders] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Files & caches
  const [pdfFiles, setPdfFiles] = useState<PdfFileItem[]>([]);
  const [imageFiles, setImageFiles] = useState<ImageFileItem[]>([]);
  const pdfBytesCacheRef = useRef<Map<string, Uint8Array>>(new Map());
  const imageBytesCacheRef = useRef<Map<string, { bytes: Uint8Array; mimeType: string }>>(new Map());
  const [imagePreviewUrls, setImagePreviewUrls] = useState<Map<string, string>>(new Map());
  const previewUrlsRef = useRef<Map<string, string>>(new Map());

  // Editor state
  const [selectedPdfId, setSelectedPdfId] = useState<string | null>(null);
  const [currentPdfBytes, setCurrentPdfBytes] = useState<Uint8Array | null>(null);
  const [currentPdfName, setCurrentPdfName] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [pageSizes, setPageSizes] = useState<Array<{ widthPt: number; heightPt: number }>>([]);
  const [zoom, setZoom] = useState(1);
  const [isLoadingPdf, setIsLoadingPdf] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectionMessage, setDetectionMessage] = useState<string | null>(null);

  const [activeRole, setActiveRole] = useState<SignatureRole>('pejabat');
  const [placements, setPlacements] = useState<Record<SignatureRole, SignaturePlacement>>(
    createInitialPlacements
  );

  // Batch & export state
  const [batchQueue, setBatchQueue] = useState<BatchQueueItem[]>([]);
  const [autoDetectEach, setAutoDetectEach] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [isRunningBatch, setIsRunningBatch] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmSave | null>(null);

  // Global status toast
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const localPdfInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', message: string) => {
    setToast({ kind, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Revoke object URLs on unmount
  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
        setEnteredWorkspace(true);
        setMode('drive');
      },
      () => {
        setUser(null);
        setAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const handleAuthExpired = useCallback(() => {
    clearCachedToken();
    setAccessToken(null);
    setNeedsAuth(true);
    setEnteredWorkspace(false);
    setAuthNotice('Sesi Google Drive telah berakhir. Silakan masuk kembali untuk melanjutkan.');
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setNeedsAuth(false);
      setEnteredWorkspace(true);
      setMode('drive');
      setActiveTab('editor');
      showToast('success', 'Berhasil terhubung ke Google Drive.');
    } catch {
      setAuthNotice(
        'Proses masuk Google dibatalkan atau diblokir. Izinkan pop-up browser lalu coba kembali.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setNeedsAuth(true);
    setEnteredWorkspace(false);
    setPdfFolder(null);
    setTtdFolder(null);
    setOutputFolder(null);
    setPdfFiles([]);
    setImageFiles([]);
    setSelectedPdfId(null);
    setCurrentPdfBytes(null);
    setCurrentPdfName(null);
    setTotalPages(0);
    setPageSizes([]);
    setBatchQueue([]);
    pdfBytesCacheRef.current.clear();
    imageBytesCacheRef.current.clear();
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
    setImagePreviewUrls(new Map());
  };

  // Helper to fetch and cache image bytes + preview URL + dimensions
  const loadImageAsset = useCallback(
    async (
      imageId: string
    ): Promise<{ bytes: Uint8Array; mimeType: string; previewUrl: string; aspectRatio: number }> => {
      const meta = imageFiles.find((img) => img.id === imageId);
      const cached = imageBytesCacheRef.current.get(imageId);
      const existingUrl = previewUrlsRef.current.get(imageId);

      let bytes: Uint8Array;
      let mimeType: string;

      if (cached) {
        bytes = cached.bytes;
        mimeType = cached.mimeType;
      } else if (meta?.localBytes) {
        bytes = meta.localBytes;
        mimeType = meta.mimeType;
        imageBytesCacheRef.current.set(imageId, { bytes, mimeType });
      } else {
        if (!accessToken) throw new DriveAuthError();
        bytes = await downloadDriveFileBytes(accessToken, imageId);
        mimeType = meta?.mimeType || 'image/png';
        imageBytesCacheRef.current.set(imageId, { bytes, mimeType });
      }

      let previewUrl = existingUrl;
      if (!previewUrl) {
        const blob = new Blob([new Uint8Array(bytes)], { type: mimeType });
        previewUrl = URL.createObjectURL(blob);
        previewUrlsRef.current.set(imageId, previewUrl);
        setImagePreviewUrls(new Map(previewUrlsRef.current));
      }

      const dims = await readImageDimensions(bytes, mimeType);
      return { bytes, mimeType, previewUrl, aspectRatio: dims.aspectRatio };
    },
    [accessToken, imageFiles]
  );

  // Sync batch queue whenever pdfFiles, imageFiles, or Editor selections change
  useEffect(() => {
    setBatchQueue((prev) => {
      const prevMap = new Map(prev.map((q) => [q.pdfId, q]));
      return pdfFiles.map((pdf) => {
        const matchedPejabat =
          placements.pejabat.selectedImageId ??
          matchSignatureFile('pejabat', imageFiles, pdf.name)?.id ??
          null;
        const matchedAnggota =
          placements.anggota.selectedImageId ??
          matchSignatureFile('anggota', imageFiles, pdf.name)?.id ??
          null;

        const existing = prevMap.get(pdf.id);
        if (existing) {
          return {
            ...existing,
            pejabatImageId: existing.pejabatImageId ?? matchedPejabat,
            anggotaImageId: existing.anggotaImageId ?? matchedAnggota,
          };
        }

        return {
          pdfId: pdf.id,
          selected: true,
          pejabatImageId: matchedPejabat,
          anggotaImageId: matchedAnggota,
          status: 'idle',
          outputFileName: buildSignedFileName(pdf.name),
        };
      });
    });
  }, [pdfFiles, imageFiles, placements.pejabat.selectedImageId, placements.anggota.selectedImageId]);

  const handleSelectRoleImage = useCallback(
    async (role: SignatureRole, imageId: string | null) => {
      if (!imageId) {
        setPlacements((prev) => ({
          ...prev,
          [role]: { ...prev[role], selectedImageId: null },
        }));
        return;
      }

      try {
        const asset = await loadImageAsset(imageId);
        setPlacements((prev) => {
          const cur = prev[role];
          const nextHeight = Math.max(24, Math.round((cur.rectPt.width / asset.aspectRatio) * 100) / 100);
          return {
            ...prev,
            [role]: {
              ...cur,
              selectedImageId: imageId,
              aspectRatio: asset.aspectRatio,
              rectPt: {
                ...cur.rectPt,
                height: cur.lockAspect ? nextHeight : cur.rectPt.height,
              },
            },
          };
        });
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleAuthExpired();
          return;
        }
        showToast('error', err instanceof Error ? err.message : 'Gagal memuat gambar tanda tangan.');
      }
    },
    [handleAuthExpired, loadImageAsset, showToast]
  );

  const runAutoDetect = useCallback(
    async (bytes: Uint8Array, preferredPage: number, numPagesHint?: number) => {
      setIsDetecting(true);
      try {
        const info = numPagesHint ? { numPages: numPagesHint } : await inspectPdf(bytes);
        const pagesToCheck = Array.from(
          new Set([preferredPage, info.numPages, 1].filter((p) => p >= 1 && p <= info.numPages))
        );

        let foundPejabat: { rectPt: SignaturePlacement['rectPt']; matchedText: string; pageNumber: number } | undefined;
        let foundAnggota: { rectPt: SignaturePlacement['rectPt']; matchedText: string; pageNumber: number } | undefined;

        for (const p of pagesToCheck) {
          const { items, widthPt, heightPt } = await extractPdfTextItems(bytes, p);
          const result = detectSignatureAnchors(items, widthPt, heightPt, p, {
            pejabat: placements.pejabat.aspectRatio,
            anggota: placements.anggota.aspectRatio,
          });
          if (!foundPejabat && result.pejabat) foundPejabat = result.pejabat;
          if (!foundAnggota && result.anggota) foundAnggota = result.anggota;
          if (foundPejabat && foundAnggota) break;
        }

        // Build summary outside React state updater (React 19 batches updater execution)
        const parts: string[] = [];
        if (foundPejabat) parts.push(`Pejabat (hal. ${foundPejabat.pageNumber})`);
        if (foundAnggota) parts.push(`Anggota (hal. ${foundAnggota.pageNumber})`);

        setPlacements((prev) => {
          const next = { ...prev };
          if (foundPejabat) {
            next.pejabat = {
              ...next.pejabat,
              pageNumber: foundPejabat.pageNumber,
              rectPt: foundPejabat.rectPt,
              detectedFromText: foundPejabat.matchedText,
            };
          }
          if (foundAnggota) {
            next.anggota = {
              ...next.anggota,
              pageNumber: foundAnggota.pageNumber,
              rectPt: foundAnggota.rectPt,
              detectedFromText: foundAnggota.matchedText,
            };
          }
          return next;
        });

        if (parts.length > 0) {
          setDetectionMessage(`Terdeteksi: ${parts.join(' · ')}`);
          const targetPage = foundPejabat?.pageNumber ?? foundAnggota?.pageNumber ?? preferredPage;
          setCurrentPage(targetPage);
        } else {
          setDetectionMessage('Teks label belum ditemukan — geser manual.');
        }
      } catch (err) {
        setDetectionMessage('Deteksi otomatis tidak tersedia pada dokumen ini.');
        showToast('error', err instanceof Error ? err.message : 'Gagal membaca teks PDF.');
      } finally {
        setIsDetecting(false);
      }
    },
    [placements.anggota.aspectRatio, placements.pejabat.aspectRatio, showToast]
  );

  const loadPdfDocument = useCallback(
    async (pdfId: string, overrideFiles?: PdfFileItem[]) => {
      const list = overrideFiles ?? pdfFiles;
      const meta = list.find((p) => p.id === pdfId);
      if (!meta) return;

      setSelectedPdfId(pdfId);
      setIsLoadingPdf(true);
      setDetectionMessage(null);
      try {
        let bytes = pdfBytesCacheRef.current.get(pdfId);
        if (!bytes) {
          if (meta.localBytes) {
            bytes = meta.localBytes;
          } else {
            if (!accessToken) throw new DriveAuthError();
            bytes = await downloadDriveFileBytes(accessToken, pdfId);
          }
          pdfBytesCacheRef.current.set(pdfId, bytes);
        }

        const info = await inspectPdf(bytes);
        setCurrentPdfBytes(bytes);
        setCurrentPdfName(meta.name);
        setTotalPages(info.numPages);
        setPageSizes(info.pageSizes);
        setCurrentPage(1);

        const defaultPage = info.numPages;
        const size = info.pageSizes[defaultPage - 1] ?? { widthPt: 595.28, heightPt: 841.89 };
        const defaults = getDefaultSignatureRects(
          size.widthPt,
          size.heightPt,
          placements.pejabat.aspectRatio,
          placements.anggota.aspectRatio
        );
        setPlacements((prev) => ({
          pejabat: { ...prev.pejabat, pageNumber: defaultPage, rectPt: defaults.pejabat },
          anggota: { ...prev.anggota, pageNumber: defaultPage, rectPt: defaults.anggota },
        }));

        await runAutoDetect(bytes, defaultPage, info.numPages);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleAuthExpired();
          return;
        }
        showToast('error', err instanceof Error ? err.message : 'Gagal membuka file PDF.');
      } finally {
        setIsLoadingPdf(false);
      }
    },
    [
      accessToken,
      handleAuthExpired,
      pdfFiles,
      placements.anggota.aspectRatio,
      placements.pejabat.aspectRatio,
      runAutoDetect,
      showToast,
    ]
  );

  // Google Picker handler
  const handlePickFolder = async (kind: 'pdf' | 'ttd' | 'output') => {
    if (!accessToken) {
      handleAuthExpired();
      return;
    }
    const title =
      kind === 'pdf'
        ? 'Pilih Folder Dokumen PDF'
        : kind === 'ttd'
          ? 'Pilih Folder Tanda Tangan PNG'
          : 'Pilih Folder Output Hasil PDF';

    try {
      const picked = await pickDriveFolder(accessToken, title);
      if (!picked) return;
      if (kind === 'pdf') {
        setPdfFolder(picked);
        setPdfFolderInput(picked.id);
      } else if (kind === 'ttd') {
        setTtdFolder(picked);
        setTtdFolderInput(picked.id);
      } else {
        setOutputFolder(picked);
        setOutputFolderInput(picked.id);
      }
      showToast('success', `Folder terpilih: ${picked.name}`);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal membuka Google Picker.');
    }
  };

  // Load Drive folders contents
  const handleLoadDriveFolders = async () => {
    if (!accessToken) {
      handleAuthExpired();
      return;
    }
    setDriveError(null);
    const pdfId = extractDriveFolderId(pdfFolderInput);
    const ttdId = extractDriveFolderId(ttdFolderInput);
    const outId = extractDriveFolderId(outputFolderInput);

    if (!pdfId && !ttdId) {
      setDriveError('Masukkan atau pilih minimal Folder Input PDF atau Folder Tanda Tangan PNG.');
      return;
    }

    setIsLoadingFolders(true);
    try {
      let loadedPdfs: PdfFileItem[] = pdfFiles;
      let loadedImages: ImageFileItem[] = imageFiles;

      if (pdfId) {
        const meta = await getFolderMetadata(accessToken, pdfId);
        setPdfFolder(meta);
        loadedPdfs = await listPdfFilesInFolder(accessToken, pdfId);
        setPdfFiles(loadedPdfs);
      }

      if (ttdId) {
        const meta = await getFolderMetadata(accessToken, ttdId);
        setTtdFolder(meta);
        loadedImages = await listSignatureImagesInFolder(accessToken, ttdId);
        setImageFiles(loadedImages);
      }

      if (outId) {
        const meta = await getFolderMetadata(accessToken, outId);
        setOutputFolder(meta);
      }

      // Auto-suggest signature PNGs if found
      if (loadedImages.length > 0) {
        const suggestedPejabat = matchSignatureFile('pejabat', loadedImages);
        const suggestedAnggota = matchSignatureFile('anggota', loadedImages);
        if (suggestedPejabat) {
          await handleSelectRoleImage('pejabat', suggestedPejabat.id);
        }
        if (suggestedAnggota) {
          await handleSelectRoleImage('anggota', suggestedAnggota.id);
        }
      }

      if (loadedPdfs.length > 0) {
        await loadPdfDocument(loadedPdfs[0].id, loadedPdfs);
      }

      showToast(
        'success',
        `Dimuat: ${loadedPdfs.length} PDF dan ${loadedImages.length} gambar tanda tangan.`
      );
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
        return;
      }
      setDriveError(err instanceof Error ? err.message : 'Gagal membaca folder Google Drive.');
    } finally {
      setIsLoadingFolders(false);
    }
  };

  const handleCreateOutputFolder = async () => {
    if (!accessToken) {
      handleAuthExpired();
      return;
    }
    setIsLoadingFolders(true);
    try {
      const folder = await createDriveFolder(accessToken, 'Hasil_PDF_TTD');
      setOutputFolder(folder);
      setOutputFolderInput(folder.id);
      showToast('success', `Folder output dibuat: ${folder.name}`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
        return;
      }
      showToast('error', err instanceof Error ? err.message : 'Gagal membuat folder output.');
    } finally {
      setIsLoadingFolders(false);
    }
  };

  // Local uploads
  const handleUploadLocalPdfs = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const newItems: PdfFileItem[] = [];
    for (const file of Array.from(files)) {
      if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') continue;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const id = `local-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      pdfBytesCacheRef.current.set(id, bytes);
      newItems.push({
        id,
        name: file.name,
        size: file.size,
        source: 'local',
        localBytes: bytes,
      });
    }
    if (newItems.length === 0) {
      showToast('error', 'Pilih file dengan format PDF (.pdf).');
      return;
    }
    const merged = [...pdfFiles, ...newItems];
    setPdfFiles(merged);
    await loadPdfDocument(newItems[0].id, merged);
    showToast('success', `${newItems.length} dokumen PDF lokal siap diproses.`);
  };

  const handleUploadLocalImages = async (files: FileList | null, targetRole?: SignatureRole) => {
    if (!files || files.length === 0) return;
    const newItems: ImageFileItem[] = [];

    for (const file of Array.from(files)) {
      const mimeType = file.type || 'image/png';
      if (!mimeType.startsWith('image/')) continue;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const id = `local-img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const blob = new Blob([bytes], { type: mimeType });
      const previewUrl = URL.createObjectURL(blob);
      imageBytesCacheRef.current.set(id, { bytes, mimeType });
      previewUrlsRef.current.set(id, previewUrl);

      newItems.push({
        id,
        name: file.name,
        size: file.size,
        mimeType,
        source: 'local',
        previewUrl,
        localBytes: bytes,
      });
    }

    if (newItems.length === 0) {
      showToast('error', 'Pilih file gambar PNG atau JPG.');
      return;
    }

    setImagePreviewUrls(new Map(previewUrlsRef.current));
    const merged = [...imageFiles, ...newItems];
    setImageFiles(merged);

    if (targetRole) {
      await handleSelectRoleImage(targetRole, newItems[0].id);
    } else {
      const pMatch = matchSignatureFile('pejabat', newItems);
      const aMatch = matchSignatureFile('anggota', newItems);
      if (pMatch) await handleSelectRoleImage('pejabat', pMatch.id);
      if (aMatch) await handleSelectRoleImage('anggota', aMatch.id);
      if (!pMatch && !aMatch) {
        await handleSelectRoleImage(activeRole, newItems[0].id);
      }
    }

    showToast('success', `${newItems.length} gambar tanda tangan ditambahkan.`);
  };

  // Single PDF export helpers
  const buildSingleSignedBytes = async (): Promise<{ bytes: Uint8Array; fileName: string }> => {
    if (!currentPdfBytes || !currentPdfName) {
      throw new Error('Pilih dokumen PDF terlebih dahulu.');
    }

    const imageBytesMap = new Map<string, { bytes: Uint8Array; mimeType: string }>();
    const activePlacements: SignaturePlacement[] = [];

    for (const role of ['pejabat', 'anggota'] as SignatureRole[]) {
      const p = placements[role];
      if (!p.visible || !p.selectedImageId) continue;
      const asset = await loadImageAsset(p.selectedImageId);
      imageBytesMap.set(p.selectedImageId, { bytes: asset.bytes, mimeType: asset.mimeType });
      activePlacements.push(p);
    }

    const bytes = await embedSignaturesOnPdf(currentPdfBytes, activePlacements, imageBytesMap);
    return { bytes, fileName: buildSignedFileName(currentPdfName) };
  };

  const handleDownloadSignedPdf = async () => {
    setIsExporting(true);
    try {
      const { bytes, fileName } = await buildSingleSignedBytes();
      triggerBlobDownload(bytes, fileName, 'application/pdf');
      showToast('success', `Berhasil mengunduh ${fileName}`);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
        return;
      }
      showToast('error', err instanceof Error ? err.message : 'Gagal membuat PDF bertanda tangan.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleRequestSaveSingleToDrive = () => {
    if (!currentPdfName) return;
    if (!accessToken) {
      handleAuthExpired();
      return;
    }
    setPendingConfirm({
      kind: 'single',
      fileNames: [buildSignedFileName(currentPdfName)],
    });
  };

  const handleRequestSaveBatchToDrive = () => {
    if (!accessToken) {
      handleAuthExpired();
      return;
    }
    const selectedNames = batchQueue.filter((q) => q.selected).map((q) => q.outputFileName);
    if (selectedNames.length === 0) return;
    setPendingConfirm({
      kind: 'batch',
      fileNames: selectedNames,
    });
  };

  const executeBatchProcessing = async (saveToDrive: boolean) => {
    const targets = batchQueue.filter((q) => q.selected);
    if (targets.length === 0) return;

    setIsRunningBatch(true);
    let successCount = 0;

    for (const item of targets) {
      setBatchQueue((prev) =>
        prev.map((q) =>
          q.pdfId === item.pdfId ? { ...q, status: 'processing', errorMessage: undefined } : q
        )
      );

      try {
        const pdfMeta = pdfFiles.find((p) => p.id === item.pdfId);
        if (!pdfMeta) throw new Error('Metadata PDF tidak ditemukan.');

        let pdfBytes = pdfBytesCacheRef.current.get(item.pdfId);
        if (!pdfBytes) {
          if (pdfMeta.localBytes) {
            pdfBytes = pdfMeta.localBytes;
          } else {
            if (!accessToken) throw new DriveAuthError();
            pdfBytes = await downloadDriveFileBytes(accessToken, item.pdfId);
          }
          pdfBytesCacheRef.current.set(item.pdfId, pdfBytes);
        }

        const imageBytesMap = new Map<string, { bytes: Uint8Array; mimeType: string }>();
        const docPlacements: SignaturePlacement[] = [];
        const info = await inspectPdf(pdfBytes);

        // Optional auto-detection per document
        let detectedPejabat: SignaturePlacement['rectPt'] | undefined;
        let detectedPejabatPage: number | undefined;
        let detectedAnggota: SignaturePlacement['rectPt'] | undefined;
        let detectedAnggotaPage: number | undefined;

        if (autoDetectEach) {
          const checkPages = Array.from(new Set([info.numPages, 1]));
          for (const p of checkPages) {
            const { items, widthPt, heightPt } = await extractPdfTextItems(pdfBytes, p);
            const det = detectSignatureAnchors(items, widthPt, heightPt, p, {
              pejabat: placements.pejabat.aspectRatio,
              anggota: placements.anggota.aspectRatio,
            });
            if (!detectedPejabat && det.pejabat) {
              detectedPejabat = det.pejabat.rectPt;
              detectedPejabatPage = det.pejabat.pageNumber;
            }
            if (!detectedAnggota && det.anggota) {
              detectedAnggota = det.anggota.rectPt;
              detectedAnggotaPage = det.anggota.pageNumber;
            }
          }
        }

        for (const role of ['pejabat', 'anggota'] as SignatureRole[]) {
          const imageId = role === 'pejabat' ? item.pejabatImageId : item.anggotaImageId;
          if (!imageId) continue;
          const asset = await loadImageAsset(imageId);
          imageBytesMap.set(imageId, { bytes: asset.bytes, mimeType: asset.mimeType });
          const base = placements[role];
          const detRect = role === 'pejabat' ? detectedPejabat : detectedAnggota;
          const detPage = role === 'pejabat' ? detectedPejabatPage : detectedAnggotaPage;
          docPlacements.push({
            ...base,
            selectedImageId: imageId,
            visible: true,
            pageNumber: Math.min(info.numPages, detPage ?? base.pageNumber),
            rectPt: detRect ?? base.rectPt,
          });
        }

        const outBytes = await embedSignaturesOnPdf(pdfBytes, docPlacements, imageBytesMap);
        let uploadedId: string | undefined;

        if (saveToDrive) {
          if (!accessToken) throw new DriveAuthError();
          const folderId = extractDriveFolderId(outputFolderInput) ?? outputFolder?.id;
          const uploaded = await uploadSignedPdfToDrive(
            accessToken,
            item.outputFileName,
            outBytes,
            folderId ?? undefined
          );
          uploadedId = uploaded.id;
        } else {
          triggerBlobDownload(outBytes, item.outputFileName, 'application/pdf');
        }

        successCount++;
        setBatchQueue((prev) =>
          prev.map((q) =>
            q.pdfId === item.pdfId
              ? { ...q, status: 'done', outputBytes: outBytes, driveFileId: uploadedId }
              : q
          )
        );
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleAuthExpired();
          setIsRunningBatch(false);
          return;
        }
        setBatchQueue((prev) =>
          prev.map((q) =>
            q.pdfId === item.pdfId
              ? {
                  ...q,
                  status: 'error',
                  errorMessage: err instanceof Error ? err.message : 'Gagal memproses dokumen.',
                }
              : q
          )
        );
      }
    }

    setIsRunningBatch(false);
    showToast(
      'success',
      saveToDrive
        ? `${successCount} dari ${targets.length} PDF disimpan ke Google Drive.`
        : `${successCount} dari ${targets.length} PDF selesai diproses.`
    );
  };

  const handleConfirmSave = async () => {
    if (!pendingConfirm) return;
    const kind = pendingConfirm.kind;

    if (kind === 'single') {
      setIsExporting(true);
      try {
        if (!accessToken) throw new DriveAuthError();
        const { bytes, fileName } = await buildSingleSignedBytes();
        const folderId = extractDriveFolderId(outputFolderInput) ?? outputFolder?.id;
        await uploadSignedPdfToDrive(accessToken, fileName, bytes, folderId ?? undefined);
        setPendingConfirm(null);
        showToast('success', `Dokumen tersimpan ke Google Drive: ${fileName}`);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          setPendingConfirm(null);
          handleAuthExpired();
          return;
        }
        showToast('error', err instanceof Error ? err.message : 'Gagal menyimpan ke Google Drive.');
      } finally {
        setIsExporting(false);
      }
    } else {
      setPendingConfirm(null);
      await executeBatchProcessing(true);
    }
  };

  const currentPageSize = pageSizes[currentPage - 1] ?? { widthPt: 595.28, heightPt: 841.89 };

  // Auth checking spinner
  if (isCheckingAuth && !enteredWorkspace) {
    return (
      <div className="min-h-screen bg-[#F4F5F7] flex flex-col items-center justify-center gap-3 text-[#475569]">
        <Loader2 className="w-6 h-6 animate-spin text-[#1E3A5F]" />
        <p className="text-sm font-medium">Memeriksa sesi Google Drive...</p>
      </div>
    );
  }

  // Signed-out connect screen (default landing when unauthenticated)
  if (needsAuth && !enteredWorkspace) {
    return (
      <SignedOutLanding
        onSignIn={handleLogin}
        onUseLocalMode={() => {
          setMode('local');
          setActiveTab('editor');
          setEnteredWorkspace(true);
        }}
        onOpenGuide={() => {
          setMode('local');
          setActiveTab('guide');
          setEnteredWorkspace(true);
        }}
        isSigningIn={isLoggingIn}
        notice={authNotice}
      />
    );
  }

  const hasAnyImageSelected = Boolean(
    (placements.pejabat.visible && placements.pejabat.selectedImageId) ||
      (placements.anggota.visible && placements.anggota.selectedImageId)
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#0F172A] flex flex-col">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="h-14 md:h-16 bg-white border-b border-[#E2E8F0] px-4 md:px-7 flex items-center justify-between gap-4 md:gap-8 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('editor')}
          className="font-display text-base md:text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          TandaTangan PDF
        </button>

        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {(
            [
              ['editor', 'Editor'],
              ['batch', 'Batch Proses'],
              ['guide', 'Panduan API'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`h-16 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === id
                  ? 'border-[#1E3A5F] text-[#0F172A]'
                  : 'border-transparent text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          {!needsAuth && user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#475569] bg-white border border-[#CBD5E1] rounded-lg hover:bg-[#F8FAFC] hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={user.email || 'Keluar dari Google Drive'}
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="px-3.5 md:px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-lg hover:bg-[#152C4A] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLoggingIn ? 'Menghubungkan...' : 'Masuk Google'}
            </button>
          )}
        </div>
      </header>

      {/* Mobile navigation strip (avoids clipping header links on narrow screens) */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden bg-white border-b border-[#E2E8F0] px-4 grid grid-cols-3 shrink-0"
      >
        {(
          [
            ['editor', 'Editor'],
            ['batch', 'Batch Proses'],
            ['guide', 'Panduan API'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === id
                ? 'border-[#1E3A5F] text-[#0F172A]'
                : 'border-transparent text-[#475569]'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Main workspace view */}
      {activeTab === 'editor' && (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0">
          <DriveFolderPanel
            mode={mode}
            onSwitchMode={(nextMode) => {
              setMode(nextMode);
              setDriveError(null);
            }}
            isAuthenticated={!needsAuth && Boolean(accessToken)}
            pdfFolder={pdfFolder}
            ttdFolder={ttdFolder}
            outputFolder={outputFolder}
            pdfFolderInput={pdfFolderInput}
            ttdFolderInput={ttdFolderInput}
            outputFolderInput={outputFolderInput}
            onChangePdfFolderInput={setPdfFolderInput}
            onChangeTtdFolderInput={setTtdFolderInput}
            onChangeOutputFolderInput={setOutputFolderInput}
            onPickFolder={handlePickFolder}
            onLoadDriveFolders={handleLoadDriveFolders}
            onCreateOutputFolder={handleCreateOutputFolder}
            isLoadingFolders={isLoadingFolders}
            driveError={driveError}
            pdfFiles={pdfFiles}
            imageFiles={imageFiles}
            imagePreviewUrls={imagePreviewUrls}
            selectedPdfId={selectedPdfId}
            onSelectPdf={(id) => loadPdfDocument(id)}
            onUploadLocalPdfs={handleUploadLocalPdfs}
            onUploadLocalImages={handleUploadLocalImages}
            activeRole={activeRole}
            onSelectRole={setActiveRole}
            placements={placements}
            onSelectRoleImage={handleSelectRoleImage}
            onUpdatePlacement={(role, patch) =>
              setPlacements((prev) => ({
                ...prev,
                [role]: { ...prev[role], ...patch },
              }))
            }
            onDownloadSignedPdf={handleDownloadSignedPdf}
            onSaveSignedPdfToDrive={handleRequestSaveSingleToDrive}
            isExporting={isExporting}
            canExport={Boolean(currentPdfBytes && hasAnyImageSelected)}
            localPdfInputRef={localPdfInputRef}
          />

          <PdfPreviewStage
            pdfBytes={currentPdfBytes}
            pdfName={currentPdfName}
            currentPage={currentPage}
            totalPages={totalPages}
            pageWidthPt={currentPageSize.widthPt}
            pageHeightPt={currentPageSize.heightPt}
            zoom={zoom}
            isLoadingPdf={isLoadingPdf}
            isDetecting={isDetecting}
            detectionMessage={detectionMessage}
            placements={placements}
            activeRole={activeRole}
            imagePreviewUrls={imagePreviewUrls}
            onSelectRole={setActiveRole}
            onChangePage={setCurrentPage}
            onChangeZoom={setZoom}
            onUpdatePlacementRect={(role, rectPt) =>
              setPlacements((prev) => ({
                ...prev,
                [role]: { ...prev[role], rectPt, pageNumber: currentPage },
              }))
            }
            onAutoDetect={() => {
              if (currentPdfBytes) {
                runAutoDetect(currentPdfBytes, currentPage, totalPages);
              }
            }}
            onUploadLocalPdf={
              mode === 'local' ? () => localPdfInputRef.current?.click() : undefined
            }
          />
        </div>
      )}

      {activeTab === 'batch' && (
        <BatchProcessor
          pdfFiles={pdfFiles}
          imageFiles={imageFiles}
          queue={batchQueue}
          isRunning={isRunningBatch}
          autoDetectEach={autoDetectEach}
          isAuthenticated={!needsAuth && Boolean(accessToken)}
          outputFolder={outputFolder}
          onToggleAutoDetectEach={setAutoDetectEach}
          onToggleSelect={(pdfId) =>
            setBatchQueue((prev) =>
              prev.map((q) => (q.pdfId === pdfId ? { ...q, selected: !q.selected } : q))
            )
          }
          onToggleSelectAll={(selected) =>
            setBatchQueue((prev) => prev.map((q) => ({ ...q, selected })))
          }
          onUpdateMapping={(pdfId, field, value) =>
            setBatchQueue((prev) =>
              prev.map((q) => (q.pdfId === pdfId ? { ...q, [field]: value } : q))
            )
          }
          onRunBatch={(saveToDrive) => {
            if (saveToDrive) {
              handleRequestSaveBatchToDrive();
            } else {
              executeBatchProcessing(false);
            }
          }}
          onDownloadItem={(item) => {
            if (item.outputBytes) {
              triggerBlobDownload(item.outputBytes, item.outputFileName, 'application/pdf');
            }
          }}
          onGoToEditor={() => setActiveTab('editor')}
        />
      )}

      {activeTab === 'guide' && <ApiGuideView />}

      {/* Custom confirmation modal for Google Drive write operations */}
      <ConfirmSaveModal
        open={Boolean(pendingConfirm)}
        title="Konfirmasi Simpan ke Google Drive"
        destinationName={outputFolder?.name || 'My Drive (root)'}
        fileNames={pendingConfirm?.fileNames ?? []}
        isSubmitting={isExporting || isRunningBatch}
        onConfirm={handleConfirmSave}
        onCancel={() => setPendingConfirm(null)}
      />

      {/* Transient feedback banner */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-40 max-w-sm px-4 py-3 rounded-lg shadow-lg border flex items-start gap-2.5 text-sm ${
            toast.kind === 'success'
              ? 'bg-white border-[#BBF7D0] text-[#14532D]'
              : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#DC2626] mt-0.5 shrink-0" aria-hidden="true" />
          )}
          <span className="leading-snug flex-1">{toast.message}</span>
          <button
            type="button"
            aria-label="Tutup pemberitahuan"
            onClick={() => setToast(null)}
            className="text-current/60 hover:text-current cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
