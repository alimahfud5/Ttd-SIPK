import type { DriveFolderConfig, ImageFileItem, PdfFileItem } from '../types/signing';

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3';
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3';

export class DriveAuthError extends Error {
  constructor(message = 'Sesi Google Drive berakhir. Silakan masuk kembali.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function driveFetch(url: string, accessToken: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers ?? {}),
    },
  });

  if (res.status === 401) {
    throw new DriveAuthError();
  }

  if (!res.ok) {
    let detail = `Gagal mengakses Google Drive (HTTP ${res.status}).`;
    try {
      const json = await res.json();
      if (json?.error?.message) {
        detail = json.error.message;
      }
    } catch {
      // ignore non-JSON body
    }
    throw new Error(detail);
  }

  return res;
}

export async function getFolderMetadata(
  accessToken: string,
  folderId: string
): Promise<DriveFolderConfig> {
  const safeId = encodeURIComponent(folderId.trim());
  const url = `${DRIVE_API_BASE}/files/${safeId}?fields=id,name,mimeType,webViewLink&supportsAllDrives=true`;
  const res = await driveFetch(url, accessToken);
  const data = await res.json();

  if (data.mimeType !== 'application/vnd.google-apps.folder') {
    throw new Error(`Item "${data.name || folderId}" bukan merupakan folder Google Drive.`);
  }

  return {
    id: data.id,
    name: data.name,
    url: data.webViewLink,
  };
}

export async function listPdfFilesInFolder(
  accessToken: string,
  folderId: string
): Promise<PdfFileItem[]> {
  const query = `'${folderId.replace(/'/g, "\\'")}' in parents and mimeType = 'application/pdf' and trashed = false`;
  const params = new URLSearchParams({
    q: query,
    fields: 'files(id,name,size,modifiedTime)',
    pageSize: '100',
    orderBy: 'name',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, accessToken);
  const data = await res.json();

  return (data.files ?? []).map((f: any) => ({
    id: f.id,
    name: f.name,
    size: Number(f.size ?? 0),
    modifiedTime: f.modifiedTime,
    source: 'drive' as const,
  }));
}

export async function listSignatureImagesInFolder(
  accessToken: string,
  folderId: string
): Promise<ImageFileItem[]> {
  const query = `'${folderId.replace(/'/g, "\\'")}' in parents and (mimeType = 'image/png' or mimeType = 'image/jpeg') and trashed = false`;
  const params = new URLSearchParams({
    q: query,
    fields: 'files(id,name,size,mimeType)',
    pageSize: '100',
    orderBy: 'name',
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  });

  const res = await driveFetch(`${DRIVE_API_BASE}/files?${params.toString()}`, accessToken);
  const data = await res.json();

  return (data.files ?? []).map((f: any) => ({
    id: f.id,
    name: f.name,
    size: Number(f.size ?? 0),
    mimeType: f.mimeType || 'image/png',
    source: 'drive' as const,
  }));
}

export async function downloadDriveFileBytes(
  accessToken: string,
  fileId: string
): Promise<Uint8Array> {
  const safeId = encodeURIComponent(fileId);
  const res = await driveFetch(
    `${DRIVE_API_BASE}/files/${safeId}?alt=media&supportsAllDrives=true`,
    accessToken
  );
  const buffer = await res.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function createDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderConfig> {
  const metadata: Record<string, unknown> = {
    name: folderName.trim() || 'Hasil_PDF_TTD',
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    metadata.parents = [parentId];
  }

  const res = await driveFetch(`${DRIVE_API_BASE}/files?fields=id,name,webViewLink`, accessToken, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
  const data = await res.json();
  return {
    id: data.id,
    name: data.name,
    url: data.webViewLink,
  };
}

export async function uploadSignedPdfToDrive(
  accessToken: string,
  fileName: string,
  pdfBytes: Uint8Array,
  outputFolderId?: string
): Promise<{ id: string; name: string; webViewLink?: string }> {
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: 'application/pdf',
  };
  if (outputFolderId) {
    metadata.parents = [outputFolderId];
  }

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append(
    'file',
    new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
    fileName
  );

  const res = await driveFetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,webViewLink&supportsAllDrives=true`,
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
  return await res.json();
}
