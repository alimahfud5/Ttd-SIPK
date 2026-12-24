export type SignatureRole = 'pejabat' | 'anggota';

export type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se';

export type DataSourceMode = 'drive' | 'local';

export type ActiveTab = 'editor' | 'batch' | 'guide';

export interface DriveFolderConfig {
  id: string;
  name: string;
  url?: string;
}

export interface PdfFileItem {
  id: string;
  name: string;
  size: number;
  source: DataSourceMode;
  modifiedTime?: string;
  localBytes?: Uint8Array;
}

export interface ImageFileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  source: DataSourceMode;
  previewUrl?: string;
  localBytes?: Uint8Array;
}

/** Coordinates in PDF points (origin = bottom-left of page). */
export interface PdfRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Coordinates in CSS pixels relative to rendered canvas (origin = top-left). */
export interface CanvasRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SignaturePlacement {
  role: SignatureRole;
  label: string;
  pageNumber: number; // 1-indexed
  rectPt: PdfRect;
  opacity: number; // 0.2 .. 1.0
  aspectRatio: number; // width / height
  lockAspect: boolean;
  visible: boolean;
  detectedFromText?: string;
  selectedImageId: string | null;
}

export interface TextAnchorItem {
  text: string;
  x: number; // PDF points (bottom-left origin)
  y: number; // PDF points (bottom-left origin)
  width: number;
  height: number;
}

export interface DetectionResult {
  pejabat?: {
    rectPt: PdfRect;
    matchedText: string;
    pageNumber: number;
  };
  anggota?: {
    rectPt: PdfRect;
    matchedText: string;
    pageNumber: number;
  };
}

export type BatchJobStatus = 'idle' | 'pending' | 'processing' | 'done' | 'error';

export interface BatchQueueItem {
  pdfId: string;
  selected: boolean;
  pejabatImageId: string | null;
  anggotaImageId: string | null;
  status: BatchJobStatus;
  outputFileName: string;
  errorMessage?: string;
  outputBytes?: Uint8Array;
  driveFileId?: string;
}
