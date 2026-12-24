import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const DRIVE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
] as const;

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
});

let isSigningIn = false;
// Keep access token strictly in memory (never in localStorage or sessionStorage).
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string }> => {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Token akses Google Drive tidak diperoleh. Silakan coba masuk kembali.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const clearCachedToken = (): void => {
  cachedAccessToken = null;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

export function getAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Domain "${hostname}" belum diizinkan untuk login Google. Tambahkan domain tersebut di Firebase Console (Authentication → Settings → Authorized domains) dan di Google Cloud Console (OAuth Client ID → Authorized JavaScript origins).`;
    case 'auth/popup-blocked':
      return 'Jendela pop-up login Google diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba kembali.';
    case 'auth/popup-closed-by-user':
      return 'Jendela login Google ditutup sebelum proses selesai. Silakan coba masuk kembali.';
    case 'auth/cancelled-popup-request':
      return 'Permintaan login sebelumnya dibatalkan karena ada jendela login baru.';
    case 'auth/operation-not-allowed':
      return 'Metode masuk Google belum diaktifkan pada proyek Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Gagal terhubung ke server Google. Periksa koneksi internet Anda lalu coba kembali.';
    default: {
      const detail = err instanceof Error && err.message ? err.message : '';
      if (code) {
        return `Login Google gagal (${code}). Pastikan domain "${hostname}" sudah diizinkan dan pop-up browser aktif.`;
      }
      return detail || 'Proses masuk Google gagal. Silakan coba kembali.';
    }
  }
}
