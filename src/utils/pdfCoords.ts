import type {
  CanvasRect,
  DetectionResult,
  ImageFileItem,
  PdfRect,
  ResizeHandle,
  SignatureRole,
  TextAnchorItem,
} from '../types/signing';

/**
 * Extract a Google Drive Folder ID from a raw ID or various Drive URL formats.
 */
export function extractDriveFolderId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Match /folders/<id>
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]{10,})/);
  if (folderMatch) return folderMatch[1];

  // Match ?id=<id> or &id=<id>
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (idParamMatch) return idParamMatch[1];

  // Raw Drive ID (alphanumeric, hyphen, underscore, typically 15-50 chars)
  if (/^[a-zA-Z0-9_-]{10,100}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Convert a DOM canvas rectangle (top-left origin, px) to PDF rectangle (bottom-left origin, pt).
 */
export function canvasRectToPdfRect(
  rect: CanvasRect,
  pageWidthPt: number,
  pageHeightPt: number,
  canvasWidthPx: number,
  canvasHeightPx: number
): PdfRect {
  const scaleX = pageWidthPt / canvasWidthPx;
  const scaleY = pageHeightPt / canvasHeightPx;

  const width = rect.width * scaleX;
  const height = rect.height * scaleY;
  const x = rect.x * scaleX;
  const y = pageHeightPt - (rect.y + rect.height) * scaleY;

  return {
    x: round2(x),
    y: round2(y),
    width: round2(width),
    height: round2(height),
  };
}

/**
 * Convert a PDF rectangle (bottom-left origin, pt) to DOM canvas rectangle (top-left origin, px).
 */
export function pdfRectToCanvasRect(
  rect: PdfRect,
  pageWidthPt: number,
  pageHeightPt: number,
  canvasWidthPx: number,
  canvasHeightPx: number
): CanvasRect {
  const scaleX = canvasWidthPx / pageWidthPt;
  const scaleY = canvasHeightPx / pageHeightPt;

  return {
    x: rect.x * scaleX,
    y: (pageHeightPt - (rect.y + rect.height)) * scaleY,
    width: rect.width * scaleX,
    height: rect.height * scaleY,
  };
}

/**
 * Clamp a rectangle so it remains completely within container bounds.
 */
export function clampCanvasRect(
  rect: CanvasRect,
  containerWidth: number,
  containerHeight: number,
  minWidth = 36,
  minHeight = 20
): CanvasRect {
  const width = Math.max(minWidth, Math.min(rect.width, containerWidth));
  const height = Math.max(minHeight, Math.min(rect.height, containerHeight));
  const x = Math.max(0, Math.min(rect.x, containerWidth - width));
  const y = Math.max(0, Math.min(rect.y, containerHeight - height));
  return { x, y, width, height };
}

/**
 * Compute a new canvas rectangle when dragging one of the 4 corner resize handles.
 */
export function resizeCanvasRect(
  startRect: CanvasRect,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  options: {
    lockAspect: boolean;
    aspectRatio: number;
    containerWidth: number;
    containerHeight: number;
    minWidth?: number;
    minHeight?: number;
  }
): CanvasRect {
  const minW = options.minWidth ?? 40;
  const minH = options.minHeight ?? 20;
  const ratio = options.aspectRatio > 0 ? options.aspectRatio : startRect.width / Math.max(1, startRect.height);

  let nextX = startRect.x;
  let nextY = startRect.y;
  let nextW = startRect.width;
  let nextH = startRect.height;

  const right = startRect.x + startRect.width;
  const bottom = startRect.y + startRect.height;

  if (handle.includes('e')) {
    nextW = startRect.width + dx;
  } else {
    nextW = startRect.width - dx;
  }

  if (handle.includes('s')) {
    nextH = startRect.height + dy;
  } else {
    nextH = startRect.height - dy;
  }

  if (options.lockAspect) {
    // Drive size from the dominant pointer delta axis relative to ratio
    if (Math.abs(dx) >= Math.abs(dy) * ratio) {
      nextW = Math.max(minW, nextW);
      nextH = nextW / ratio;
    } else {
      nextH = Math.max(minH, nextH);
      nextW = nextH * ratio;
    }

    // Clamp proportionally so box never leaves container
    const maxW = handle.includes('e') ? options.containerWidth - startRect.x : right;
    const maxH = handle.includes('s') ? options.containerHeight - startRect.y : bottom;

    if (nextW > maxW) {
      nextW = maxW;
      nextH = nextW / ratio;
    }
    if (nextH > maxH) {
      nextH = maxH;
      nextW = nextH * ratio;
    }
  } else {
    const maxW = handle.includes('e') ? options.containerWidth - startRect.x : right;
    const maxH = handle.includes('s') ? options.containerHeight - startRect.y : bottom;
    nextW = Math.max(minW, Math.min(nextW, maxW));
    nextH = Math.max(minH, Math.min(nextH, maxH));
  }

  if (handle.includes('w')) {
    nextX = right - nextW;
  }
  if (handle.includes('n')) {
    nextY = bottom - nextH;
  }

  return clampCanvasRect(
    { x: nextX, y: nextY, width: nextW, height: nextH },
    options.containerWidth,
    options.containerHeight,
    minW,
    minH
  );
}

/**
 * Default signature box coordinates in PDF points (two-column formal Indonesian layout).
 */
export function getDefaultSignatureRects(
  pageWidthPt: number,
  pageHeightPt: number,
  pejabatAspect = 2.4,
  anggotaAspect = 2.4
): { pejabat: PdfRect; anggota: PdfRect } {
  const sigWidth = Math.min(155, pageWidthPt * 0.26);
  const pejabatHeight = round2(sigWidth / Math.max(0.8, pejabatAspect));
  const anggotaHeight = round2(sigWidth / Math.max(0.8, anggotaAspect));
  const baselineY = Math.max(60, pageHeightPt * 0.14);

  return {
    anggota: {
      x: round2(pageWidthPt * 0.13),
      y: round2(baselineY),
      width: round2(sigWidth),
      height: anggotaHeight,
    },
    pejabat: {
      x: round2(pageWidthPt * 0.61),
      y: round2(baselineY),
      width: round2(sigWidth),
      height: pejabatHeight,
    },
  };
}

/**
 * Group raw PDF text items that share roughly the same vertical line so phrases
 * like "Pejabat Penilai" or "Anggota Yang Dinilai" split across runs can be matched reliably.
 */
function buildTextLines(items: TextAnchorItem[], yTolerance = 4): TextAnchorItem[] {
  const sorted = [...items]
    .filter((item) => item.text.trim().length > 0)
    .sort((a, b) => (Math.abs(a.y - b.y) > yTolerance ? b.y - a.y : a.x - b.x));

  const lines: TextAnchorItem[] = [];
  for (const item of sorted) {
    // Check if there is an existing line on the same row and horizontally close
    const match = lines.find(
      (line) =>
        Math.abs(line.y - item.y) <= yTolerance &&
        item.x >= line.x + line.width - 6 &&
        item.x - (line.x + line.width) < 28
    );
    if (match) {
      const gap = item.x - (match.x + match.width) > 2 ? ' ' : '';
      match.text = `${match.text}${gap}${item.text.trim()}`;
      match.width = item.x + item.width - match.x;
      match.height = Math.max(match.height, item.height);
    } else {
      lines.push({ ...item, text: item.text.trim() });
    }
  }
  return lines;
}

/**
 * Detect signature anchor zones for "Pejabat Penilai" and "Anggota Yang Dinilai"
 * using PDF text items. Each signature box is placed just above the detected area
 * (allowing PNG transparency to overlap text/lines cleanly).
 */
export function detectSignatureAnchors(
  rawItems: TextAnchorItem[],
  pageWidthPt: number,
  pageHeightPt: number,
  pageNumber: number,
  aspectRatios: { pejabat?: number; anggota?: number } = {}
): DetectionResult {
  const lines = buildTextLines(rawItems);
  const sigWidth = Math.min(155, pageWidthPt * 0.26);
  const pejabatH = round2(sigWidth / Math.max(0.8, aspectRatios.pejabat ?? 2.4));
  const anggotaH = round2(sigWidth / Math.max(0.8, aspectRatios.anggota ?? 2.4));

  const result: DetectionResult = {};

  const isPejabatLabel = (lower: string) => {
    if (lower.includes('atasan pejabat penilai')) return false;
    return (
      lower.includes('pejabat penilai') ||
      lower.includes('penilai kinerja') ||
      lower.includes('yang menilai')
    );
  };

  const isAnggotaLabel = (lower: string) => {
    return (
      lower.includes('anggota yang dinilai') ||
      lower.includes('pegawai yang dinilai') ||
      lower.includes('pns yang dinilai') ||
      lower.includes('personel yang dinilai') ||
      lower.includes('yang dinilai')
    );
  };

  // Search from bottom of page upward since signature blocks live near the bottom
  const bottomFirst = [...lines].sort((a, b) => a.y - b.y);

  for (const line of bottomFirst) {
    const lower = line.text.toLowerCase();

    if (!result.anggota && isAnggotaLabel(lower)) {
      const centerX = line.x + line.width / 2;
      const boxX = clampNum(centerX - sigWidth / 2, 12, pageWidthPt - sigWidth - 12);
      // Place directly above the label area (leaving subtle room for signature ink over space)
      const boxY = clampNum(line.y - anggotaH - 8, 24, pageHeightPt - anggotaH - 12);
      result.anggota = {
        rectPt: {
          x: round2(boxX),
          y: round2(boxY),
          width: round2(sigWidth),
          height: anggotaH,
        },
        matchedText: line.text,
        pageNumber,
      };
    } else if (!result.pejabat && isPejabatLabel(lower)) {
      const centerX = line.x + line.width / 2;
      const boxX = clampNum(centerX - sigWidth / 2, 12, pageWidthPt - sigWidth - 12);
      const boxY = clampNum(line.y - pejabatH - 8, 24, pageHeightPt - pejabatH - 12);
      result.pejabat = {
        rectPt: {
          x: round2(boxX),
          y: round2(boxY),
          width: round2(sigWidth),
          height: pejabatH,
        },
        matchedText: line.text,
        pageNumber,
      };
    }
  }

  return result;
}

/**
 * Suggest the best matching signature image from a folder based on role keywords
 * and optional tokens from the PDF filename.
 */
export function matchSignatureFile(
  role: SignatureRole,
  images: ImageFileItem[],
  pdfName = ''
): ImageFileItem | null {
  if (images.length === 0) return null;

  const roleKeywords =
    role === 'pejabat'
      ? ['pejabat', 'penilai', 'atasan', 'kapolsek', 'pimpinan', 'ttd_pejabat']
      : ['anggota', 'dinilai', 'pegawai', 'personel', 'pns', 'ttd_anggota'];

  const pdfTokens = pdfName
    .toLowerCase()
    .replace(/\.pdf$/i, '')
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);

  let best: { img: ImageFileItem; score: number } | null = null;

  for (const img of images) {
    const lower = img.name.toLowerCase();
    let score = 0;

    for (const kw of roleKeywords) {
      if (lower.includes(kw)) score += 10;
    }

    for (const token of pdfTokens) {
      if (lower.includes(token)) score += 4;
    }

    if (score > 0 && (!best || score > best.score)) {
      best = { img, score };
    }
  }

  return best ? best.img : null;
}

export function buildSignedFileName(originalName: string): string {
  const clean = originalName.trim() || 'dokumen.pdf';
  if (/\.pdf$/i.test(clean)) {
    return clean.replace(/\.pdf$/i, '_TTD.pdf');
  }
  return `${clean}_TTD.pdf`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clampNum(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}
