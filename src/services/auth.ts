import { APP_ENV } from '../config/env';

export interface AuthSession {
  idToken: string;
  email: string;
  name: string;
  picture?: string;
  role: 'admin' | 'organiser' | 'volunteer' | 'exhibitor' | 'attendee';
  expiresAt?: number;
}

const SESSION_KEY = 'ph26_google_auth_v1';

export function loadStoredAuth(): AuthSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredAuth(session: AuthSession | null): void {
  try {
    if (!session) {
      window.sessionStorage.removeItem(SESSION_KEY);
      return;
    }
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }
}

/** Decode payload claims of a Google JWT for display only. Server always verifies the signature. */
export function decodeGoogleJwt(idToken: string): { email: string; name: string; picture?: string; exp?: number } | null {
  try {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
    const data = JSON.parse(json) as { email?: string; name?: string; picture?: string; exp?: number };
    if (!data.email) return null;
    return {
      email: data.email.toLowerCase(),
      name: data.name || data.email.split('@')[0],
      picture: data.picture,
      exp: data.exp ? data.exp * 1000 : undefined,
    };
  } catch {
    return null;
  }
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            auto_select?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              shape?: 'rectangular' | 'pill';
              text?: 'signin_with' | 'continue_with';
              width?: number;
            }
          ) => void;
          disableAutoSelect: () => void;
        };
      };
    };
  }
}

let gisLoadPromise: Promise<void> | null = null;

export function loadGoogleIdentityScript(): Promise<void> {
  if (!APP_ENV.isGoogleAuthConfigured) {
    return Promise.reject(new Error('Google Sign-In Client ID is not configured.'));
  }
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error('Failed to load Google Sign-In script.'));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}
