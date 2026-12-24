import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { SignaturePlacement, TextAnchorItem } from '../types/signing';

// Point pdfjs-dist at the Vite-bundled worker asset so rendering works offline and without CDN failures.
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface LoadedPdfInfo {
  numPages: number;
  pageSizes: Array<{ widthPt: number; heightPt: number }>;
}

/**
 * Safely clone bytes into a dedicated ArrayBuffer before passing to pdf.js or Blob
 * (pdf.js transfers/detaches the underlying ArrayBuffer).
 */
function cloneBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(new ArrayBuffer(bytes.byteLength));
  copy.set(bytes);
  return copy;
}

export async function inspectPdf(pdfBytes: Uint8Array): Promise<LoadedPdfInfo> {
  const loadingTask = pdfjsLib.getDocument({ data: cloneBytes(pdfBytes) });
  const doc = await loadingTask.promise;
  try {
    const pageSizes: Array<{ widthPt: number; heightPt: number }> = [];
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const vp = page.getViewport({ scale: 1 });
      pageSizes.push({ widthPt: vp.width, heightPt: vp.height });
    }
    return { numPages: doc.numPages, pageSizes };
  } finally {
    await loadingTask.destroy();
  }
}

export async function renderPdfPageToCanvas(
  pdfBytes: Uint8Array,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number
): Promise<{ widthPt: number; heightPt: number; renderWidthPx: number; renderHeightPx: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: cloneBytes(pdfBytes) });
  const doc = await loadingTask.promise;
  try {
    const safePage = Math.max(1, Math.min(pageNumber, doc.numPages));
    const page = await doc.getPage(safePage);
    const baseViewport = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale });
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context tidak tersedia.');
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    await page.render({
      canvasContext: ctx,
      viewport,
      canvas,
    }).promise;

    return {
      widthPt: baseViewport.width,
      heightPt: baseViewport.height,
      renderWidthPx: Math.floor(viewport.width),
      renderHeightPx: Math.floor(viewport.height),
    };
  } finally {
    await loadingTask.destroy();
  }
}

export async function extractPdfTextItems(
  pdfBytes: Uint8Array,
  pageNumber: number
): Promise<{ items: TextAnchorItem[]; widthPt: number; heightPt: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: cloneBytes(pdfBytes) });
  const doc = await loadingTask.promise;
  try {
    const safePage = Math.max(1, Math.min(pageNumber, doc.numPages));
    const page = await doc.getPage(safePage);
    const vp = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();

    const items: TextAnchorItem[] = [];
    for (const raw of textContent.items) {
      if ('str' in raw && typeof raw.str === 'string' && raw.str.trim()) {
        const tx = raw.transform;
        items.push({
          text: raw.str,
          x: tx[4],
          y: tx[5],
          width: raw.width || raw.str.length * 5,
          height: raw.height || Math.abs(tx[3]) || 10,
        });
      }
    }

    return { items, widthPt: vp.width, heightPt: vp.height };
  } finally {
    await loadingTask.destroy();
  }
}

export async function readImageDimensions(bytes: Uint8Array, mimeType: string): Promise<{ width: number; height: number; aspectRatio: number }> {
  const blob = new Blob([cloneBytes(bytes)], { type: mimeType || 'image/png' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(url);
    const width = img.naturalWidth || 300;
    const height = img.naturalHeight || 120;
    return { width, height, aspectRatio: width / Math.max(1, height) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar tanda tangan.'));
    img.src = src;
  });
}

/**
 * Convert non-PNG image bytes (e.g. WebP/JPEG) to lossless PNG bytes preserving alpha if present.
 */
async function ensurePngBytes(bytes: Uint8Array, mimeType: string): Promise<Uint8Array> {
  if (mimeType === 'image/png' || isPngHeader(bytes)) {
    return bytes;
  }
  const blob = new Blob([cloneBytes(bytes)], { type: mimeType || 'image/jpeg' });
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadHtmlImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 300;
    canvas.height = img.naturalHeight || 120;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak tersedia untuk konversi PNG.');
    ctx.drawImage(img, 0, 0);
    const pngBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!pngBlob) throw new Error('Gagal mengonversi gambar ke PNG.');
    return new Uint8Array(await pngBlob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

function isPngHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

/**
 * Overlay transparent PNG signatures onto an existing PDF without altering its original layout/form.
 */
export async function embedSignaturesOnPdf(
  pdfBytes: Uint8Array,
  placements: SignaturePlacement[],
  imageBytesMap: Map<string, { bytes: Uint8Array; mimeType: string }>
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.load(cloneBytes(pdfBytes), { ignoreEncryption: true });
  const pages = pdfDoc.getPages();
  const embeddedCache = new Map<string, Awaited<ReturnType<typeof pdfDoc.embedPng>>>();

  for (const placement of placements) {
    if (!placement.visible || !placement.selectedImageId) continue;
    const imageEntry = imageBytesMap.get(placement.selectedImageId);
    if (!imageEntry) continue;

    const pageIndex = Math.max(0, Math.min(placement.pageNumber - 1, pages.length - 1));
    const page = pages[pageIndex];

    let embedded = embeddedCache.get(placement.selectedImageId);
    if (!embedded) {
      const pngBytes = await ensurePngBytes(imageEntry.bytes, imageEntry.mimeType);
      embedded = await pdfDoc.embedPng(pngBytes);
      embeddedCache.set(placement.selectedImageId, embedded);
    }

    page.drawImage(embedded, {
      x: placement.rectPt.x,
      y: placement.rectPt.y,
      width: placement.rectPt.width,
      height: placement.rectPt.height,
      opacity: Math.max(0.05, Math.min(1, placement.opacity)),
    });
  }

  return await pdfDoc.save();
}

export function triggerBlobDownload(bytes: Uint8Array, fileName: string, mimeType = 'application/pdf'): void {
  const blob = new Blob([cloneBytes(bytes)], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
