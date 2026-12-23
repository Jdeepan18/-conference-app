import { APP_ENV } from '../config/env';
import type {
  AttendeeRecord,
  CampusVenue,
  ConferenceSession,
  DiscordMessage,
  IdCardAccess,
  NearbySpot,
  PlatformConference,
  PosterItem,
  RoleInvite,
  StayAssignment,
  TransportRoute,
  VolunteerCheckIn,
  VolunteerShift,
} from '../data/conferenceData';

export type SyncCollectionKey =
  | 'attendees'
  | 'sessions'
  | 'posters'
  | 'transportRoutes'
  | 'nearbySpots'
  | 'venues'
  | 'volunteerShifts'
  | 'volunteerCheckIns'
  | 'roleInvites'
  | 'stays'
  | 'discordMessages'
  | 'platformConferences';

export interface ConferenceSnapshot {
  attendees?: AttendeeRecord[];
  sessions?: ConferenceSession[];
  posters?: PosterItem[];
  transportRoutes?: TransportRoute[];
  nearbySpots?: NearbySpot[];
  venues?: CampusVenue[];
  volunteerShifts?: VolunteerShift[];
  volunteerCheckIns?: VolunteerCheckIn[];
  roleInvites?: RoleInvite[];
  stays?: StayAssignment[];
  discordMessages?: DiscordMessage[];
  platformConferences?: PlatformConference[];
  idCardAccess?: IdCardAccess;
  updatedAt?: string;
}

export interface WhoAmIResponse {
  email: string;
  name?: string;
  role: 'admin' | 'organiser' | 'volunteer' | 'exhibitor' | 'attendee';
}

export interface RegisterAttendeeInput {
  name: string;
  email: string;
  college?: string;
  tier?: string;
}

/**
 * Swappable backend adapter contract.
 * Supports:
 * - Supabase (recommended free multi-conference backend with Row-Level Security)
 * - Google Sheets + Apps Script (optional single-conference backup)
 * - Local demo mode (when neither is configured)
 */
export interface ConferenceBackend {
  readonly kind: 'local' | 'sheets' | 'supabase';
  getSnapshot(conferenceId?: string): Promise<ConferenceSnapshot>;
  whoAmI(idToken: string, conferenceId?: string): Promise<WhoAmIResponse>;
  registerAttendee(
    input: RegisterAttendeeInput,
    conferenceId?: string
  ): Promise<{ attendee: AttendeeRecord; role?: 'volunteer' | 'exhibitor' }>;
  saveCollection<T>(
    collection: SyncCollectionKey,
    items: T[],
    idToken: string,
    conferenceId?: string
  ): Promise<{ updatedAt: string }>;
  saveMeta(key: 'idCardAccess', value: IdCardAccess, idToken: string, conferenceId?: string): Promise<void>;
  submitConference(
    conf: Omit<PlatformConference, 'status'> & { status?: PlatformConference['status'] },
    idToken?: string
  ): Promise<PlatformConference>;
  updateConferenceStatus(id: string, status: PlatformConference['status'], idToken: string): Promise<void>;
}

// ---------------------------------------------------------------------------
// Supabase Adapter (REST + Auth — zero extra npm dependencies)
// ---------------------------------------------------------------------------

interface SupabaseConferenceRow {
  id: string;
  name: string;
  organiser_email: string;
  convener_name?: string;
  convener_affiliation?: string;
  dates: string;
  location: string;
  attendees: number;
  status: PlatformConference['status'];
}

function supabaseHeaders(bearerToken?: string): Record<string, string> {
  return {
    apikey: APP_ENV.supabaseAnonKey,
    Authorization: `Bearer ${bearerToken || APP_ENV.supabaseAnonKey}`,
    'Content-Type': 'application/json',
  };
}

function mapConferenceRow(row: SupabaseConferenceRow): PlatformConference {
  return {
    id: row.id,
    name: row.name,
    organiserEmail: row.organiser_email,
    convenerName: row.convener_name || undefined,
    convenerAffiliation: row.convener_affiliation || undefined,
    dates: row.dates,
    location: row.location,
    attendees: row.attendees ?? 0,
    status: row.status,
  };
}

export function getSupabaseGoogleSignInUrl(redirectTo: string): string {
  const params = new URLSearchParams({
    provider: 'google',
    redirect_to: redirectTo,
  });
  return `${APP_ENV.supabaseUrl}/auth/v1/authorize?${params.toString()}`;
}

