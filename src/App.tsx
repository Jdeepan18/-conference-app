import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Cloud, LogOut, Monitor, Moon, RefreshCw, ShieldCheck, Smartphone, Sun, User, Wifi, WifiOff } from 'lucide-react';
import { AttendeeApp } from './components/AttendeeApp';
import {
  AttendeeSignIn,
  type AttendeeProfileInput,
  clearStoredUserProfile,
  loadStoredUserProfile,
} from './components/AttendeeSignIn';
import type { PortalKind } from './components/DesktopPortals';
import { GoogleSignInGate } from './components/GoogleSignInGate';
import { DemoBadge, OfflineBanner, PhotonicsMark, SkeletonBlock } from './components/Primitives';
import { APP_ENV } from './config/env';
import { AuthSession, loadStoredAuth, saveStoredAuth } from './services/auth';
import { getConferenceBackend } from './services/conferenceApi';
import {
  CAMPUS_VENUES,
  CampusVenue,
  AttendeeRecord,
  ConferenceSession,
  DAY_1_SESSIONS,
  DiscordMessage,
  INITIAL_ATTENDEES,
  INITIAL_DISCORD_MESSAGES,
  INITIAL_PLATFORM_CONFERENCES,
  INITIAL_POSTERS,
  INITIAL_ROLE_INVITES,
  INITIAL_STAYS,
  INITIAL_VOLUNTEER_CHECKINS,
  INITIAL_VOLUNTEER_SHIFTS,
  MY_PROFILE,
  NEARBY_SPOTS,
  NearbySpot,
  PlatformConference,
  PosterItem,
  RoleInvite,
  type IdCardAccess,
  StayAssignment,
  TRANSPORT_ROUTES,
  TransportRoute,
  VolunteerCheckIn,
  VolunteerShift,
} from './data/conferenceData';

const DesktopPortals = lazy(() =>
  import('./components/DesktopPortals').then((m) => ({ default: m.DesktopPortals }))
);

type AppSurface = 'attendee' | PortalKind;

function parseHashSurface(): { surface: AppSurface | null; viewMode?: 'desktop' | 'app' } | null {
  if (typeof window === 'undefined') return null;
  if (APP_ENV.appMode === 'user') return { surface: 'attendee' };
  // Returning from Supabase Google OAuth (#access_token=...)
  if (window.location.hash.includes('access_token=')) {
    const saved = window.sessionStorage.getItem('ph26_post_auth_route') || '#/organiser';
    if (saved.includes('admin')) return { surface: 'admin', viewMode: 'desktop' };
    return { surface: 'organiser', viewMode: 'desktop' };
  }
  const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
  if (raw === 'organiser' || raw === 'organizer') return { surface: 'organiser', viewMode: 'desktop' };
  if (raw === 'admin') return { surface: 'admin', viewMode: 'desktop' };
  if (raw === 'app' || raw === 'attendee') return { surface: 'attendee' };
  if (raw === 'test' || raw === 'launcher') return { surface: null };
  return null;
}

function getInitialSurface(): AppSurface | null {
  if (APP_ENV.appMode === 'user') return 'attendee';
  const fromHash = parseHashSurface();
  if (fromHash !== null) return fromHash.surface;
  // In developer/testing builds, land straight on the Testing Launcher.
  if (APP_ENV.appMode === 'dev') return null;
  // Default landing surface is the Attendee App (no active event) for tester links.
  // Use #/test or the "Exit Test" button to open the Testing Launcher.
  return 'attendee';
}

function usePersistentState<T>(key: string, fallback: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) return JSON.parse(raw) as T;
    } catch {
      // Ignore storage errors
    }
    return fallback;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // Ignore storage errors
    }
  }, [key, state]);

  return [state, setState];
}

