export type BackendProvider = 'local' | 'sheets' | 'supabase';
export type AppMode = 'user' | 'dev' | 'auto';

const configuredAppMode = (import.meta.env.VITE_APP_MODE as string | undefined)?.trim().toLowerCase();
const appMode: AppMode =
  configuredAppMode === 'user' || configuredAppMode === 'dev' ? configuredAppMode : 'auto';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/\/+$/, '') || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
const defaultConferenceId = (import.meta.env.VITE_CONFERENCE_ID as string | undefined)?.trim() || 'astrophysics-2026';
const sheetsApiUrl = (import.meta.env.VITE_SHEETS_API_URL as string | undefined)?.trim() || '';
const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() || '';
const configuredProvider = (import.meta.env.VITE_BACKEND_PROVIDER as string | undefined)?.trim().toLowerCase();

const detectedProvider: BackendProvider =
  configuredProvider === 'supabase' || configuredProvider === 'sheets' || configuredProvider === 'local'
    ? configuredProvider
    : supabaseUrl && supabaseAnonKey
      ? 'supabase'
      : sheetsApiUrl
        ? 'sheets'
        : 'local';

export const APP_ENV = {
  appMode,
  supabaseUrl,
  supabaseAnonKey,
  defaultConferenceId,
  sheetsApiUrl,
  googleClientId,
  provider: detectedProvider,
  isLiveBackend:
    (detectedProvider === 'supabase' && Boolean(supabaseUrl && supabaseAnonKey)) ||
    (detectedProvider === 'sheets' && Boolean(sheetsApiUrl)),
  isSupabaseConfigured: Boolean(supabaseUrl && supabaseAnonKey),
  isGoogleAuthConfigured: Boolean(googleClientId),
} as const;
