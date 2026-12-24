import type { DriveFolderConfig } from '../types/signing';

declare global {
  interface Window {
    gapi?: {
      load: (api: string, callback: () => void) => void;
    };
    google?: {
      picker?: {
        Action: {
          PICKED: string;
          CANCEL: string;
        };
        DocsView: new (viewId?: string) => {
          setIncludeFolders: (include: boolean) => any;
          setSelectFolderEnabled: (enabled: boolean) => any;
          setMimeTypes: (mimeTypes: string) => any;
          setMode: (mode: string) => any;
        };
        DocsViewMode: {
          LIST: string;
          GRID: string;
        };
        ViewId: {
          FOLDERS: string;
          DOCS: string;
        };
        PickerBuilder: new () => {
          addView: (view: unknown) => any;
          setOAuthToken: (token: string) => any;
          setCallback: (cb: (data: any) => void) => any;
          setOrigin: (origin: string) => any;
          setTitle: (title: string) => any;
          build: () => { setVisible: (visible: boolean) => void };
        };
      };
    };
  }
}

let pickerLoadPromise: Promise<void> | null = null;

function loadGooglePickerApi(): Promise<void> {
  if (window.google?.picker) {
    return Promise.resolve();
  }
  if (pickerLoadPromise) {
    return pickerLoadPromise;
  }

  pickerLoadPromise = new Promise<void>((resolve, reject) => {
    const finishLoad = () => {
      if (!window.gapi) {
        reject(new Error('Skrip Google API gagal dimuat.'));
        return;
      }
      window.gapi.load('picker', () => {
        if (window.google?.picker) {
          resolve();
        } else {
          reject(new Error('Google Picker API tidak tersedia.'));
        }
      });
    };

    if (window.gapi) {
      finishLoad();
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://apis.google.com/js/api.js';
    script.async = true;
    script.defer = true;
    script.onload = finishLoad;
    script.onerror = () => {
      pickerLoadPromise = null;
      reject(new Error('Tidak dapat memuat Google Picker API. Pastikan koneksi internet aktif.'));
    };
    document.head.appendChild(script);
  });

  return pickerLoadPromise;
}

/**
 * Open the Google Picker UI to let the user select a Google Drive folder.
 * Uses only the OAuth token and computed ancestor origin (no developer key required).
 */
export async function pickDriveFolder(
  accessToken: string,
  title: string
): Promise<DriveFolderConfig | null> {
  await loadGooglePickerApi();

  const pickerApi = window.google?.picker;
  if (!pickerApi) {
    throw new Error('Google Picker belum siap digunakan.');
  }

  const pickerOrigin =
    window.location.ancestorOrigins && window.location.ancestorOrigins.length > 0
      ? window.location.ancestorOrigins[window.location.ancestorOrigins.length - 1]
      : window.location.origin;

  return new Promise<DriveFolderConfig | null>((resolve) => {
    const folderView = new pickerApi.DocsView(pickerApi.ViewId.FOLDERS)
      .setIncludeFolders(true)
      .setSelectFolderEnabled(true)
      .setMimeTypes('application/vnd.google-apps.folder')
      .setMode(pickerApi.DocsViewMode.LIST);

    const picker = new pickerApi.PickerBuilder()
      .addView(folderView)
      .setOAuthToken(accessToken)
      .setOrigin(pickerOrigin)
      .setTitle(title)
      .setCallback((data: any) => {
        if (data.action === pickerApi.Action.PICKED && data.docs?.[0]) {
          const doc = data.docs[0];
          resolve({
            id: doc.id,
            name: doc.name || 'Folder Google Drive',
            url: doc.url,
          });
        } else if (data.action === pickerApi.Action.CANCEL) {
          resolve(null);
        }
      })
      .build();

    picker.setVisible(true);
  });
}