export const App: React.FC = () => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const open = document.querySelectorAll<HTMLElement>('.modal-backdrop');
      open[open.length - 1]?.click();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const initialHashRoute = parseHashSurface();
  const [surface, setSurface] = useState<AppSurface | null>(() => getInitialSurface());
  const [testMode, setTestMode] = useState<boolean>(() => {
    if (APP_ENV.appMode === 'user') return false;
    if (APP_ENV.appMode === 'dev') return true;
    const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
    return raw === 'test' || raw === 'launcher' || raw === 'organiser' || raw === 'organizer' || raw === 'admin';
  });
  const [userProfile, setUserProfile] = useState<AttendeeProfileInput | null>(() => loadStoredUserProfile());
  const [previewFromOrganiser, setPreviewFromOrganiser] = useState(false);
  const [organiserViewMode, setOrganiserViewMode] = useState<'desktop' | 'app'>(
    initialHashRoute?.viewMode ?? (APP_ENV.isLiveBackend ? 'desktop' : 'app')
  );
  const [authSession, setAuthSession] = useState<AuthSession | null>(() => loadStoredAuth());
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'synced' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [inActiveConference, setInActiveConference] = useState<boolean>(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [activeUserEmail, setActiveUserEmail] = useState<string>(MY_PROFILE.email);
  const [attendees, setAttendees] = usePersistentState<AttendeeRecord[]>('astro26_attendees_v1', INITIAL_ATTENDEES);
  const [sessions, setSessions] = usePersistentState<ConferenceSession[]>('astro26_sessions_v1', DAY_1_SESSIONS);
  const [posters, setPosters] = usePersistentState<PosterItem[]>('astro26_posters_v2', INITIAL_POSTERS);
  const [transportRoutes, setTransportRoutes] = usePersistentState<TransportRoute[]>(
    'astro26_transport_v1',
    TRANSPORT_ROUTES
  );
  const [nearbySpots, setNearbySpots] = usePersistentState<NearbySpot[]>('astro26_nearby_v1', NEARBY_SPOTS);
  const [venues, setVenues] = usePersistentState<CampusVenue[]>('astro26_venues_v1', CAMPUS_VENUES);
  const [volunteerShifts, setVolunteerShifts] = usePersistentState<VolunteerShift[]>(
    'astro26_shifts_v1',
    INITIAL_VOLUNTEER_SHIFTS
  );
  const [volunteerCheckIns, setVolunteerCheckIns] = usePersistentState<VolunteerCheckIn[]>(
    'astro26_vol_checkins_v1',
    INITIAL_VOLUNTEER_CHECKINS
  );
  const [roleInvites, setRoleInvites] = usePersistentState<RoleInvite[]>('astro26_invites_v2', INITIAL_ROLE_INVITES);
  const [exhibitionMap, setExhibitionMap] = usePersistentState<string | null>('astro26_expo_map_v1', null);
  const [idCardAccess, setIdCardAccess] = usePersistentState<IdCardAccess>('astro26_idcard_access_v1', 'everyone');
  const [stays, setStays] = usePersistentState<StayAssignment[]>('astro26_stays_v1', INITIAL_STAYS);
  const [discordMessages, setDiscordMessages] = usePersistentState<DiscordMessage[]>(
    'astro26_discord_v1',
    INITIAL_DISCORD_MESSAGES
  );
  const [platformConferences, setPlatformConferences] = usePersistentState<PlatformConference[]>(
    'astro26_conferences_v1',
    INITIAL_PLATFORM_CONFERENCES
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Keep surface in sync with browser hash routes (#/, #/app, #/organiser, #/admin, #/test).
  useEffect(() => {
    if (APP_ENV.appMode === 'user') return;
    const onHashChange = () => {
      const next = parseHashSurface();
      if (next === null) return;
      if (next.viewMode) setOrganiserViewMode(next.viewMode);
      const raw = window.location.hash.replace(/^#\/?/, '').split('?')[0].trim().toLowerCase();
      if (raw === 'test' || raw === 'launcher' || raw === 'organiser' || raw === 'organizer' || raw === 'admin') {
        setTestMode(true);
      }
      setPreviewFromOrganiser(false);
      setSurface(next.surface);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateSurface = useCallback((next: AppSurface | null, viewMode?: 'desktop' | 'app') => {
    if (viewMode) setOrganiserViewMode(viewMode);
    setSurface(next);
    if (next === 'organiser') {
      window.location.hash = '#/organiser';
    } else if (next === 'admin') {
      window.location.hash = '#/admin';
    } else if (next === 'attendee') {
      window.location.hash = '#/';
    } else {
      window.location.hash = '#/test';
    }
  }, []);

  // Load shared conference data from Google Sheets (public read — no sign-in needed for testers).
  const refreshFromBackend = useCallback(async () => {
    const backend = getConferenceBackend();
    if (!backend) return;
    setSyncState('syncing');
    setSyncError(null);
    try {
      const snap = await backend.getSnapshot();
      if (snap.attendees) setAttendees(snap.attendees);
      if (snap.sessions) setSessions(snap.sessions);
      if (snap.posters) setPosters(snap.posters);
      if (snap.transportRoutes) setTransportRoutes(snap.transportRoutes);
      if (snap.nearbySpots) setNearbySpots(snap.nearbySpots);
      if (snap.venues) setVenues(snap.venues);
      if (snap.volunteerShifts) setVolunteerShifts(snap.volunteerShifts);
      if (snap.volunteerCheckIns) setVolunteerCheckIns(snap.volunteerCheckIns);
      if (snap.roleInvites) setRoleInvites(snap.roleInvites);
      if (snap.stays) setStays(snap.stays);
      if (snap.discordMessages) setDiscordMessages(snap.discordMessages);
      if (snap.platformConferences) setPlatformConferences(snap.platformConferences);
      if (snap.idCardAccess) setIdCardAccess(snap.idCardAccess);
      setSyncState('synced');
    } catch (err) {
      setSyncState('error');
      setSyncError(err instanceof Error ? err.message : 'Sync failed');
    }
  }, []);

  useEffect(() => {
    if (!APP_ENV.isLiveBackend) return;
    void refreshFromBackend();
  }, [refreshFromBackend]);

  const publishAllToSheet = useCallback(async () => {
    const backend = getConferenceBackend();
    if (!backend || !authSession?.idToken) return;
    setSyncState('syncing');
    setSyncError(null);
    try {
      const writes: Array<Promise<unknown>> = [
        backend.saveCollection('sessions', sessions, authSession.idToken),
        backend.saveCollection('attendees', attendees, authSession.idToken),
        backend.saveCollection('roleInvites', roleInvites, authSession.idToken),
        backend.saveCollection('posters', posters, authSession.idToken),
        backend.saveCollection('stays', stays, authSession.idToken),
        backend.saveCollection('transportRoutes', transportRoutes, authSession.idToken),
        backend.saveCollection('nearbySpots', nearbySpots, authSession.idToken),
        backend.saveCollection('venues', venues, authSession.idToken),
        backend.saveCollection('volunteerShifts', volunteerShifts, authSession.idToken),
        backend.saveCollection('volunteerCheckIns', volunteerCheckIns, authSession.idToken),
        backend.saveCollection('discordMessages', discordMessages, authSession.idToken),
        backend.saveMeta('idCardAccess', idCardAccess, authSession.idToken),
      ];
      if (authSession.role === 'admin') {
        writes.push(backend.saveCollection('platformConferences', platformConferences, authSession.idToken));
      }
      await Promise.all(writes);
      setSyncState('synced');
    } catch (err) {
      setSyncState('error');
      setSyncError(err instanceof Error ? err.message : 'Could not publish changes to Sheet.');
    }
  }, [
    authSession,
    sessions,
    attendees,
    roleInvites,
    posters,
    stays,
    transportRoutes,
    nearbySpots,
    venues,
    volunteerShifts,
    volunteerCheckIns,
    discordMessages,
    idCardAccess,
    platformConferences,
  ]);

  const handleSignOut = useCallback(() => {
    saveStoredAuth(null);
    setAuthSession(null);
    try {
      window.google?.accounts?.id?.disableAutoSelect();
    } catch {
      // Ignore GIS errors
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteRole = params.get('invite');
    const email = params.get('email');
    if (email && (inviteRole === 'volunteer' || inviteRole === 'exhibitor')) {
      const normalized = email.trim().toLowerCase();
      setActiveUserEmail(normalized);
      setRoleInvites((prev) => {
        const exists = prev.some((i) => i.email.toLowerCase() === normalized && i.role === inviteRole);
        if (exists) {
          return prev.map((i) =>
            i.email.toLowerCase() === normalized && i.role === inviteRole ? { ...i, status: 'Accepted' } : i
          );
        }
        return [
          {
            id: `inv-${Date.now()}`,
            email: normalized,
            role: inviteRole,
            boothOrChannel: inviteRole === 'volunteer' ? '#check-in-desk' : 'Booth E-15',
            status: 'Accepted',
            inviteLink: `?invite=${inviteRole}&email=${encodeURIComponent(normalized)}`,
          },
          ...prev,
        ];
      });
      setSurface('attendee');
    }
  }, []);

  const openInviteInAttendee = (invite: RoleInvite) => {
    setActiveUserEmail(invite.email.toLowerCase());
    setRoleInvites((prev) =>
      prev.map((i) => (i.id === invite.id ? { ...i, status: 'Accepted' } : i))
    );
    setPreviewFromOrganiser(true);
    setSurface('attendee');
  };

  if (surface === null) {
    return (
      <div className="app-shell" style={{ justifyContent: 'center', alignItems: 'center', padding: 20 }}>
        <div
          className="surface-card"
          style={{
            width: '100%',
            maxWidth: 460,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'var(--color-bg-brand)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <PhotonicsMark size={20} />
              </span>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  Conference
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Testing Launcher · Pick a surface to preview</div>
              </div>
            </div>
            <DemoBadge />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
              1. Account / Role
            </label>
            <select
              aria-label="Preview account"
              value={activeUserEmail}
              onChange={(e) => setActiveUserEmail(e.target.value)}
              style={{
                minHeight: 46,
                padding: '0 12px',
                borderRadius: 12,
                border: '1px solid var(--color-border-default)',
                background: 'var(--color-bg-page)',
                fontSize: 14,
                fontWeight: 600,
                color: 'var(--color-text-primary)',
              }}
            >
              <option value="asha.raman@gmail.com">Asha Raman (Attendee)</option>
              <option value="rohan.verma@iith.ac.in">Rohan Verma (Volunteer Hub)</option>
              <option value="optolab.exhibitor@gmail.com">OptoLab (Exhibitor Booth)</option>
              {roleInvites
                .filter(
                  (inv) =>
                    !['rohan.verma@iith.ac.in', 'optolab.exhibitor@gmail.com'].includes(inv.email.toLowerCase())
                )
                .map((inv) => (
                  <option key={inv.id} value={inv.email.toLowerCase()}>
                    {inv.name ?? inv.email} ({inv.role === 'volunteer' ? 'Volunteer' : 'Exhibitor'})
                  </option>
                ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
              2. Testing Options
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ds-btn ds-btn-tertiary"
                onClick={() => setInActiveConference((prev) => !prev)}
                style={{ flex: '1 1 180px', minHeight: 42, borderRadius: 12, fontSize: 12 }}
              >
                {inActiveConference ? 'Event: ASTROPHYSICS 2026' : 'No Active Event (Profile · Wallet · QR)'}
              </button>
              <button
                type="button"
                className="ds-btn ds-btn-tertiary"
                onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                style={{ minHeight: 42, borderRadius: 12, fontSize: 12 }}
              >
                {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
                <span>{theme === 'light' ? 'Light' : 'Dark'}</span>
              </button>
              <button
                type="button"
                className="ds-btn ds-btn-tertiary"
                onClick={() => setIsOffline((prev) => !prev)}
                style={{ minHeight: 42, borderRadius: 12, fontSize: 12 }}
              >
                {isOffline ? <WifiOff size={15} /> : <Wifi size={15} />}
                <span>{isOffline ? 'Offline' : 'Online'}</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
              3. Launch Full-Screen
            </div>
            <button
              type="button"
              className="ds-btn ds-btn-primary"
              onClick={() => navigateSurface('attendee')}
              style={{ width: '100%', minHeight: 48, borderRadius: 14, justifyContent: 'space-between' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <User size={18} /> Open Attendee App
              </span>
              <span style={{ fontSize: 12, opacity: 0.85 }}>{inActiveConference ? 'Conference' : 'Profile · Wallet · QR'}</span>
            </button>

            <button
              type="button"
              className="ds-btn ds-btn-secondary"
              onClick={() => navigateSurface('organiser', 'app')}
              style={{ width: '100%', minHeight: 46, borderRadius: 14, justifyContent: 'space-between' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Smartphone size={18} /> Open Organiser Studio (App Mode)
              </span>
              <span style={{ fontSize: 12 }}>Mobile</span>
            </button>

            <button
              type="button"
              className="ds-btn ds-btn-tertiary"
              onClick={() => navigateSurface('organiser', 'desktop')}
              style={{ width: '100%', minHeight: 44, borderRadius: 14, justifyContent: 'space-between' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Monitor size={17} /> Open Organiser Studio (Desktop)
              </span>
              <span style={{ fontSize: 12 }}>Wide</span>
            </button>

            <button
              type="button"
              className="ds-btn ds-btn-tertiary"
              onClick={() => navigateSurface('admin', 'desktop')}
              style={{ width: '100%', minHeight: 44, borderRadius: 14, justifyContent: 'space-between' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={17} /> Open Admin Console
              </span>
              <span style={{ fontSize: 12 }}>Verify</span>
            </button>

            <div
              style={{
                marginTop: 4,
                padding: '8px 10px',
                borderRadius: 10,
                background: 'var(--color-bg-page)',
                border: '1px solid var(--color-border-default)',
                fontSize: 11,
                color: 'var(--color-text-secondary)',
                lineHeight: 1.45,
              }}
            >
              <strong>Backend:</strong>{' '}
              {APP_ENV.provider === 'supabase'
                ? 'Supabase (connected)'
                : APP_ENV.isLiveBackend
                  ? 'Google Sheets (connected)'
                  : 'Local demo mode (no backend URL set)'}
              <br />
              <strong>Direct URLs:</strong> <code>#/app</code> · <code>#/organiser</code> · <code>#/admin</code>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Public link (#/ or #/app): show clean Attendee Sign-In page first when no profile is saved yet
  if (!testMode && surface === 'attendee' && !userProfile) {
    return (
      <AttendeeSignIn
        onComplete={(profile) => {
          setUserProfile(profile);
          setActiveUserEmail(profile.email);
          setInActiveConference(false);
        }}
      />
    );
  }

  return (
    <div className="app-shell">
      {testMode && (
      <div
        style={{
          background: '#0F1B26',
          color: '#ffffff',
          padding: '4px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          fontSize: 12,
          flexShrink: 0,
        }}
      >
        {previewFromOrganiser && surface === 'attendee' ? (
          <button
            type="button"
            onClick={() => {
              setPreviewFromOrganiser(false);
              navigateSurface('organiser');
            }}
            aria-label="Back to Organiser Studio"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: '#ffffff' }}
          >
            <ArrowLeft size={13} /> Organiser Studio
          </button>
        ) : APP_ENV.isLiveBackend ? (
          <span style={{ opacity: 0.9, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Cloud size={13} />
            {syncState === 'syncing'
              ? 'Syncing…'
              : syncState === 'error'
                ? `Sync error${syncError ? `: ${syncError}` : ''}`
                : APP_ENV.provider === 'supabase'
                  ? 'Live · Supabase'
                  : 'Live Sheet'}
          </span>
        ) : (
          <span style={{ opacity: 0.8 }}>Testing Mode</span>
        )}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {APP_ENV.isLiveBackend && (surface === 'organiser' || surface === 'admin') && authSession && (
            <button
              type="button"
              onClick={() => void publishAllToSheet()}
              disabled={syncState === 'syncing'}
              style={{
                padding: '2px 10px',
                borderRadius: 999,
                background: '#0EA5E9',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <RefreshCw size={12} /> {APP_ENV.provider === 'supabase' ? 'Save & Sync' : 'Publish to Sheet'}
            </button>
          )}
          {APP_ENV.isLiveBackend && authSession && (
            <button
              type="button"
              onClick={handleSignOut}
              style={{
                padding: '2px 10px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.16)',
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <LogOut size={12} /> Sign out
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPreviewFromOrganiser(false);
              navigateSurface(null);
            }}
            aria-label="Exit to Testing Launcher"
            style={{
              padding: '2px 10px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.16)',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <ArrowLeft size={12} /> Exit Test
          </button>
        </div>
      </div>
      )}

      {isOffline && (
        <OfflineBanner
          lastUpdated="10:15"
          onRetry={() => setIsOffline(false)}
        />
      )}

      {surface === 'attendee' ? (
        <AttendeeApp
          activeUserEmail={!testMode && userProfile ? userProfile.email : activeUserEmail}
          setActiveUserEmail={setActiveUserEmail}
          inActiveConference={testMode ? inActiveConference : false}
          userProfile={!testMode ? userProfile : null}
          cleanMode={!testMode}
          onSignOut={
            !testMode
              ? () => {
                  clearStoredUserProfile();
                  setUserProfile(null);
                  setActiveUserEmail('');
                }
              : undefined
          }
          attendees={testMode ? attendees : []}
          setAttendees={setAttendees}
          sessions={testMode ? sessions : []}
          setSessions={testMode ? setSessions : undefined}
          idCardAccess={idCardAccess}
          exhibitionMap={testMode ? exhibitionMap : null}
          posters={testMode ? posters : []}
          transportRoutes={testMode ? transportRoutes : []}
          setTransportRoutes={testMode ? setTransportRoutes : undefined}
          nearbySpots={testMode ? nearbySpots : []}
          setNearbySpots={testMode ? setNearbySpots : undefined}
          venues={testMode ? venues : []}
          roleInvites={testMode ? roleInvites : []}
          setRoleInvites={setRoleInvites}
          volunteerShifts={testMode ? volunteerShifts : []}
          volunteerCheckIns={testMode ? volunteerCheckIns : []}
          setVolunteerCheckIns={setVolunteerCheckIns}
          stays={testMode ? stays : []}
          setStays={setStays}
          discordMessages={testMode ? discordMessages : []}
          setDiscordMessages={setDiscordMessages}
          platformConferences={testMode ? platformConferences : platformConferences.filter((c) => c.convenerName)}
          setPlatformConferences={setPlatformConferences}
        />
      ) : (
        <GoogleSignInGate
          requiredRole={surface}
          authSession={authSession}
          onAuthenticated={(session) => {
            setAuthSession(session);
            setActiveUserEmail(session.email);
            void refreshFromBackend();
          }}
          onSignOut={handleSignOut}
          onBackToAttendee={() => navigateSurface('attendee')}
        >
          <Suspense
            fallback={
              <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 1000, margin: '0 auto', width: '100%' }}>
                <SkeletonBlock height={36} width="240px" />
                <SkeletonBlock height={160} />
                <SkeletonBlock height={220} />
              </div>
            }
          >
            <DesktopPortals
              portal={surface}
              initialViewMode={organiserViewMode}
              attendees={attendees}
              setAttendees={setAttendees}
              sessions={sessions}
              setSessions={setSessions}
              posters={posters}
              setPosters={setPosters}
              transportRoutes={transportRoutes}
              setTransportRoutes={setTransportRoutes}
              nearbySpots={nearbySpots}
              setNearbySpots={setNearbySpots}
              venues={venues}
              setVenues={setVenues}
              volunteerShifts={volunteerShifts}
              setVolunteerShifts={setVolunteerShifts}
              volunteerCheckIns={volunteerCheckIns}
              roleInvites={roleInvites}
              setRoleInvites={setRoleInvites}
              idCardAccess={idCardAccess}
              setIdCardAccess={setIdCardAccess}
              exhibitionMap={exhibitionMap}
              setExhibitionMap={setExhibitionMap}
              onPreviewInvite={openInviteInAttendee}
              stays={stays}
              setStays={setStays}
              discordMessages={discordMessages}
              setDiscordMessages={setDiscordMessages}
              platformConferences={platformConferences}
              setPlatformConferences={setPlatformConferences}
            />
          </Suspense>
        </GoogleSignInGate>
      )}
    </div>
  );
};

export default App;
