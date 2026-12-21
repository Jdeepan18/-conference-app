import React, { Suspense, lazy, useEffect, useState } from 'react';
import { ArrowLeft, Monitor, Moon, ShieldCheck, Smartphone, Sun, User, Wifi, WifiOff } from 'lucide-react';
import { AttendeeApp } from './components/AttendeeApp';
import type { PortalKind } from './components/DesktopPortals';
import { DemoBadge, OfflineBanner, PhotonicsMark, SkeletonBlock } from './components/Primitives';
import {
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

  const [surface, setSurface] = useState<AppSurface | null>(null);
  const [previewFromOrganiser, setPreviewFromOrganiser] = useState(false);
  const [organiserViewMode, setOrganiserViewMode] = useState<'desktop' | 'app'>('app');
  const [inActiveConference, setInActiveConference] = useState<boolean>(true);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [activeUserEmail, setActiveUserEmail] = useState<string>(MY_PROFILE.email);
  const [attendees, setAttendees] = usePersistentState<AttendeeRecord[]>('ph26_attendees_v2', INITIAL_ATTENDEES);
  const [sessions, setSessions] = usePersistentState<ConferenceSession[]>('ph26_sessions_v2', DAY_1_SESSIONS);
  const [posters, setPosters] = usePersistentState<PosterItem[]>('ph26_posters_v2', INITIAL_POSTERS);
  const [transportRoutes, setTransportRoutes] = usePersistentState<TransportRoute[]>(
    'ph26_transport_v2',
    TRANSPORT_ROUTES
  );
  const [nearbySpots, setNearbySpots] = usePersistentState<NearbySpot[]>('ph26_nearby_v2', NEARBY_SPOTS);
  const [volunteerShifts, setVolunteerShifts] = usePersistentState<VolunteerShift[]>(
    'ph26_shifts_v3',
    INITIAL_VOLUNTEER_SHIFTS
  );
  const [volunteerCheckIns, setVolunteerCheckIns] = usePersistentState<VolunteerCheckIn[]>(
    'ph26_vol_checkins_v1',
    INITIAL_VOLUNTEER_CHECKINS
  );
  const [roleInvites, setRoleInvites] = usePersistentState<RoleInvite[]>('ph26_invites_v3', INITIAL_ROLE_INVITES);
  const [exhibitionMap, setExhibitionMap] = usePersistentState<string | null>('ph26_expo_map_v1', null);
  const [idCardAccess, setIdCardAccess] = usePersistentState<IdCardAccess>('ph26_idcard_access_v1', 'everyone');
  const [stays, setStays] = usePersistentState<StayAssignment[]>('ph26_stays_v2', INITIAL_STAYS);
  const [discordMessages, setDiscordMessages] = usePersistentState<DiscordMessage[]>(
    'ph26_discord_v3',
    INITIAL_DISCORD_MESSAGES
  );
  const [platformConferences, setPlatformConferences] = usePersistentState<PlatformConference[]>(
    'ph26_conferences_v2',
    INITIAL_PLATFORM_CONFERENCES
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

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
                  PHOTONICS 2026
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
                {inActiveConference ? 'Event: PHOTONICS 2026' : 'No Active Event (Profile · Wallet · QR)'}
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
              onClick={() => setSurface('attendee')}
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
              onClick={() => {
                setOrganiserViewMode('app');
                setSurface('organiser');
              }}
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
              onClick={() => {
                setOrganiserViewMode('desktop');
                setSurface('organiser');
              }}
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
              onClick={() => setSurface('admin')}
              style={{ width: '100%', minHeight: 44, borderRadius: 14, justifyContent: 'space-between' }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheck size={17} /> Open Admin Console
              </span>
              <span style={{ fontSize: 12 }}>Verify</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <div
        style={{
          background: '#0F1B26',
          color: '#ffffff',
          padding: '4px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 12,
          flexShrink: 0,
        }}
      >
        {previewFromOrganiser && surface === 'attendee' ? (
          <button
            type="button"
            onClick={() => {
              setPreviewFromOrganiser(false);
              setSurface('organiser');
            }}
            aria-label="Back to Organiser Studio"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: '#ffffff' }}
          >
            <ArrowLeft size={13} /> Organiser Studio
          </button>
        ) : (
          <span style={{ opacity: 0.8 }}>Testing Mode</span>
        )}
        <button
          type="button"
          onClick={() => {
            setPreviewFromOrganiser(false);
            setSurface(null);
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

      {isOffline && (
        <OfflineBanner
          lastUpdated="10:15"
          onRetry={() => setIsOffline(false)}
        />
      )}

      {surface === 'attendee' ? (
        <AttendeeApp
          activeUserEmail={activeUserEmail}
          setActiveUserEmail={setActiveUserEmail}
          inActiveConference={inActiveConference}
          attendees={attendees}
          setAttendees={setAttendees}
          sessions={sessions}
          setSessions={setSessions}
          idCardAccess={idCardAccess}
          exhibitionMap={exhibitionMap}
          posters={posters}
          transportRoutes={transportRoutes}
          setTransportRoutes={setTransportRoutes}
          nearbySpots={nearbySpots}
          setNearbySpots={setNearbySpots}
          roleInvites={roleInvites}
          setRoleInvites={setRoleInvites}
          volunteerShifts={volunteerShifts}
          volunteerCheckIns={volunteerCheckIns}
          setVolunteerCheckIns={setVolunteerCheckIns}
          stays={stays}
          setStays={setStays}
          discordMessages={discordMessages}
          setDiscordMessages={setDiscordMessages}
          platformConferences={platformConferences}
          setPlatformConferences={setPlatformConferences}
        />
      ) : (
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
      )}
    </div>
  );
};

export default App;