function createSupabaseBackend(baseUrl: string, defaultConfId: string): ConferenceBackend {
  return {
    kind: 'supabase',

    async getSnapshot(conferenceId = defaultConfId): Promise<ConferenceSnapshot> {
      const [confRes, dataRes, metaRes] = await Promise.all([
        fetch(`${baseUrl}/rest/v1/conferences?select=*&order=created_at.desc`, {
          headers: supabaseHeaders(),
        }),
        fetch(
          `${baseUrl}/rest/v1/conference_data?conference_id=eq.${encodeURIComponent(conferenceId)}&select=collection,items,updated_at`,
          { headers: supabaseHeaders() }
        ),
        fetch(
          `${baseUrl}/rest/v1/conference_meta?conference_id=eq.${encodeURIComponent(conferenceId)}&select=key,value`,
          { headers: supabaseHeaders() }
        ),
      ]);

      const snapshot: ConferenceSnapshot = {};

      if (confRes.ok) {
        const rows = (await confRes.json()) as SupabaseConferenceRow[];
        snapshot.platformConferences = rows.map(mapConferenceRow);
      }

      if (dataRes.ok) {
        const rows = (await dataRes.json()) as Array<{
          collection: SyncCollectionKey;
          items: unknown[];
          updated_at: string;
        }>;
        for (const row of rows) {
          (snapshot as Record<string, unknown>)[row.collection] = row.items;
          if (!snapshot.updatedAt || row.updated_at > snapshot.updatedAt) {
            snapshot.updatedAt = row.updated_at;
          }
        }
      }

      if (metaRes.ok) {
        const rows = (await metaRes.json()) as Array<{ key: string; value: string }>;
        for (const row of rows) {
          if (row.key === 'idCardAccess') {
            snapshot.idCardAccess = row.value === 'selected' ? 'selected' : 'everyone';
          }
        }
      }

      return snapshot;
    },

    async whoAmI(accessToken: string, conferenceId = defaultConfId): Promise<WhoAmIResponse> {
      const userRes = await fetch(`${baseUrl}/auth/v1/user`, {
        headers: supabaseHeaders(accessToken),
      });
      if (!userRes.ok) {
        throw new Error('Your sign-in session expired. Please sign in again.');
      }
      const user = (await userRes.json()) as {
        email?: string;
        user_metadata?: { full_name?: string; name?: string };
      };
      const email = (user.email || '').toLowerCase();
      if (!email) {
        throw new Error('Google account email was not returned.');
      }

      const [adminRes, confRes] = await Promise.all([
        fetch(
          `${baseUrl}/rest/v1/platform_admins?email=eq.${encodeURIComponent(email)}&select=email`,
          { headers: supabaseHeaders(accessToken) }
        ),
        fetch(
          `${baseUrl}/rest/v1/conferences?id=eq.${encodeURIComponent(conferenceId)}&select=organiser_email`,
          { headers: supabaseHeaders(accessToken) }
        ),
      ]);

      let role: WhoAmIResponse['role'] = 'attendee';
      if (adminRes.ok) {
        const admins = (await adminRes.json()) as Array<{ email: string }>;
        if (admins.length > 0) role = 'admin';
      }
      if (role !== 'admin' && confRes.ok) {
        const confs = (await confRes.json()) as Array<{ organiser_email: string }>;
        if (confs.some((c) => c.organiser_email.toLowerCase() === email)) {
          role = 'organiser';
        }
      }

      return {
        email,
        name: user.user_metadata?.full_name || user.user_metadata?.name || email.split('@')[0],
        role,
      };
    },

    async registerAttendee(input: RegisterAttendeeInput, conferenceId = defaultConfId) {
      const email = input.email.trim().toLowerCase();
      const passId = `CONF-${Math.floor(1000 + Math.random() * 9000)}`;
      const id = `att-${Date.now()}`;
      const res = await fetch(`${baseUrl}/rest/v1/registrations`, {
        method: 'POST',
        headers: {
          ...supabaseHeaders(),
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          id,
          conference_id: conferenceId,
          pass_id: passId,
          name: input.name.trim(),
          email,
          college: input.college?.trim() || 'Independent',
          tier: input.tier?.trim() || 'Delegate',
        }),
      });
      if (!res.ok && res.status !== 409) {
        throw new Error(`Could not register attendee (HTTP ${res.status})`);
      }
      return {
        attendee: {
          id,
          passId,
          name: input.name.trim(),
          email,
          college: input.college?.trim() || 'Independent',
          tier: input.tier?.trim() || 'Delegate',
          checkedIn: false,
          idCardIssued: false,
        },
      };
    },

    async saveCollection<T>(
      collection: SyncCollectionKey,
      items: T[],
      accessToken: string,
      conferenceId = defaultConfId
    ) {
      if (collection === 'platformConferences') {
        return { updatedAt: new Date().toISOString() };
      }
      const updatedAt = new Date().toISOString();
      const res = await fetch(
        `${baseUrl}/rest/v1/conference_data?on_conflict=conference_id,collection`,
        {
          method: 'POST',
          headers: {
            ...supabaseHeaders(accessToken),
            Prefer: 'resolution=merge-duplicates,return=minimal',
          },
          body: JSON.stringify({
            conference_id: conferenceId,
            collection,
            items,
            updated_at: updatedAt,
          }),
        }
      );
      if (!res.ok) {
        throw new Error(`Could not save ${collection} (HTTP ${res.status}). Check your organiser permissions.`);
      }
      return { updatedAt };
    },

    async saveMeta(key: 'idCardAccess', value: IdCardAccess, accessToken: string, conferenceId = defaultConfId) {
      const res = await fetch(`${baseUrl}/rest/v1/conference_meta?on_conflict=conference_id,key`, {
        method: 'POST',
        headers: {
          ...supabaseHeaders(accessToken),
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          conference_id: conferenceId,
          key,
          value,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        throw new Error(`Could not save ${key} (HTTP ${res.status})`);
      }
    },

    async submitConference(conf, accessToken) {
      const id = conf.id || `conf-${Date.now()}`;
      const res = await fetch(`${baseUrl}/rest/v1/conferences`, {
        method: 'POST',
        headers: {
          ...supabaseHeaders(accessToken),
          Prefer: 'return=representation',
        },
        body: JSON.stringify({
          id,
          name: conf.name.trim(),
          organiser_email: conf.organiserEmail.trim().toLowerCase(),
          convener_name: conf.convenerName?.trim() || '',
          convener_affiliation: conf.convenerAffiliation?.trim() || '',
          dates: conf.dates || 'TBD',
          location: conf.location || 'TBD',
          attendees: conf.attendees ?? 0,
          status: 'Needs review',
        }),
      });
      if (!res.ok) {
        throw new Error(`Could not submit conference (HTTP ${res.status})`);
      }
      const rows = (await res.json()) as SupabaseConferenceRow[];
      return mapConferenceRow(rows[0]);
    },

    async updateConferenceStatus(id, status, accessToken) {
      const res = await fetch(`${baseUrl}/rest/v1/conferences?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: {
          ...supabaseHeaders(accessToken),
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          status,
          updated_at: new Date().toISOString(),
        }),
      });
      if (!res.ok) {
        throw new Error(`Could not update conference status (HTTP ${res.status})`);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Google Sheets + Apps Script Adapter (optional single-conference backup)
// ---------------------------------------------------------------------------

interface SheetsEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function sheetsPost<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new Error(`Sheet API returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as SheetsEnvelope<T>;
  if (!json.ok) {
    throw new Error(json.error || 'Sheet API request failed.');
  }
  return json.data as T;
}

function createSheetsBackend(baseUrl: string): ConferenceBackend {
  return {
    kind: 'sheets',

    async getSnapshot(): Promise<ConferenceSnapshot> {
      const separator = baseUrl.includes('?') ? '&' : '?';
      const res = await fetch(`${baseUrl}${separator}action=snapshot&t=${Date.now()}`, {
        method: 'GET',
      });
      if (!res.ok) {
        throw new Error(`Could not load conference data (HTTP ${res.status})`);
      }
      const json = (await res.json()) as SheetsEnvelope<ConferenceSnapshot>;
      if (!json.ok) {
        throw new Error(json.error || 'Could not load conference snapshot.');
      }
      return json.data ?? {};
    },

    async whoAmI(idToken: string): Promise<WhoAmIResponse> {
      return sheetsPost<WhoAmIResponse>(baseUrl, { action: 'whoami', idToken });
    },

    async registerAttendee(input: RegisterAttendeeInput) {
      return sheetsPost<{ attendee: AttendeeRecord; role?: 'volunteer' | 'exhibitor' }>(baseUrl, {
        action: 'register_attendee',
        attendee: input,
      });
    },

    async saveCollection<T>(collection: SyncCollectionKey, items: T[], idToken: string) {
      return sheetsPost<{ updatedAt: string }>(baseUrl, {
        action: 'save_collection',
        collection,
        items,
        idToken,
      });
    },

    async saveMeta(key: 'idCardAccess', value: IdCardAccess, idToken: string) {
      await sheetsPost<{ ok: true }>(baseUrl, {
        action: 'save_meta',
        key,
        value,
        idToken,
      });
    },

    async submitConference(conf, idToken) {
      return sheetsPost<PlatformConference>(baseUrl, {
        action: 'submit_conference',
        conference: conf,
        idToken,
      });
    },

    async updateConferenceStatus(id, status, idToken) {
      await sheetsPost<{ ok: true }>(baseUrl, {
        action: 'update_conference_status',
        id,
        status,
        idToken,
      });
    },
  };
}

let cachedBackend: ConferenceBackend | null = null;

export function getConferenceBackend(): ConferenceBackend | null {
  if (APP_ENV.provider === 'supabase' && APP_ENV.isSupabaseConfigured) {
    if (!cachedBackend || cachedBackend.kind !== 'supabase') {
      cachedBackend = createSupabaseBackend(APP_ENV.supabaseUrl, APP_ENV.defaultConferenceId);
    }
    return cachedBackend;
  }
  if (APP_ENV.provider === 'sheets' && APP_ENV.sheetsApiUrl) {
    if (!cachedBackend || cachedBackend.kind !== 'sheets') {
      cachedBackend = createSheetsBackend(APP_ENV.sheetsApiUrl);
    }
    return cachedBackend;
  }
  return null;
}
