import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BedDouble,
  Bell,
  BellRing,
  BookOpen,
  Bus,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Compass,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Hash,
  LayoutGrid,
  Linkedin,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  Pencil,
  Phone,
  Plus,
  QrCode,
  Search,
  Send,
  Star,
  Store,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
  Wallet as WalletIcon,
} from 'lucide-react';
import {
  ATTENDED_CONFERENCES,
  AttendedConference,
  AttendeeRecord,
  CAMPUS_VENUES,
  type CampusVenue,
  CONFERENCE_META,
  CONFERENCES_LIST,
  ConferenceSession,
  DAY_LABELS,
  DEMO_SCHEDULE_NAME,
  DEMO_SCHEDULE_TEXT,
  CONFERENCE_END_DATE,
  DiscordMessage,
  INITIAL_SAVED_CONTACTS,
  MY_PROFILE,
  NearbySpot,
  PlatformConference,
  PosterItem,
  RoleInvite,
  type IdCardAccess,
  volunteerAccess,
  stayPhase,
  SavedContact,
  STAY_PAYMENT_CONTACT,
  StayAssignment,
  TransportRoute,
  VolunteerCheckIn,
  VolunteerShift,
} from '../data/conferenceData';
import { Avatar, PhotonicsMark, QrPattern, StatusPill } from './Primitives';
import { matchAttendee } from '../utils/matchAttendee';
import { MAX_PDF_BYTES, csvCell, safeUrl } from '../utils/safe';
import { parseStayDate } from '../utils/stayImport';
import { VolunteerProgrammeEditor } from './VolunteerProgrammeEditor';
import { TransportEditor } from './TransportEditor';
import { NearbyEditor } from './NearbyEditor';
import { ExhibitionMapView } from './ExhibitionMapView';
import { parseScheduleText, type ParsedScheduleResult } from '../utils/pdfScheduleParser';
import { FileDropZone } from './FileDropZone';
import { QrScanner } from './LazyQrScanner';
import type { AttendeeProfileInput } from './AttendeeSignIn';

interface AttendeeAppProps {
  activeUserEmail: string;
  setActiveUserEmail: (email: string) => void;
  inActiveConference?: boolean;
  userProfile?: AttendeeProfileInput | null;
  cleanMode?: boolean;
  onSignOut?: () => void;
  attendees: AttendeeRecord[];
  setAttendees: React.Dispatch<React.SetStateAction<AttendeeRecord[]>>;
  sessions: ConferenceSession[];
  setSessions?: React.Dispatch<React.SetStateAction<ConferenceSession[]>>;
  idCardAccess?: IdCardAccess;
  exhibitionMap?: string | null;
  posters: PosterItem[];
  transportRoutes: TransportRoute[];
  setTransportRoutes?: React.Dispatch<React.SetStateAction<TransportRoute[]>>;
  nearbySpots: NearbySpot[];
  setNearbySpots?: React.Dispatch<React.SetStateAction<NearbySpot[]>>;
  venues?: CampusVenue[];
  roleInvites: RoleInvite[];
  setRoleInvites: React.Dispatch<React.SetStateAction<RoleInvite[]>>;
  volunteerShifts: VolunteerShift[];
  volunteerCheckIns: VolunteerCheckIn[];
  setVolunteerCheckIns: React.Dispatch<React.SetStateAction<VolunteerCheckIn[]>>;
  stays: StayAssignment[];
  setStays: React.Dispatch<React.SetStateAction<StayAssignment[]>>;
  discordMessages: DiscordMessage[];
  setDiscordMessages: React.Dispatch<React.SetStateAction<DiscordMessage[]>>;
  platformConferences: PlatformConference[];
  setPlatformConferences: React.Dispatch<React.SetStateAction<PlatformConference[]>>;
}

type TabId = 'today' | 'transport' | 'nearby' | 'wallet' | 'volunteer' | 'programme' | 'exhibitor' | 'profile' | 'qr-scan';
type Route =
  | { name: 'tab'; tab: TabId }
  | { name: 'full-timetable' }
  | { name: 'session'; sessionId: string }
  | { name: 'venues' }
  | { name: 'exhibition' }
  | { name: 'my-qr' }
  | { name: 'explore' }
  | { name: 'profile' }
  | { name: 'contact'; contactId: string }
  | { name: 'volunteer-chat' }
  | { name: 'all-passes' };

const CONTACTS_STORAGE_KEY = 'astro26_contacts_v1';

type MySessionRole = 'presenter' | 'poster' | 'chair';

const SESSION_ROLE_META: Record<MySessionRole, { label: string; badge: string; color: string }> = {
  presenter: { label: 'Presenter (Talk)', badge: 'YOUR TALK', color: '#e11d48' },
  poster: { label: 'My Poster', badge: 'YOUR POSTER', color: '#7c3aed' },
  chair: { label: 'Session Chair', badge: 'CHAIR', color: '#d97706' },
};

const isPosterSession = (s: ConferenceSession) =>
  s.category === 'poster' || /\bposter\b/i.test(`${s.title} ${s.track ?? ''}`);

const isBreakSession = (s: ConferenceSession) =>
  s.category === 'break' ||
  /\b(?:tea|hi-?tea|high\s+tea|coffee|refreshments?|breakfast|lunch|dinner|banquet|networking\s+break|registration|check-?in)\b/i.test(
    s.title
  );

const getAllowedRolesForSession = (s: ConferenceSession): MySessionRole[] => {
  if (isBreakSession(s)) return [];
  if (isPosterSession(s)) return ['poster', 'chair'];
  return ['presenter', 'chair'];
};

const getEffectiveSessionRole = (
  s: ConferenceSession,
  roles: Record<string, MySessionRole>
): MySessionRole | undefined => {
  const role = roles[s.id];
  if (!role) return undefined;
  return getAllowedRolesForSession(s).includes(role) ? role : undefined;
};

const triggerHaptic = () => {
  // Use Capacitor Haptics when running inside iOS/Android native shell
  const cap = (window as unknown as { Capacitor?: { Plugins?: { Haptics?: { impact?: (opts: { style: string }) => void } } } }).Capacitor;
  cap?.Plugins?.Haptics?.impact?.({ style: 'LIGHT' });
};

const calcDurationMins = (start: string, end: string) => {
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return null;
  const diff = eh * 60 + em - (sh * 60 + sm);
  return diff > 0 ? diff : null;
};

const groupByTimeSlot = (sessions: ConferenceSession[]) => {
  const groups: { timeKey: string; start: string; end: string; items: ConferenceSession[] }[] = [];
  for (const s of sessions) {
    const key = `${s.start}-${s.end}`;
    const existing = groups.find((g) => g.timeKey === key);
    if (existing) {
      existing.items.push(s);
    } else {
      groups.push({ timeKey: key, start: s.start, end: s.end, items: [s] });
    }
  }
  return groups;
};

export const AttendeeApp: React.FC<AttendeeAppProps> = ({
  activeUserEmail,
  inActiveConference = true,
  attendees,
  setAttendees,
  sessions,
  posters,
  transportRoutes,
  setTransportRoutes,
  nearbySpots,
  setNearbySpots,
  venues = CAMPUS_VENUES,
  roleInvites,
  setSessions,
  idCardAccess = 'everyone',
  exhibitionMap = null,
  volunteerShifts,
  volunteerCheckIns,
  setVolunteerCheckIns,
  stays,
  setStays,
  discordMessages,
  setDiscordMessages,
  platformConferences,
  setPlatformConferences,
  userProfile,
  cleanMode = false,
  onSignOut,
}) => {
  const effectiveProfile = userProfile
    ? {
        name: userProfile.name,
        email: userProfile.email,
        phone: userProfile.phone || '',
        college: userProfile.college || '',
        location: userProfile.location || '',
        role: userProfile.role || 'Delegate',
        researchFocus: userProfile.researchFocus || '',
        linkedin: userProfile.linkedin || '',
        orcid: userProfile.orcid || '',
        scholar: userProfile.googleScholar || '',
      }
    : MY_PROFILE;
  const isVolOnLaunch = roleInvites.some(
    (i) => i.email.toLowerCase() === activeUserEmail.trim().toLowerCase() && i.role === 'volunteer'
  );
  const [history, setHistory] = useState<Route[]>([
    { name: 'tab', tab: !inActiveConference ? 'profile' : isVolOnLaunch ? 'volunteer' : 'today' },
  ]);
  const [navDir, setNavDir] = useState<'push' | 'pop' | 'tab'>('tab');
  const [addContactOpen, setAddContactOpen] = useState(false);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [checkInScanOpen, setCheckInScanOpen] = useState(false);
  const walletSwipeStartX = useRef<number | null>(null);
  const [walletDragX, setWalletDragX] = useState(0);
  const [walletSlideDir, setWalletSlideDir] = useState<'left' | 'right' | null>(null);

  useEffect(() => {
    setNavDir('tab');
    setHistory([{ name: 'tab', tab: !inActiveConference ? 'profile' : isVolOnLaunch ? 'volunteer' : 'today' }]);
  }, [inActiveConference, isVolOnLaunch]);

  const [selectedDay, setSelectedDay] = useState<0 | 1 | 2 | 3 | 4>(1);
  const [agendaFilter, setAgendaFilter] = useState<'all' | 'starred'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'plenary' | 'talk' | 'poster' | 'meal'>('all');
  const [homeSearch, setHomeSearch] = useState('');
  const [posterSearch, setPosterSearch] = useState('');
  const [posterTrackFilter, setPosterTrackFilter] = useState<string>('All');
  const [posterLimit, setPosterLimit] = useState(25);
  const [starredPosterIds, setStarredPosterIds] = useState<Record<string, boolean>>({});
  const [starredIds, setStarredIds] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem('astro26_starred_v1');
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      // Ignore storage errors
    }
    return {};
  });
  const [reminders, setReminders] = useState<Record<string, boolean>>({});
  const [mySessionRoles, setMySessionRoles] = useState<Record<string, MySessionRole>>(() => {
    try {
      const raw = window.localStorage.getItem('ph26_my_session_roles_v1');
      if (raw) return JSON.parse(raw) as Record<string, MySessionRole>;
    } catch {
      // Ignore storage errors
    }
    return {};
  });
  const [presenterPickerOpen, setPresenterPickerOpen] = useState(false);

  const toggleMySessionRole = (session: ConferenceSession, role: MySessionRole) => {
    setMySessionRoles((prev) => {
      const next = { ...prev };
      if (next[session.id] === role) {
        delete next[session.id];
        showToast(`Removed from ${SESSION_ROLE_META[role].label}`);
      } else {
        next[session.id] = role;
        setReminders((r) => ({ ...r, [session.id]: true }));
        setStarredIds((s) => ({ ...s, [session.id]: true }));
        showToast(`Marked as ${SESSION_ROLE_META[role].label} · Reminder set`);
      }
      try {
        window.localStorage.setItem('ph26_my_session_roles_v1', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    triggerHaptic();
  };
  const [sessionNotes, setSessionNotes] = useState<Record<string, string>>(() => {
    try {
      const raw = window.localStorage.getItem('ph26_session_notes_v1');
      if (raw) return JSON.parse(raw) as Record<string, string>;
    } catch {
      // Ignore storage errors
    }
    return {};
  });
  const [ttDay, setTtDay] = useState<'all' | 0 | 1 | 2 | 3 | 4>('all');
  const [ttSearch, setTtSearch] = useState('');
  const [ttType, setTtType] = useState('All');
  const [ttRoom, setTtRoom] = useState('');
  const [ttSpeaker, setTtSpeaker] = useState('');
  const [ttFavOnly, setTtFavOnly] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [formatFilter, setFormatFilter] = useState<'All' | 'In person' | 'Online'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileCollege, setProfileCollege] = useState(() => {
    if (userProfile) return userProfile.college;
    try { return window.localStorage.getItem('ph26_profile_college') || MY_PROFILE.college; } catch { return MY_PROFILE.college; }
  });
  const [profileLocation, setProfileLocation] = useState(() => {
    if (userProfile) return userProfile.location;
    try { return window.localStorage.getItem('ph26_profile_location') || MY_PROFILE.location; } catch { return MY_PROFILE.location; }
  });
  const [profileInterests, setProfileInterests] = useState(() => {
    if (userProfile) return userProfile.researchFocus;
    try { return window.localStorage.getItem('ph26_profile_interests') || 'Astrophysics, Adaptive Optics, Exoplanets, Interferometry'; } catch { return 'Astrophysics, Adaptive Optics, Exoplanets, Interferometry'; }
  });
  const [profilePhone, setProfilePhone] = useState(() => {
    if (userProfile) return userProfile.phone;
    try { return window.localStorage.getItem('ph26_profile_phone') || ''; } catch { return ''; }
  });
  const [profileWebsite, setProfileWebsite] = useState(() => {
    try { return window.localStorage.getItem('ph26_profile_website') || ''; } catch { return ''; }
  });
  const [draftCollege, setDraftCollege] = useState(profileCollege);
  const [draftLocation, setDraftLocation] = useState(profileLocation);
  const [draftInterests, setDraftInterests] = useState(profileInterests);
  const [draftPhone, setDraftPhone] = useState(profilePhone);
  const [draftWebsite, setDraftWebsite] = useState(profileWebsite);
  const [registerConfOpen, setRegisterConfOpen] = useState(false);
  const [selectedExploreConf, setSelectedExploreConf] = useState<
    | {
        name: string;
        category?: string;
        dates: string;
        host: string;
        format?: string;
        status: string;
        convener?: string;
        isSubmitted?: boolean;
      }
    | null
  >(null);
  const [personalConfName, setPersonalConfName] = useState<string>(() => {
    try {
      return window.localStorage.getItem(cleanMode ? 'astro26_clean_personal_conf_name' : 'ph26_personal_conf_name') || '';
    } catch {
      return '';
    }
  });
  const [personalScheduleVersion, setPersonalScheduleVersion] = useState<number>(() => {
    try {
      return Number(window.localStorage.getItem(cleanMode ? 'astro26_clean_personal_sched_ver' : 'ph26_personal_sched_ver') || '0');
    } catch {
      return 0;
    }
  });
  const [personalSessions, setPersonalSessions] = useState<ConferenceSession[]>(() => {
    try {
      const raw = window.localStorage.getItem(cleanMode ? 'astro26_clean_personal_sessions_v1' : 'ph26_personal_sessions_v1');
      if (raw) return JSON.parse(raw) as ConferenceSession[];
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [personalPosters, setPersonalPosters] = useState<PosterItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(cleanMode ? 'astro26_clean_personal_posters_v1' : 'ph26_personal_posters_v1');
      if (raw) return JSON.parse(raw) as PosterItem[];
    } catch {
      // Ignore storage errors
    }
    return [];
  });
  const [uploadPreview, setUploadPreview] = useState<ParsedScheduleResult | null>(null);
  const [uploadSchedOpen, setUploadSchedOpen] = useState(false);
  const [uploadSchedName, setUploadSchedName] = useState(cleanMode ? '' : DEMO_SCHEDULE_NAME);
  const [uploadSchedText, setUploadSchedText] = useState(cleanMode ? '' : DEMO_SCHEDULE_TEXT);
  const [draftConfReg, setDraftConfReg] = useState({
    name: '',
    dates: '',
    location: '',
    convenerName: '',
    convenerEmail: activeUserEmail,
    convenerAffiliation: '',
  });
  const [expandedRoute, setExpandedRoute] = useState<string | null>('rgia-orr');
  const [contactSearch, setContactSearch] = useState('');
  const [selectedWalletPassId, setSelectedWalletPassId] = useState<string>('current');
  const [attendedConfs, setAttendedConfs] = useState<AttendedConference[]>(() => {
    if (cleanMode) {
      try {
        const raw = window.localStorage.getItem('astro26_clean_attended_v1');
        if (raw) return JSON.parse(raw) as AttendedConference[];
      } catch {
        // Ignore
      }
      return [];
    }
    try {
      const raw = window.localStorage.getItem('astro26_attended_confs_v1');
      if (raw) return JSON.parse(raw) as AttendedConference[];
    } catch {
      // Ignore storage errors
    }
    return ATTENDED_CONFERENCES;
  });
  const [confModalTarget, setConfModalTarget] = useState<'new' | string | null>(null);
  const [draftConf, setDraftConf] = useState<{
    name: string;
    dates: string;
    location: string;
    role: AttendedConference['role'];
    presentationType: NonNullable<AttendedConference['presentationType']>;
    paperTitle: string;
    abstractText: string;
    certificateFileName: string;
    posterFileName: string;
  }>({
    name: '',
    dates: '',
    location: '',
    role: 'Presenter',
    presentationType: 'Poster',
    paperTitle: '',
    abstractText: '',
    certificateFileName: '',
    posterFileName: '',
  });

  // Volunteer Hub state
  const [volChannel, setVolChannel] = useState<DiscordMessage['channel']>('check-in-desk');
  const [readChannelCounts, setReadChannelCounts] = useState<Record<DiscordMessage['channel'], number>>({
    'check-in-desk': 0,
    'hall-auditorium-1': 0,
    'accommodation-desk': 0,
    'general-ops': 0,
  });
  const selectVolChannel = (ch: DiscordMessage['channel']) => {
    setVolChannel(ch);
    const total = discordMessages.filter((m) => m.channel === ch).length;
    setReadChannelCounts((prev) => ({ ...prev, [ch]: total }));
  };
  const getUnreadCount = (ch: DiscordMessage['channel']) => {
    const total = discordMessages.filter((m) => m.channel === ch).length;
    return Math.max(0, total - (readChannelCounts[ch] ?? 0));
  };
  const [chatInput, setChatInput] = useState('');
  const [volCheckInSearch, setVolCheckInSearch] = useState('');
  const [volStaySearch, setVolStaySearch] = useState('');
  const [volNewStayOpen, setVolNewStayOpen] = useState(false);
  const [volDraftStay, setVolDraftStay] = useState({ attendeeName: '', attendeeEmail: '', venue: 'IITH Guest House', room: '', contactPhone: '' });
  const [showVolTeam, setShowVolTeam] = useState(false);

  // Exhibitor tab subview
  const [exSubTab, setExSubTab] = useState<'overview' | 'booth' | 'leads'>('overview');

  const [newContact, setNewContact] = useState({
    name: '',
    phone: '',
    email: '',
    college: '',
    location: '',
    conference: 'ASTROPHYSICS 2026',
    linkedin: '',
    orcid: '',
    scholar: '',
    notes: '',
  });

  const [contacts, setContacts] = useState<SavedContact[]>(() => {
    if (cleanMode) {
      try {
        const raw = window.localStorage.getItem('astro26_clean_contacts_v1');
        if (raw) return JSON.parse(raw) as SavedContact[];
      } catch {
        // Ignore
      }
      return [];
    }
    try {
      const raw = window.localStorage.getItem(CONTACTS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as SavedContact[];
    } catch {
      // Ignore storage errors
    }
    return INITIAL_SAVED_CONTACTS;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(cleanMode ? 'astro26_clean_attended_v1' : 'astro26_attended_confs_v1', JSON.stringify(attendedConfs));
    } catch {
      // Ignore storage errors
    }
  }, [attendedConfs, cleanMode]);

  const openAddConference = () => {
    setDraftConf({
      name: '',
      dates: '',
      location: '',
      role: 'Presenter',
      presentationType: 'Poster',
      paperTitle: '',
      abstractText: '',
      certificateFileName: '',
      posterFileName: '',
    });
    setConfModalTarget('new');
  };

  const openEditConference = (conf: AttendedConference) => {
    setDraftConf({
      name: conf.name,
      dates: conf.dates,
      location: conf.location,
      role: conf.role,
      presentationType: conf.presentationType ?? 'Poster',
      paperTitle: conf.paperTitle ?? '',
      abstractText: conf.abstractText ?? '',
      certificateFileName: conf.certificateFileName ?? '',
      posterFileName: conf.posterFileName ?? '',
    });
    setConfModalTarget(conf.id);
  };

  const handleSaveConference = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftConf.name.trim()) return;
    const certStatus = draftConf.certificateFileName.trim() ? 'Certificate attached' : 'Archived';
    if (confModalTarget && confModalTarget !== 'new') {
      setAttendedConfs((prev) =>
        prev.map((c) =>
          c.id === confModalTarget
            ? {
              ...c,
              name: draftConf.name.trim(),
              dates: draftConf.dates.trim() || c.dates,
              location: draftConf.location.trim() || c.location,
              role: draftConf.role,
              presentationType: draftConf.presentationType,
              paperTitle: draftConf.paperTitle.trim() || undefined,
              abstractText: draftConf.abstractText.trim() || undefined,
              certificateFileName: draftConf.certificateFileName.trim() || undefined,
              posterFileName: draftConf.posterFileName.trim() || undefined,
              certificateStatus: certStatus,
            }
            : c
        )
      );
      showToast('Updated conference paper & files');
    } else {
      const id = `conf-${Date.now()}`;
      const newConf: AttendedConference = {
        id,
        name: draftConf.name.trim(),
        dates: draftConf.dates.trim() || 'TBA',
        location: draftConf.location.trim() || 'Venue TBA',
        role: draftConf.role,
        presentationType: draftConf.presentationType,
        paperTitle: draftConf.paperTitle.trim() || undefined,
        abstractText: draftConf.abstractText.trim() || undefined,
        certificateFileName: draftConf.certificateFileName.trim() || undefined,
        posterFileName: draftConf.posterFileName.trim() || undefined,
        certificateStatus: certStatus,
      };
      setAttendedConfs((prev) => [newConf, ...prev]);
      setSelectedWalletPassId(id);
      showToast('Added conference to Wallet');
    }
    setConfModalTarget(null);
  };

  useEffect(() => {
    try {
      window.localStorage.setItem('astro26_starred_v1', JSON.stringify(starredIds));
    } catch {
      // Ignore storage errors
    }
  }, [starredIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem('ph26_session_notes_v1', JSON.stringify(sessionNotes));
    } catch {
      // Ignore storage errors
    }
  }, [sessionNotes]);

  useEffect(() => {
    if (!uploadSchedOpen) return;
    setUploadPreview(parseScheduleText(uploadSchedText, selectedDay));
  }, [uploadSchedOpen, uploadSchedText, selectedDay]);

  const parseAndApplyPersonalSchedule = (raw: string, title: string) => {
    const result = parseScheduleText(raw, selectedDay);
    const parsed: ConferenceSession[] = result.sessions.map((s) => {
      const prevMatch = personalSessions.find(
        (ps) => ps.title.toLowerCase() === s.title.toLowerCase()
      );
      const changed =
        prevMatch && (prevMatch.start !== s.start || prevMatch.end !== s.end || prevMatch.venue !== s.venue);

      return {
        ...s,
        accentColor: changed ? '#9A4A06' : s.accentColor,
        venueChanged: changed
          ? {
              newVenue: `${s.venue} (${s.start}–${s.end})`,
              oldVenue: `${prevMatch.venue} (${prevMatch.start}–${prevMatch.end})`,
              note: `Updated in v${personalScheduleVersion + 1}: moved from ${prevMatch.venue} (${prevMatch.start}–${prevMatch.end}) to ${s.venue} (${s.start}–${s.end}).`,
            }
          : undefined,
      };
    });

    if (parsed.length === 0) {
      showToast('No schedule lines found. Use: HH:MM-HH:MM | Title | Venue | Speaker | Chair');
      return;
    }

    const nextVer = personalScheduleVersion + 1;
    const updatedCount = parsed.filter((p) => p.venueChanged).length;
    const cleanName = title.trim() || 'My Conference';
    setPersonalConfName(cleanName);
    setPersonalScheduleVersion(nextVer);
    setPersonalSessions(parsed);
    if (parsed.length > 0) {
      setSelectedDay(parsed[0].day);
    }
    setPersonalPosters(result.posters);
    try {
      window.localStorage.setItem(cleanMode ? 'astro26_clean_personal_conf_name' : 'ph26_personal_conf_name', cleanName);
      window.localStorage.setItem(cleanMode ? 'astro26_clean_personal_sched_ver' : 'ph26_personal_sched_ver', String(nextVer));
      window.localStorage.setItem(cleanMode ? 'astro26_clean_personal_sessions_v1' : 'ph26_personal_sessions_v1', JSON.stringify(parsed));
      window.localStorage.setItem(cleanMode ? 'astro26_clean_personal_posters_v1' : 'ph26_personal_posters_v1', JSON.stringify(result.posters));
    } catch {
      // Ignore storage errors
    }
    setUploadSchedOpen(false);
    triggerHaptic();
    switchTab('today');
    const bits = [
      `${parsed.length} session(s)`,
      result.stats.venueCount > 0 ? `${result.stats.venueCount} venue(s)` : '',
      result.stats.chairsDetected > 0 ? `${result.stats.chairsDetected} chair(s)` : '',
      result.posters.length > 0 ? `${result.posters.length} poster(s)` : '',
      updatedCount > 0 ? `${updatedCount} changed` : '',
    ].filter(Boolean);
    showToast(
      nextVer === 1
        ? `Schedule v1 loaded · ${bits.join(', ')}`
        : `Updated to Schedule v${nextVer} · ${bits.join(', ')}`
    );
  };

  const processPersonalScheduleFile = async (file: File) => {
    if (file.size > MAX_PDF_BYTES) {
      showToast('That file is larger than 15 MB.');
      return;
    }
    const lower = file.name.toLowerCase();
    if (
      !lower.endsWith('.pdf') &&
      !lower.endsWith('.csv') &&
      !lower.endsWith('.txt') &&
      file.type !== 'application/pdf' &&
      !file.type.startsWith('text/')
    ) {
      showToast('Please drop a PDF, CSV, or TXT schedule file.');
      return;
    }
    try {
      const { extractTextFromFile, normalizeScheduleLines } = await import('../utils/pdfScheduleParser');
      const rawText = await extractTextFromFile(file);
      const cleaned = normalizeScheduleLines(rawText);
      if (cleaned) {
        setUploadSchedText(cleaned);
        showToast(`Extracted readable schedule from ${file.name}. Review and click Apply Schedule.`);
      } else {
        showToast(`No readable text found in ${file.name} (if scanned image, paste rows below).`);
      }
    } catch {
      showToast(`Could not parse ${file.name}. Try CSV/text or paste rows below.`);
    }
  };

  const toggleStar = (session: ConferenceSession) => {
    setStarredIds((prev) => {
      const next = !prev[session.id];
      showToast(next ? `Saved "${session.title}" to My Agenda` : 'Removed from My Agenda');
      return { ...prev, [session.id]: next };
    });
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(cleanMode ? 'astro26_clean_contacts_v1' : CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
    } catch {
      // Ignore storage errors
    }
  }, [contacts]);

  // Invite-gated roles for the active signed-in email
  const normalizedEmail = activeUserEmail.trim().toLowerCase();
  const hasVolunteerRole = roleInvites.some((i) => i.email.toLowerCase() === normalizedEmail && i.role === 'volunteer');
  const myVolunteerInvite = roleInvites.find((i) => i.email.toLowerCase() === normalizedEmail && i.role === 'volunteer');
  const volAccess = volunteerAccess(myVolunteerInvite, idCardAccess);
  const [editTransport, setEditTransport] = useState(false);
  const [editNearby, setEditNearby] = useState(false);
  const hasExhibitorRole = roleInvites.some((i) => i.email.toLowerCase() === normalizedEmail && i.role === 'exhibitor');

  // Matching poster, attendee record & stay for the signed-in attendee
  const myAttendee = attendees.find((a) => a.email.toLowerCase() === normalizedEmail);
  const myPoster = posters.find((p) => p.email.toLowerCase() === normalizedEmail);
  const myStayRecord = stays.find((s) => s.attendeeEmail.toLowerCase() === normalizedEmail);
  // Stay details belong to the conference. Outside it, show them only when the
  // person has deliberately stayed on past the last conference day.
  const stayRunsPastConference =
    !!myStayRecord &&
    (!!myStayRecord.extensionRequested ||
      (parseStayDate(myStayRecord.checkOut)?.getTime() ?? 0) > (parseStayDate(CONFERENCE_END_DATE)?.getTime() ?? Infinity));
  const myStay = myStayRecord && (inActiveConference || stayRunsPastConference) ? myStayRecord : undefined;

  const myVolunteerShift = volunteerShifts.find(
    (vs) =>
      vs.volunteer.toLowerCase() === (myAttendee?.name ?? '').toLowerCase() ||
      (normalizedEmail.includes('rohan') && vs.volunteer.toLowerCase().includes('rohan'))
  );
  const myVolunteerName =
    myVolunteerInvite?.name ??
    myVolunteerShift?.volunteer ??
    (normalizedEmail.includes('rohan') ? 'Rohan Verma' : myAttendee?.name ?? activeUserEmail.split('@')[0]);
  const myMentions = hasVolunteerRole
    ? discordMessages.filter((m) => {
      const txt = m.text.toLowerCase();
      const first = myVolunteerName.split(' ')[0].toLowerCase();
      return txt.includes(`@${myVolunteerName.toLowerCase()}`) || txt.includes(`@${first}`) || txt.includes('@all');
    })
    : [];

  const current = history[history.length - 1];
  const isSubRoute = current.name !== 'tab';
  const activeTab: TabId =
    current.name === 'tab'
      ? current.tab
      : current.name === 'contact'
        ? 'wallet'
        : current.name === 'volunteer-chat'
          ? 'volunteer'
          : 'today';

  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);
  const homeTab: TabId = inActiveConference ? 'today' : 'profile';
  const navStateRef = useRef({ history, activeTab, homeTab, exitConfirmOpen });
  navStateRef.current = { history, activeTab, homeTab, exitConfirmOpen };

  useEffect(() => {
    // Establish initial history state: guard (for exit prompt) -> home tab
    try {
      const baseState = window.history.state;
      if (!baseState || !baseState.astroTab) {
        window.history.replaceState({ astroGuard: true }, '', window.location.href);
        window.history.pushState({ astroTab: homeTab }, '', window.location.href);
      }
    } catch {
      // ignore if History API is unavailable
    }

    const onPopState = (e: PopStateEvent) => {
      const s = navStateRef.current;
      const st = e.state as { astroGuard?: boolean; astroTab?: TabId; astroSub?: boolean } | null;

      if (s.exitConfirmOpen) {
        setExitConfirmOpen(false);
        return;
      }

      if (st?.astroSub && s.history.length > 1) {
        setNavDir('pop');
        setHistory((prev) => prev.slice(0, -1));
        return;
      }

      if (st?.astroTab) {
        setNavDir('tab');
        setHistory([{ name: 'tab', tab: st.astroTab }]);
        return;
      }

      if (s.history.length > 1) {
        setNavDir('pop');
        setHistory((prev) => prev.slice(0, -1));
        return;
      }

      if (s.activeTab !== s.homeTab) {
        setNavDir('tab');
        setHistory([{ name: 'tab', tab: s.homeTab }]);
        return;
      }

      // Landed on the guard entry while already on Home/Today: prompt before exiting
      setExitConfirmOpen(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [homeTab]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const pushRoute = (route: Route) => {
    triggerHaptic();
    setNavDir('push');
    setHistory((prev) => [...prev, route]);
    try {
      // Push AFTER current frame so Chrome's back preview captures the previous screen
      window.history.pushState({ astroSub: true }, '', window.location.href);
    } catch {
      // ignore
    }
  };

  const goBack = () => {
    triggerHaptic();
    if (history.length > 1 || activeTab !== homeTab) {
      window.history.back();
    } else {
      setExitConfirmOpen(true);
    }
  };

  const switchTab = (tab: TabId) => {
    triggerHaptic();
    if (tab === activeTab && history.length === 1) return;
    setNavDir('tab');
    setHistory([{ name: 'tab', tab }]);
    try {
      if (tab === homeTab) {
        // Returning to Home/Today: update current entry cleanly without stacking duplicates
        window.history.replaceState({ astroTab: tab }, '', window.location.href);
      } else {
        // Navigating away from Home/Today: push so Android Chrome snapshots Today as the Back preview!
        window.history.pushState({ astroTab: tab }, '', window.location.href);
      }
    } catch {
      // ignore
    }
  };

  const toggleReminder = (session: ConferenceSession) => {
    triggerHaptic();
    const next = !reminders[session.id];
    setReminders((prev) => ({ ...prev, [session.id]: next }));
    showToast(next ? `Reminder set for ${session.start} IST` : 'Reminder removed');
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContact.name.trim() || !newContact.phone.trim()) return;
    const item: SavedContact = {
      id: `c-${Date.now()}`,
      name: newContact.name.trim(),
      phone: newContact.phone.trim(),
      email: newContact.email.trim() || 'Not provided',
      college: newContact.college.trim() || 'Independent / Industry',
      location: newContact.location.trim() || 'India',
      role: 'Connection',
      conference: newContact.conference.trim() || 'ASTROPHYSICS 2026',
      linkedin: newContact.linkedin.trim() || undefined,
      orcid: newContact.orcid.trim() || undefined,
      scholar: newContact.scholar.trim() || undefined,
      notes: newContact.notes.trim() || 'Met during conference networking.',
      savedAt: 'Saved just now',
    };
    setContacts((prev) => [item, ...prev]);
    setNewContact({
      name: '',
      phone: '',
      email: '',
      college: '',
      location: '',
      conference: 'ASTROPHYSICS 2026',
      linkedin: '',
      orcid: '',
      scholar: '',
      notes: '',
    });
    setAddContactOpen(false);
    showToast(`Saved ${item.name} to Connections`);
  };

  const simulateQrScan = () => {
    triggerHaptic();
    setNewContact({
      name: 'Karthik Rao',
      phone: '+91 94430 88215',
      email: 'karthik.rao.vit@gmail.com',
      college: 'VIT Vellore',
      location: 'Vellore, Tamil Nadu',
      conference: 'ASTROPHYSICS 2026',
      linkedin: 'linkedin.com/in/karthik-rao-astro',
      orcid: '0000-0002-7741-9920',
      scholar: 'scholar.google.com/citations?user=karthik-rao',
      notes: 'Poster Board P-04 · Adaptive optics & wavefront sensing.',
    });
  };

  const handleSendDiscordMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setDiscordMessages((prev) => [
      ...prev,
      {
        id: `dm-${Date.now()}`,
        channel: volChannel,
        author: myVolunteerName,
        role: myVolunteerShift ? 'Team Lead' : 'Volunteer',
        text: chatInput.trim(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setChatInput('');
  };

  const animClass =
    navDir === 'push' ? 'screen-animate-push' : navDir === 'pop' ? 'screen-animate-pop' : 'screen-animate-tab';

  const renderTimeSlotGroup = (group: { timeKey: string; start: string; end: string; items: ConferenceSession[] }) => {
    const isParallel = group.items.length > 1;
    if (!isParallel) {
      const s = group.items[0];
      const myRole = getEffectiveSessionRole(s, mySessionRoles);
      const roleMeta = myRole ? SESSION_ROLE_META[myRole] : null;
      return (
        <button
          key={s.id}
          type="button"
          className="schedule-card"
          style={
            roleMeta
              ? {
                  background: `color-mix(in srgb, ${roleMeta.color} 10%, var(--color-bg-surface))`,
                  borderColor: `color-mix(in srgb, ${roleMeta.color} 45%, var(--color-border-default))`,
                }
              : undefined
          }
          onClick={() => pushRoute({ name: 'session', sessionId: s.id })}
        >
          <span className="accent-bar" style={{ background: roleMeta ? roleMeta.color : s.accentColor, width: roleMeta ? 5 : undefined }} />
          <div style={{ width: 46, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
              {s.start}
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
              {s.end}
            </span>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {roleMeta && (
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    letterSpacing: '0.03em',
                    padding: '2px 6px',
                    borderRadius: 999,
                    background: roleMeta.color,
                    color: '#ffffff',
                    flexShrink: 0,
                  }}
                >
                  {roleMeta.badge}
                </span>
              )}
              <span
                style={{
                  fontSize: 14,
                  fontWeight: roleMeta ? 700 : 600,
                  color: 'var(--text-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {s.title}
              </span>
              {starredIds[s.id] && <Star size={12} fill="#eab308" color="#eab308" style={{ flexShrink: 0 }} />}
              {s.isOngoing && (
                <StatusPill tone="blue">
                  <span className="live-beacon" /> Live
                </StatusPill>
              )}
            </div>
            <span style={{ fontSize: 12, color: s.venueChanged ? 'var(--color-action-primary)' : 'var(--text-secondary)' }}>
              {s.venueChanged ? `${s.venue} · Venue changed` : s.venue}
            </span>
          </div>
          <ChevronRight size={18} color={roleMeta ? roleMeta.color : '#94a3b8'} />
        </button>
      );
    }

    return (
      <div
        key={group.timeKey}
        className="parallel-group-card"
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#312e81', fontVariantNumeric: 'tabular-nums' }}>
            {group.start}–{group.end} IST
          </span>
          <StatusPill tone="indigo">{group.items.length} parallel sessions</StatusPill>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {group.items.map((s) => (
            <button
              key={s.id}
              type="button"
              className="schedule-card is-parallel"
              style={{ padding: '9px 12px 9px 10px' }}
              onClick={() => pushRoute({ name: 'session', sessionId: s.id })}
            >
              <span className="accent-bar" style={{ background: s.accentColor }} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: s.accentColor }}>
                    {s.track ?? 'PARALLEL TRACK'}
                  </span>
                  {starredIds[s.id] && <Star size={11} fill="#eab308" color="#eab308" />}
                  {s.isOngoing && (
                    <StatusPill tone="blue">
                      <span className="live-beacon" /> Live
                    </StatusPill>
                  )}
                </div>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {s.title}
                </span>
                <span style={{ fontSize: 12, color: s.venueChanged ? 'var(--color-action-primary)' : 'var(--text-secondary)' }}>
                  {s.venueChanged ? `${s.venue} · Venue changed` : s.venue}
                </span>
              </div>
              <ChevronRight size={16} color="#94a3b8" />
            </button>
          ))}
        </div>
      </div>
    );
  };

  const renderAppBar = () => {
    if (current.name === 'tab' && current.tab === 'today') {
      const stayEnding = myStay?.status === 'Ending soon';
      const hasAlert = stayEnding || (hasVolunteerRole && myMentions.length > 0);
      const displayName = myAttendee?.name ?? effectiveProfile.name;
      return (
        <header className="app-bar" style={{ minHeight: 58, padding: '6px 16px' }}>
          <button
            type="button"
            onClick={() => pushRoute({ name: 'profile' })}
            style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', minWidth: 0 }}
            aria-label={hasAlert ? 'Open Profile (new notification)' : 'Open Profile'}
          >
            <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
              <Avatar name={displayName} size={36 as unknown as 32} />
              {hasAlert && (
                <span
                  title={stayEnding ? 'Stay ending soon' : 'New tag for you'}
                  aria-label="New notification"
                  style={{
                    position: 'absolute',
                    top: -1,
                    right: -1,
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    background: 'var(--color-danger)',
                    border: '2px solid var(--color-bg-surface)',
                  }}
                />
              )}
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {displayName}
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.2 }}>
                {profileLocation || effectiveProfile.location || effectiveProfile.college}
              </div>
            </div>
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <button
              type="button"
              aria-label="Explore conferences"
              title="Explore conferences"
              onClick={() => pushRoute({ name: 'explore' })}
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                background: 'var(--color-bg-subtle)',
                border: '1px solid var(--color-border-default)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-action-primary)',
              }}
            >
              <Compass size={17} strokeWidth={1.75} />
            </button>
          </div>
        </header>
      );
    }

    const titleMap: Record<string, string> = {
      'full-timetable': 'Full timetable',
      session: 'Session details',
      venues: 'Campus locations',
      exhibition: 'Exhibition',
      'my-qr': 'My Connect QR',
      explore: 'Explore conferences',
      profile: 'Profile',
      'qr-scan': 'QR Scan',
      contact: 'Connection profile',
      transport: 'How to reach IIT Hyderabad',
      nearby: 'Nearby & Refreshments',
      wallet: 'Conference Wallet',
      'all-passes': 'Your Passes',
      volunteer: 'Volunteer Hub',
      programme: 'Edit programme',
      'volunteer-chat': 'Team Channels',
      exhibitor: 'Exhibitor Booth',
    };
    const key = current.name === 'tab' ? current.tab : current.name;

    return (
      <header className="app-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {isSubRoute && (
            <button type="button" className="icon-back-btn" aria-label="Back" onClick={goBack}>
              <ChevronLeft size={20} />
            </button>
          )}
          <h1 className="app-bar-title">{titleMap[key] ?? 'ASTROPHYSICS 2026'}</h1>
        </div>
        {current.name === 'tab' && current.tab === 'wallet' && (
          <button
            type="button"
            className="tactile-btn btn-outline"
            style={{ padding: '6px 10px', fontSize: 12 }}
            onClick={() => setAddContactOpen(true)}
          >
            <UserPlus size={14} /> Save QR
          </button>
        )}
      </header>
    );
  };

  const renderBody = () => {
    if (current.name === 'volunteer-chat' && hasVolunteerRole) {
      const channelMsgs = discordMessages.filter((m) => m.channel === volChannel);
      const isMentionedIn = (txt: string) => {
        const low = txt.toLowerCase();
        const first = myVolunteerName.split(' ')[0].toLowerCase();
        return low.includes(`@${myVolunteerName.toLowerCase()}`) || low.includes(`@${first}`) || low.includes('@all');
      };

      return (
        <div
          key="volunteer-chat"
          className={animClass}
          style={{
            display: 'flex',
            flexDirection: 'column',
            borderRadius: 16,
            overflow: 'hidden',
            border: '1px solid var(--color-border-default)',
            background: 'var(--color-bg-surface)',
            boxShadow: 'var(--shadow-card)',
            minHeight: 520,
          }}
        >
          {/* Compact Horizontal Channel Strip (no cramped side column) */}
          <div
            style={{
              background: 'var(--color-bg-subtle)',
              borderBottom: '1px solid var(--color-border-default)',
              padding: '8px 10px',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
              {(['check-in-desk', 'hall-auditorium-1', 'accommodation-desk', 'general-ops'] as const).map((ch) => {
                const unread = getUnreadCount(ch);
                const isAct = volChannel === ch;
                const shortLabel =
                  ch === 'check-in-desk'
                    ? 'check-in'
                    : ch === 'hall-auditorium-1'
                      ? 'audi-1'
                      : ch === 'accommodation-desk'
                        ? 'stay-desk'
                        : 'general';
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => selectVolChannel(ch)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      minHeight: 36,
                      padding: '0 12px',
                      borderRadius: 999,
                      fontSize: 12,
                      fontWeight: isAct || unread > 0 ? 700 : 500,
                      background: isAct ? 'var(--color-bg-brand)' : 'var(--color-bg-surface)',
                      color: isAct ? '#ffffff' : 'var(--color-text-primary)',
                      border: isAct ? '1px solid var(--color-bg-brand)' : '1px solid var(--color-border-default)',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    <Hash size={12} style={{ opacity: 0.8 }} />
                    <span>{shortLabel}</span>
                    {unread > 0 && (
                      <span
                        style={{
                          minWidth: 18,
                          height: 18,
                          padding: '0 5px',
                          borderRadius: 999,
                          background: isAct ? '#ffffff' : 'var(--color-danger)',
                          color: isAct ? 'var(--color-bg-brand)' : '#ffffff',
                          fontSize: 12,
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {unread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 2px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 700, color: 'var(--color-text-brand)' }}>
                <Hash size={13} /> {volChannel}
              </span>
              <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{channelMsgs.length} messages</span>
            </div>
          </div>

          {/* Full-Width Message Pane */}
          <div style={{ flex: 1, padding: '12px', display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 370, overflowY: 'auto' }}>
            {channelMsgs.length === 0 ? (
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', padding: '24px 8px', textAlign: 'center' }}>
                No messages yet in #{volChannel}.
              </div>
            ) : (
              channelMsgs.map((m) => {
                const taggedMe = isMentionedIn(m.text);
                const initials = m.author
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      gap: 10,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: taggedMe ? 'var(--color-warning-tint)' : 'var(--color-bg-page)',
                      borderLeft: taggedMe ? '3px solid var(--color-warning)' : '3px solid transparent',
                    }}
                  >
                    <div
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 999,
                        background: m.role === 'Organiser' ? 'var(--color-bg-brand)' : 'var(--color-action-primary-tint)',
                        color: m.role === 'Organiser' ? '#ffffff' : 'var(--color-action-primary)',
                        fontSize: 12,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {initials}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-primary)' }}>{m.author}</span>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            padding: '1px 6px',
                            borderRadius: 6,
                            background: m.role === 'Organiser' ? 'var(--color-bg-brand-subtle)' : 'var(--color-info-tint)',
                            color: m.role === 'Organiser' ? 'var(--color-text-brand)' : 'var(--color-info)',
                          }}
                        >
                          {m.role}
                        </span>
                        <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginLeft: 'auto' }}>{m.time}</span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--color-text-primary)', marginTop: 3, lineHeight: 1.45 }}>{m.text}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div style={{ padding: '8px 12px 12px', borderTop: '1px solid var(--color-border-default)', display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--color-bg-subtle)' }}>
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
              {['@Rohan Verma', '@Ananya Das', '@Meera Nair', '@Vikram Menon', '@All'].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setChatInput((prev) => (prev.includes(tag) ? prev : `${prev ? `${prev} ` : ''}${tag} `))}
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: 'var(--color-bg-surface)',
                    color: 'var(--color-action-primary)',
                    border: '1px solid var(--color-border-default)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {tag}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto' }}>
              {['#Audi-1', '#Audi-2', '#Reg-Desk', '#Poster-Hall', '#Stay-Desk'].map((locTag) => (
                <button
                  key={locTag}
                  type="button"
                  onClick={() => setChatInput((prev) => (prev.includes(locTag) ? prev : `${prev ? `${prev} ` : ''}${locTag} `))}
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: 'var(--color-action-primary-tint)',
                    color: 'var(--color-action-primary)',
                    border: '1px solid var(--color-border-default)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {locTag}
                </button>
              ))}
            </div>
            <form onSubmit={handleSendDiscordMessage} style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                placeholder={`Message #${volChannel}`}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  minHeight: 44,
                  padding: '0 12px',
                  borderRadius: 12,
                  border: '1px solid var(--color-border-default)',
                  background: 'var(--color-bg-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: 13,
                }}
              />
              <button type="submit" className="tactile-btn btn-primary" aria-label="Send message" style={{ minWidth: 44, minHeight: 44, padding: '0 14px', borderRadius: 12 }}>
                <Send size={16} />
              </button>
            </form>
          </div>
        </div>
      );
    }

    if (current.name === 'full-timetable') {
      const typeOptions = ['All', ...Array.from(new Set(sessions.map((s) => s.track || s.category || 'Session')))];
      const q = ttSearch.trim().toLowerCase();
      const qRoom = ttRoom.trim().toLowerCase();
      const qSpeaker = ttSpeaker.trim().toLowerCase();
      const filteredSessions = sessions.filter((s) => {
        if (ttDay !== 'all' && s.day !== ttDay) return false;
        if (ttType !== 'All' && (s.track || s.category || 'Session') !== ttType) return false;
        if (ttFavOnly && !starredIds[s.id]) return false;
        if (qRoom && !s.venue.toLowerCase().includes(qRoom)) return false;
        if (qSpeaker && !(s.speaker ?? '').toLowerCase().includes(qSpeaker)) return false;
        if (q) {
          const hay = `${s.title} ${s.speaker ?? ''} ${s.track ?? ''} ${s.venue} ${s.summary}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const hasFilters = ttDay !== 'all' || ttSearch || ttType !== 'All' || ttRoom || ttSpeaker || ttFavOnly;
      const favCount = sessions.filter((s) => starredIds[s.id]).length;

      return (
        <div key="full-timetable" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="event-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="banner-logo-box"><PhotonicsMark size={24} /></div>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', color: '#a5f3fc' }}>ASTROPHYSICS &amp; OPTICS</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700 }}>{CONFERENCE_META.name}</div>
                <div style={{ fontSize: 12, color: '#cce9ef' }}>{CONFERENCE_META.dates} · {CONFERENCE_META.venue}</div>
              </div>
            </div>
          </div>

          {/* ConfServ-inspired Day pills */}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
            {(['all', 0, 1, 2, 3, 4] as const).map((d) => {
              const active = ttDay === d;
              return (
                <button
                  key={String(d)}
                  type="button"
                  onClick={() => { triggerHaptic(); setTtDay(d); }}
                  style={{
                    padding: '7px 12px',
                    borderRadius: 'var(--radius-full)',
                    fontSize: 12,
                    fontWeight: active ? 600 : 500,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    border: active ? '1px solid var(--color-action-primary)' : '1px solid var(--color-border-default)',
                    background: active ? 'var(--color-action-primary)' : 'var(--color-bg-surface)',
                    color: active ? '#ffffff' : 'var(--color-text-secondary)',
                  }}
                >
                  {d === 'all' ? 'All days' : DAY_LABELS[d].split('·')[0].trim()}
                </button>
              );
            })}
          </div>

          {/* ConfServ-inspired 2-row filter card */}
          <div className="surface-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ position: 'relative' }}>
              <Search size={14} style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-tertiary)' }} />
              <input
                type="search"
                aria-label="Search schedule"
                placeholder="Search title, track, presenter, or room…"
                value={ttSearch}
                onChange={(e) => setTtSearch(e.target.value)}
                className="ds-input"
                style={{ width: '100%', paddingLeft: 32, minHeight: 38, fontSize: 13 }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <input
                type="text"
                aria-label="Filter by speaker"
                placeholder="Speaker…"
                value={ttSpeaker}
                onChange={(e) => setTtSpeaker(e.target.value)}
                className="ds-input"
                style={{ minHeight: 36, fontSize: 12, padding: '0 10px' }}
              />
              <input
                type="text"
                aria-label="Filter by room"
                placeholder="Room / venue…"
                value={ttRoom}
                onChange={(e) => setTtRoom(e.target.value)}
                className="ds-input"
                style={{ minHeight: 36, fontSize: 12, padding: '0 10px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                aria-label="Filter by event type"
                value={ttType}
                onChange={(e) => setTtType(e.target.value)}
                className="ds-input"
                style={{ flex: 1, minWidth: 120, minHeight: 36, fontSize: 12, padding: '0 8px' }}
              >
                {typeOptions.map((t) => (
                  <option key={t} value={t}>{t === 'All' ? 'All Event Types' : t}</option>
                ))}
              </select>
              <button
                type="button"
                className={`tactile-btn ${ttFavOnly ? 'btn-primary' : 'btn-outline'}`}
                style={{ minHeight: 36, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                onClick={() => setTtFavOnly((v) => !v)}
              >
                <Star size={13} fill={ttFavOnly ? '#ffffff' : 'none'} /> Saved ({favCount})
              </button>
              {hasFilters && (
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 36, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                  onClick={() => {
                    setTtDay('all');
                    setTtSearch('');
                    setTtType('All');
                    setTtRoom('');
                    setTtSpeaker('');
                    setTtFavOnly(false);
                  }}
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              {ttDay === 'all' ? 'All conference days' : DAY_LABELS[ttDay]}
            </span>
            <StatusPill tone="blue">{filteredSessions.length} {filteredSessions.length === 1 ? 'session' : 'sessions'}</StatusPill>
          </div>

          {filteredSessions.length === 0 ? (
            <div className="surface-card" style={{ padding: 16, textAlign: 'center', fontSize: 13, color: 'var(--color-text-secondary)' }}>
              No sessions match your filters. Try clearing one or tapping Reset.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredSessions.map((s) => {
                const dur = calcDurationMins(s.start, s.end);
                const isSaved = !!starredIds[s.id];
                const hasNote = Boolean(sessionNotes[s.id]?.trim());
                const isPoster = s.category === 'poster';
                return (
                  <div
                    key={s.id}
                    className="surface-card"
                    style={{
                      padding: 12,
                      borderLeft: `4px solid ${s.accentColor || 'var(--color-action-primary)'}`,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                    }}
                  >
                    {/* Top row: time + duration + event type */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                          {s.start}–{s.end}
                        </span>
                        {dur && (
                          <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 7px', borderRadius: 999, border: '1px solid var(--color-border-default)', color: 'var(--color-text-secondary)' }}>
                            {dur} min
                          </span>
                        )}
                      </div>
                      <StatusPill tone="neutral">{s.track ?? s.category}</StatusPill>
                    </div>

                    {/* Title & speaker */}
                    <button
                      type="button"
                      onClick={() => pushRoute({ name: 'session', sessionId: s.id })}
                      style={{ textAlign: 'left', padding: 0, display: 'flex', flexDirection: 'column', gap: 3 }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1.3 }}>
                        {s.title}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <MapPin size={12} style={{ color: 'var(--color-danger)', flexShrink: 0 }} />
                        <span>{s.venue} · {DAY_LABELS[s.day].split('·')[0].trim()}</span>
                      </div>
                      {s.speaker && (
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 1 }}>
                          <strong style={{ color: 'var(--color-text-primary)' }}>Presenter:</strong> {s.speaker}
                        </div>
                      )}
                      {s.chair && (
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                          <strong style={{ color: 'var(--color-text-primary)' }}>Chair:</strong> {s.chair}
                        </div>
                      )}
                    </button>

                    {/* Inline poster preview for poster sessions */}
                    {isPoster && (inActiveConference ? posters : personalPosters).length > 0 && (() => {
                      const activePosters = inActiveConference ? posters : personalPosters;
                      return (
                      <div style={{ background: 'var(--color-bg-page)', borderRadius: 10, padding: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                          Poster Topics ({activePosters.length} scheduled)
                        </div>
                        {activePosters.slice(0, 4).map((p) => (
                          <div key={p.id} style={{ fontSize: 12, color: 'var(--color-text-primary)', lineHeight: 1.3 }}>
                            <strong>{p.board.split('(')[0].trim()}:</strong> {p.title}
                            <span style={{ color: 'var(--color-text-secondary)' }}> — {p.presenter} ({p.college})</span>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => pushRoute({ name: 'session', sessionId: s.id })}
                          style={{ alignSelf: 'flex-start', fontSize: 12, fontWeight: 600, color: 'var(--color-action-primary)', padding: '2px 0' }}
                        >
                          View all {activePosters.length} posters →
                        </button>
                      </div>
                      );
                    })()}

                    {/* Action buttons: Details, Favorite, Notes */}
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 2 }}>
                      <button
                        type="button"
                        className="tactile-btn btn-outline"
                        style={{ minHeight: 32, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                        onClick={() => pushRoute({ name: 'session', sessionId: s.id })}
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        className={`tactile-btn ${isSaved ? 'btn-tonal' : 'btn-outline'}`}
                        style={{ minHeight: 32, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                        onClick={() => toggleStar(s)}
                      >
                        <Star size={12} fill={isSaved ? '#eab308' : 'none'} color={isSaved ? '#ca8a04' : 'currentColor'} />
                        {isSaved ? 'Saved' : 'Favorite'}
                      </button>
                      <button
                        type="button"
                        className={`tactile-btn ${hasNote ? 'btn-tonal' : 'btn-outline'}`}
                        style={{ minHeight: 32, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                        onClick={() => pushRoute({ name: 'session', sessionId: s.id })}
                      >
                        <FileText size={12} /> {hasNote ? 'Notes (saved)' : 'Notes'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (current.name === 'session') {
      const sessionSource = inActiveConference ? sessions : personalSessions;
      const session = sessionSource.find((s) => s.id === current.sessionId) ?? sessions.find((s) => s.id === current.sessionId) ?? sessionSource[0] ?? sessions[0];
      const hasReminder = !!reminders[session.id];
      const isStarred = !!starredIds[session.id];
      return (
        <div key={`session-${session.id}`} className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="event-banner" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', color: '#a5f3fc' }}>
                {session.track ?? 'CONFERENCE PROGRAMME'}
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, padding: '3px 10px', borderRadius: 999, background: 'rgba(255,255,255,0.14)' }}>
                {session.indexLabel}
              </span>
            </div>
            <div>
              <div style={{ fontSize: 12, color: '#cce9ef', marginBottom: 4 }}>{DAY_LABELS[session.day].toUpperCase()} · 2026</div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, margin: 0, lineHeight: 1.2 }}>{session.title}</h2>
              {session.speaker && <div style={{ fontSize: 13, color: '#cce9ef', marginTop: 6 }}>{session.speaker}</div>}
              {session.speakerEmail && <div style={{ fontSize: 12, color: '#a5f3fc', marginTop: 2 }}>{session.speakerEmail}</div>}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, background: 'rgba(255,255,255,0.1)', borderRadius: 14, padding: '12px 14px' }}>
              <div>
                <div style={{ fontSize: 12, color: '#a5f3fc', fontWeight: 600 }}>TIME (IST)</div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{session.start}–{session.end}</div>
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#a5f3fc', fontWeight: 600 }}>LOCATION</div>
                <div style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{session.venue}</div>
                {(() => {
                  const customUrl = session.venueMapsUrl ? safeUrl(session.venueMapsUrl) : '';
                  const matchedVenue = inActiveConference
                    ? venues.find((v) =>
                        session.venue.toLowerCase().includes(v.name.toLowerCase().replace(/\s*\(main\)/i, ''))
                      )
                    : undefined;
                  const url = matchedVenue
                    ? safeUrl(matchedVenue.mapsUrl)
                    : customUrl ||
                      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        inActiveConference
                          ? `${session.venue}, IIT Hyderabad Convention Center, Kandi, Telangana`
                          : [session.venue, personalConfName].filter(Boolean).join(', ')
                      )}`;
                  return url ? (
                    <a
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        marginTop: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        color: '#a5f3fc',
                        textDecoration: 'underline',
                      }}
                    >
                      <MapPin size={12} /> Google Maps <ExternalLink size={11} />
                    </a>
                  ) : null;
                })()}
              </div>
            </div>
          </div>

          {session.venueChanged && (
            <div style={{ background: 'var(--color-action-primary-tint)', border: '1px solid var(--color-action-primary)', borderRadius: 16, padding: '14px 16px' }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-action-primary)', marginBottom: 4 }}>Venue changed</div>
              <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>{session.venueChanged.note}</div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className={`tactile-btn ${hasReminder ? 'btn-tonal' : 'btn-primary'}`}
              style={{ height: 44, fontSize: 13 }}
              onClick={() => toggleReminder(session)}
            >
              {hasReminder ? <BellRing size={15} /> : <Bell size={15} />}
              {hasReminder ? 'Reminder set' : 'Remind me'}
            </button>
            <button
              type="button"
              className={`tactile-btn ${isStarred ? 'btn-tonal' : 'btn-outline'}`}
              style={{ height: 44, fontSize: 13 }}
              onClick={() => toggleStar(session)}
            >
              <Star size={15} fill={isStarred ? '#eab308' : 'none'} color={isStarred ? '#ca8a04' : 'currentColor'} />
              {isStarred ? 'In My Agenda' : 'Save session'}
            </button>
          </div>

          {(() => {
            const allowedRoles = getAllowedRolesForSession(session);
            if (allowedRoles.length === 0) return null;
            return (
              <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                  My role in this session (pin &amp; highlight)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: `repeat(${allowedRoles.length}, 1fr)`, gap: 6 }}>
                  {allowedRoles.map((role) => {
                    const meta = SESSION_ROLE_META[role];
                    const active = getEffectiveSessionRole(session, mySessionRoles) === role;
                    return (
                      <button
                        key={role}
                        type="button"
                        onClick={() => toggleMySessionRole(session, role)}
                        style={{
                          minHeight: 38,
                          padding: '6px 6px',
                          borderRadius: 12,
                          fontSize: 12,
                          fontWeight: 700,
                          border: `1.5px solid ${active ? meta.color : 'var(--color-border-default)'}`,
                          background: active
                            ? meta.color
                            : `color-mix(in srgb, ${meta.color} 6%, var(--color-bg-surface))`,
                          color: active ? '#ffffff' : 'var(--color-text-primary)',
                        }}
                      >
                        {role === 'presenter' ? 'Presenter (Talk)' : role === 'poster' ? 'My Poster' : 'Session Chair'}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          <button type="button" className="tactile-btn btn-outline" style={{ width: '100%', height: 46 }} onClick={() => pushRoute({ name: 'venues' })}>
            <MapPin size={16} /> View campus locations
          </button>

          <div className="surface-card" style={{ padding: 16 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>About this session</div>
            <p style={{ fontSize: 13, lineHeight: 1.5, color: 'var(--text-secondary)', margin: 0 }}>{session.summary}</p>
          </div>

          {session.chair && (
            <div className="surface-card" style={{ padding: 16 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.04em' }}>SESSION CHAIR</div>
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>{session.chair}</div>
              {session.chairEmail && (
                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>{session.chairEmail}</div>
              )}
            </div>
          )}

          <div className="surface-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 600 }}>Personal notes</div>
            <textarea
              rows={3}
              aria-label="Personal notes for this session"
              placeholder="Write key takeaways, questions, or contacts from this session…"
              value={sessionNotes[session.id] ?? ''}
              onChange={(e) => setSessionNotes((prev) => ({ ...prev, [session.id]: e.target.value }))}
              className="ds-input"
              style={{ width: '100%', padding: '10px 12px', fontSize: 13, resize: 'vertical' }}
            />
          </div>

          {session.category === 'poster' && (() => {
            const activePosters = inActiveConference ? posters : personalPosters;
            const starredTopics = (inActiveConference ? sessions : personalSessions)
              .filter((s) => starredIds[s.id])
              .flatMap((s) => `${s.title} ${s.track ?? ''}`.toLowerCase().split(/\W+/))
              .filter((w) => w.length >= 4);

            const isPosterRelevant = (p: PosterItem) => {
              if (starredPosterIds[p.id]) return true;
              const text = `${p.title} ${p.track}`.toLowerCase();
              return starredTopics.some((kw) => text.includes(kw));
            };

            const tracks = ['All', 'Relevant', ...Array.from(new Set(activePosters.map((p) => p.track || 'General')))];
            const q = posterSearch.trim().toLowerCase();
            const filtered = activePosters.filter((p) => {
              const matchesTrack =
                posterTrackFilter === 'All'
                  ? true
                  : posterTrackFilter === 'Relevant'
                    ? isPosterRelevant(p)
                    : (p.track || 'General') === posterTrackFilter;
              const matchesSearch =
                !q ||
                p.title.toLowerCase().includes(q) ||
                p.presenter.toLowerCase().includes(q) ||
                p.board.toLowerCase().includes(q) ||
                p.college.toLowerCase().includes(q) ||
                p.track.toLowerCase().includes(q);
              return matchesTrack && matchesSearch;
            });

            const sorted = [...filtered].sort((a, b) => Number(isPosterRelevant(b)) - Number(isPosterRelevant(a)));
            const visible = sorted.slice(0, posterLimit);

            return (
              <div className="surface-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>Poster Catalogue ({filtered.length} of {activePosters.length})</div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--color-bg-page)', border: '1px solid var(--color-border-default)', borderRadius: 12, padding: '0 10px', minHeight: 40 }}>
                  <Search size={15} style={{ color: 'var(--color-text-secondary)' }} />
                  <input
                    type="search"
                    value={posterSearch}
                    onChange={(e) => {
                      setPosterSearch(e.target.value);
                      setPosterLimit(25);
                    }}
                    placeholder="Search topic, board #, presenter, or track..."
                    style={{ border: 'none', outline: 'none', flex: 1, fontSize: 13, background: 'transparent', color: 'var(--color-text-primary)' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
                  {tracks.map((tr) => {
                    const active = posterTrackFilter === tr;
                    return (
                      <button
                        key={tr}
                        type="button"
                        onClick={() => {
                          setPosterTrackFilter(tr);
                          setPosterLimit(25);
                        }}
                        style={{
                          minHeight: 32,
                          padding: '0 10px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                          background: active ? 'var(--color-action-primary)' : 'var(--color-bg-subtle)',
                          color: active ? '#ffffff' : 'var(--color-text-primary)',
                        }}
                      >
                        {tr === 'Relevant' ? '★ Relevant to me' : tr}
                      </button>
                    );
                  })}
                </div>

                {visible.length === 0 ? (
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', padding: '16px 8px', textAlign: 'center' }}>
                    No posters match &ldquo;{posterSearch || posterTrackFilter}&rdquo;.
                  </div>
                ) : (
                  visible.map((p) => {
                    const relevant = isPosterRelevant(p);
                    const saved = Boolean(starredPosterIds[p.id]);
                    return (
                      <div
                        key={p.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 12,
                          background: relevant ? 'var(--color-action-primary-tint)' : 'var(--color-bg-page)',
                          border: relevant ? '1px solid var(--color-action-primary)' : '1px solid var(--color-border-default)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-action-primary)' }}>
                              {p.board} · {p.time} · {p.track}
                            </span>
                            {relevant && <StatusPill tone="teal">Relevant</StatusPill>}
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2, color: 'var(--color-text-primary)' }}>{p.title}</div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>{p.presenter} · {p.college}</div>
                        </div>
                        <button
                          type="button"
                          aria-label={saved ? 'Remove poster bookmark' : 'Bookmark poster'}
                          onClick={() => setStarredPosterIds((prev) => ({ ...prev, [p.id]: !prev[p.id] }))}
                          style={{ minWidth: 36, minHeight: 36, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Star size={16} fill={saved ? '#eab308' : 'none'} color={saved ? '#ca8a04' : 'var(--color-text-secondary)'} />
                        </button>
                      </div>
                    );
                  })
                )}

                {filtered.length > visible.length && (
                  <button
                    type="button"
                    className="tactile-btn btn-outline"
                    style={{ minHeight: 40, borderRadius: 999 }}
                    onClick={() => setPosterLimit((n) => n + 25)}
                  >
                    Show 25 more ({filtered.length - visible.length} remaining)
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      );
    }

    if (current.name === 'all-passes') {
      const allPassesList = [
        ...(inActiveConference
          ? [
              {
                id: 'current',
                name: CONFERENCE_META.name,
                dates: CONFERENCE_META.dates,
                location: CONFERENCE_META.venue,
                role: myAttendee?.tier ?? 'Delegate',
                badge: myAttendee?.checkedIn ? 'Checked in' : 'Active pass',
                color: '#0b3a4b',
                isCurrent: true,
              },
            ]
          : []),
        ...attendedConfs.map((conf) => ({
          id: conf.id,
          name: conf.name,
          dates: conf.dates,
          location: conf.location,
          role: conf.role,
          badge: conf.certificateStatus,
          color: conf.id === 'obs-2025' ? '#1e3a8a' : conf.id === 'ilim-2025' ? '#134e4a' : '#4c1d95',
          isCurrent: false,
        })),
      ];

      return (
        <div key="all-passes" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              {allPassesList.length} conference passes
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="tactile-btn btn-primary"
                style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
                onClick={() => setQrScannerOpen(true)}
              >
                <Camera size={13} /> Scan QR
              </button>
              <button
                type="button"
                className="tactile-btn btn-outline"
                style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
                onClick={openAddConference}
              >
                <Plus size={13} /> Add past conf
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {allPassesList.map((pass) => {
              const isSelected = pass.id === selectedWalletPassId;
              return (
                <button
                  key={pass.id}
                  type="button"
                  className="surface-card"
                  onClick={() => {
                    setSelectedWalletPassId(pass.id);
                    goBack();
                  }}
                  style={{
                    padding: '14px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    textAlign: 'left',
                    borderColor: isSelected ? pass.color : 'var(--color-border-default)',
                    borderWidth: isSelected ? 2 : 1,
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 32,
                      borderRadius: 8,
                      background: pass.color,
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <PhotonicsMark size={16} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>{pass.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                      {pass.dates} · {pass.location}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--color-action-primary)', marginTop: 2 }}>
                      {pass.role}
                    </div>
                  </div>
                  <StatusPill tone={pass.isCurrent ? 'teal' : pass.badge.includes('ready') || pass.badge.includes('attached') ? 'green' : 'neutral'}>
                    {pass.badge}
                  </StatusPill>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (current.name === 'exhibition') {
      return (
        <div key="exhibition" className={animClass}>
          <ExhibitionMapView
            exhibitors={roleInvites.filter((i) => i.role === 'exhibitor')}
            map={exhibitionMap}
            highlightEmail={hasExhibitorRole ? activeUserEmail : undefined}
          />
        </div>
      );
    }

    if (current.name === 'venues') {
      return (
        <div key="venues" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Campus locations</h2>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 2px' }}>
            Tap any venue to open its pinned location in Google Maps.
          </p>
          {venues.map((v) => {
            const url = safeUrl(v.mapsUrl);
            return (
              <div key={v.id} className="schedule-card" style={{ cursor: 'default', flexDirection: 'column', alignItems: 'stretch', gap: 10 }}>
                <span className="accent-bar" style={{ background: '#0b3a4b' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{v.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{v.building}</div>
                  </div>
                  <StatusPill tone={v.tone}>{v.status}</StatusPill>
                </div>
                {url && (
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="tactile-btn btn-outline"
                    style={{ minHeight: 36, fontSize: 12, borderRadius: 999, textDecoration: 'none', justifyContent: 'center', gap: 6 }}
                  >
                    <MapPin size={13} /> Open in Google Maps <ExternalLink size={12} />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (current.name === 'explore') {
      const baseConferences = cleanMode ? [] : CONFERENCES_LIST;
      const filtered = baseConferences.filter((c) => {
        const matchesFormat = formatFilter === 'All' || c.format === formatFilter;
        const matchesSearch = !searchQuery.trim() || c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.host.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesFormat && matchesSearch;
      });
      return (
        <div key="explore" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: 12, padding: '0 12px', height: 44 }}>
            <Search size={16} color="var(--color-text-secondary)" />
            <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search conferences or cities..." style={{ border: 'none', outline: 'none', flex: 1, fontSize: 14, background: 'transparent' }} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['All', 'In person', 'Online'] as const).map((fmt) => (
              <button key={fmt} type="button" className="tactile-btn" onClick={() => setFormatFilter(fmt)} style={{ padding: '6px 14px', fontSize: 12, background: formatFilter === fmt ? 'var(--color-bg-brand)' : 'var(--bg-surface)', color: formatFilter === fmt ? '#fff' : 'var(--text-primary)', border: formatFilter === fmt ? 'none' : '1px solid var(--border-default)' }}>
                {fmt}
              </button>
            ))}
          </div>

          {filtered.length > 0 ? (
            filtered.map((c) => (
              <button
                key={c.id}
                type="button"
                className="surface-card"
                onClick={() =>
                  setSelectedExploreConf({
                    name: c.name,
                    category: c.category,
                    dates: c.dates,
                    host: c.host,
                    format: c.format,
                    status: c.status,
                  })
                }
                style={{
                  padding: 16,
                  textAlign: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--brand-600)' }}>{c.category}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, color: 'var(--color-text-primary)' }}>{c.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{c.dates} · {c.host}</div>
                  <div style={{ marginTop: 10 }}>
                    <StatusPill tone={c.status === 'Ongoing' ? 'green' : 'blue'}>{c.status}</StatusPill>
                  </div>
                </div>
                <ChevronRight size={18} color="#94a3b8" style={{ flexShrink: 0 }} />
              </button>
            ))
          ) : (
            <div className="surface-card" style={{ padding: 18, textAlign: 'center', fontSize: 13, color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
              <span>
                {cleanMode && !searchQuery.trim()
                  ? 'No conferences listed yet. You can upload your own conference schedule PDF or register a conference below.'
                  : 'No conferences match your search.'}
              </span>
              {cleanMode && !searchQuery.trim() && (
                <button
                  type="button"
                  className="tactile-btn btn-primary"
                  style={{ minHeight: 40, borderRadius: 999, fontSize: 13, padding: '0 16px' }}
                  onClick={() => setUploadSchedOpen(true)}
                >
                  <Upload size={14} /> Upload Schedule PDF
                </button>
              )}
            </div>
          )}

          {platformConferences.some((c) => c.convenerName || c.status === 'Needs review') && (
            <div className="surface-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
                Submitted Conference Registrations
              </div>
              {platformConferences
                .filter((c) => c.convenerName || c.status === 'Needs review')
                .map((cf) => {
                  const isVerified = cf.status === 'Live' || cf.status === 'Auto-approved (.edu/.in)';
                  return (
                    <button
                      key={cf.id}
                      type="button"
                      onClick={() =>
                        setSelectedExploreConf({
                          name: cf.name,
                          dates: cf.dates,
                          host: cf.location,
                          status: isVerified ? 'Verified · Organiser Studio Unlocked' : cf.status,
                          convener: `${cf.convenerName ?? cf.organiserEmail}${cf.convenerAffiliation ? ` · ${cf.convenerAffiliation}` : ''}`,
                          isSubmitted: true,
                        })
                      }
                      style={{
                        paddingTop: 8,
                        borderTop: '1px solid var(--color-border-default)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        textAlign: 'left',
                        width: '100%',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>{cf.name}</div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                          Convener: {cf.convenerName ?? cf.organiserEmail}
                          {cf.convenerAffiliation ? ` · ${cf.convenerAffiliation}` : ''}
                        </div>
                        <div style={{ marginTop: 6 }}>
                          <StatusPill tone={isVerified ? 'green' : cf.status === 'Needs review' ? 'amber' : 'neutral'}>
                            {isVerified ? 'Verified · Organiser Studio Unlocked' : cf.status}
                          </StatusPill>
                        </div>
                      </div>
                      <ChevronRight size={16} color="#94a3b8" style={{ flexShrink: 0 }} />
                    </button>
                  );
                })}
            </div>
          )}

          {/* Create conference option placed below the listing so browsing comes first */}
          <div style={{ paddingTop: 4, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className="tactile-btn btn-outline"
              style={{ width: '100%', minHeight: 44, padding: '0 14px', fontSize: 13 }}
              onClick={() => setRegisterConfOpen((v) => !v)}
            >
              <Plus size={15} /> {registerConfOpen ? 'Close form' : 'Create Your Conference'}
            </button>

            {registerConfOpen && (
              <form
                className="surface-card"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!draftConfReg.name.trim() || !draftConfReg.convenerName.trim() || !draftConfReg.convenerEmail.trim()) return;
                  const newConf: PlatformConference = {
                    id: `pc-${Date.now()}`,
                    name: draftConfReg.name.trim(),
                    dates: draftConfReg.dates.trim() || 'TBD 2027',
                    location: draftConfReg.location.trim() || 'Campus / Hybrid',
                    convenerName: draftConfReg.convenerName.trim(),
                    organiserEmail: draftConfReg.convenerEmail.trim().toLowerCase(),
                    convenerAffiliation: draftConfReg.convenerAffiliation.trim() || 'Academic Institution',
                    attendees: 0,
                    status: 'Needs review',
                  };
                  setPlatformConferences((prev) => [newConf, ...prev]);
                  setDraftConfReg({
                    name: '',
                    dates: '',
                    location: '',
                    convenerName: '',
                    convenerEmail: activeUserEmail,
                    convenerAffiliation: '',
                  });
                  setRegisterConfOpen(false);
                  triggerHaptic();
                  showToast('Submitted to Admin for verification. Organiser Studio unlocks once verified.');
                }}
                style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
              >
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  Create Your Conference · Convener Details
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                  Submit convener details for Admin verification. Once verified, you unlock the Organiser Studio.
                </div>
                <input
                  type="text"
                  required
                  placeholder="Conference name *"
                  value={draftConfReg.name}
                  onChange={(e) => setDraftConfReg({ ...draftConfReg, name: e.target.value })}
                  style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 13, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input
                    type="text"
                    placeholder="Dates (e.g. 12–14 Nov 2027)"
                    value={draftConfReg.dates}
                    onChange={(e) => setDraftConfReg({ ...draftConfReg, dates: e.target.value })}
                    style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 13, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                  />
                  <input
                    type="text"
                    placeholder="City / Campus"
                    value={draftConfReg.location}
                    onChange={(e) => setDraftConfReg({ ...draftConfReg, location: e.target.value })}
                    style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 13, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Convener full name *"
                  value={draftConfReg.convenerName}
                  onChange={(e) => setDraftConfReg({ ...draftConfReg, convenerName: e.target.value })}
                  style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 13, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                />
                <input
                  type="email"
                  required
                  placeholder="Convener email *"
                  value={draftConfReg.convenerEmail}
                  onChange={(e) => setDraftConfReg({ ...draftConfReg, convenerEmail: e.target.value })}
                  style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 13, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                />
                <input
                  type="text"
                  placeholder="Institution / Affiliation"
                  value={draftConfReg.convenerAffiliation}
                  onChange={(e) => setDraftConfReg({ ...draftConfReg, convenerAffiliation: e.target.value })}
                  style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 13, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                />
                <button type="submit" className="tactile-btn btn-primary" style={{ minHeight: 48 }}>
                  Submit for Admin Verification
                </button>
              </form>
            )}
          </div>
        </div>
      );
    }

    if (current.name === 'profile' || (current.name === 'tab' && activeTab === 'profile')) {
      const profileName = myAttendee?.name ?? effectiveProfile.name;
      const accountStatus = myAttendee?.checkedIn ? 'Active · Checked in' : 'Active · Registered';

      return (
        <div key="profile" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Centered Avatar with subtle geometric accent lines + Name + Email */}
          <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, paddingTop: 8 }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%' }}>
              <div
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 16,
                  right: 16,
                  height: 1,
                  background: 'linear-gradient(90deg, transparent, var(--color-action-primary-tint) 30%, var(--color-action-primary) 50%, var(--color-action-primary-tint) 70%, transparent)',
                  opacity: 0.45,
                }}
              />
              <div style={{ position: 'relative', zIndex: 1 }}>
                <Avatar name={profileName} size={72 as unknown as 56} />
                <button
                  type="button"
                  onClick={() => {
                    if (!editingProfile) {
                      setDraftCollege(profileCollege);
                      setDraftLocation(profileLocation);
                      setDraftInterests(profileInterests);
                      setDraftPhone(profilePhone);
                      setDraftWebsite(profileWebsite);
                    }
                    setEditingProfile((v) => !v);
                  }}
                  aria-label={editingProfile ? 'Close edit profile' : 'Edit profile'}
                  style={{
                    position: 'absolute',
                    right: -4,
                    bottom: -2,
                    width: 28,
                    height: 28,
                    borderRadius: 999,
                    background: 'var(--color-action-primary)',
                    color: '#ffffff',
                    border: '2px solid var(--color-bg-page)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Pencil size={13} />
                </button>
              </div>
            </div>

            <div style={{ textAlign: 'center', marginTop: 2 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                {profileName}
              </div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                {activeUserEmail}
              </div>
              {onSignOut && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', marginTop: 6 }}>
                  <button
                    type="button"
                    onClick={onSignOut}
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--color-text-secondary)',
                      textDecoration: 'underline',
                    }}
                  >
                    Sign out / edit initial details
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!window.confirm('Reset all local data (profile, schedule, wallet, contacts) and start fresh?')) return;
                      try {
                        Object.keys(window.localStorage)
                          .filter((k) => /^(ph26_|astro26_|photonics_)/.test(k))
                          .forEach((k) => window.localStorage.removeItem(k));
                        window.sessionStorage.clear();
                      } catch {
                        // ignore
                      }
                      if ('caches' in window) {
                        void caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).finally(() => globalThis.location.reload());
                      } else {
                        globalThis.location.reload();
                      }
                    }}
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: 'var(--color-danger, #b91c1c)',
                      textDecoration: 'underline',
                    }}
                  >
                    Reset all app data
                  </button>
                </div>
              )}
            </div>
          </div>

          {!inActiveConference && !editingProfile && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="tactile-btn btn-primary"
                  style={{ minHeight: 44, borderRadius: 999, fontSize: 13 }}
                  onClick={() => pushRoute({ name: 'explore' })}
                >
                  Conferences <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 44, borderRadius: 999, fontSize: 13 }}
                  onClick={() => switchTab('qr-scan')}
                >
                  <QrCode size={15} /> QR Scan
                </button>
              </div>
              <button
                type="button"
                className="tactile-btn btn-tonal"
                style={{ width: '100%', minHeight: 44, borderRadius: 999, fontSize: 13 }}
                onClick={() => setUploadSchedOpen(true)}
              >
                <Upload size={15} />{' '}
                {personalSessions.length > 0
                  ? `Update Schedule PDF (v${personalScheduleVersion} → v${personalScheduleVersion + 1})`
                  : 'Upload Conference Schedule PDF'}
              </button>
            </div>
          )}

          {!editingProfile ? (
            <>
              {/* Research Interests (First & Prominent Academic Profile Card) */}
              <div className="surface-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                    <BookOpen size={15} color="var(--color-action-primary)" /> Research Interests
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftCollege(profileCollege);
                      setDraftLocation(profileLocation);
                      setDraftInterests(profileInterests);
                      setDraftPhone(profilePhone);
                      setDraftWebsite(profileWebsite);
                      setEditingProfile(true);
                    }}
                    style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-action-primary)' }}
                  >
                    Edit
                  </button>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {profileInterests
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((interest) => (
                      <span
                        key={interest}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          background: 'var(--color-action-primary-tint)',
                          color: 'var(--color-action-primary)',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        {interest}
                      </span>
                    ))}
                </div>
              </div>

              {/* Affiliation & Contact Details */}
              <div className="surface-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                  Details &amp; Contact
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--color-text-primary)' }}>
                  <GraduationCap size={16} color="var(--color-text-secondary)" />
                  <div>
                    <div style={{ fontWeight: 600 }}>{profileCollege}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{profileLocation}</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: 'var(--color-text-primary)' }}>
                  <Mail size={15} color="var(--color-text-secondary)" />
                  <span>{activeUserEmail}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, color: profilePhone ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>
                  <Phone size={15} color="var(--color-text-secondary)" />
                  <span>{profilePhone || 'Add phone number'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                  <ExternalLink size={15} color="var(--color-text-secondary)" />
                  {safeUrl(profileWebsite) ? (
                    <a href={safeUrl(profileWebsite)} target="_blank" rel="noreferrer" style={{ color: 'var(--color-action-primary)', fontWeight: 600, textDecoration: 'none' }}>
                      {profileWebsite.replace(/^https?:\/\//i, '')}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftCollege(profileCollege);
                        setDraftLocation(profileLocation);
                        setDraftInterests(profileInterests);
                        setDraftPhone(profilePhone);
                        setDraftWebsite(profileWebsite);
                        setEditingProfile(true);
                      }}
                      style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}
                    >
                      Add website or Google Scholar link
                    </button>
                  )}
                </div>
              </div>

              {/* Active Organiser Conference Pass (shown only when checked into an active event) */}
              {inActiveConference && (
                <>
                  <button
                    type="button"
                    className="surface-card"
                    onClick={() => switchTab('wallet')}
                    style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left' }}
                  >
                    <div
                      style={{
                        width: 48,
                        height: 32,
                        borderRadius: 8,
                        background: 'var(--color-bg-brand)',
                        color: '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <PhotonicsMark size={16} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        {CONFERENCE_META.name} Pass
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                        {accountStatus} · {myAttendee?.tier ?? 'Full Delegate'}
                      </div>
                    </div>
                    <ChevronRight size={18} style={{ color: 'var(--color-text-secondary)' }} />
                  </button>

                  {(hasVolunteerRole || hasExhibitorRole) && (
                    <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Event Roles</span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {hasVolunteerRole && <StatusPill tone="green">Volunteer · {myVolunteerName}</StatusPill>}
                        {hasExhibitorRole && <StatusPill tone="blue">Exhibitor</StatusPill>}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          ) : (
            /* Edit Profile Mode */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const nextCollege = draftCollege.trim() || profileCollege;
                const nextLocation = draftLocation.trim() || profileLocation;
                const nextInterests = draftInterests.trim() || profileInterests;
                const nextPhone = draftPhone.trim();
                const nextWebsite = draftWebsite.trim();
                setProfileCollege(nextCollege);
                setProfileLocation(nextLocation);
                setProfileInterests(nextInterests);
                setProfilePhone(nextPhone);
                setProfileWebsite(nextWebsite);
                try {
                  window.localStorage.setItem('ph26_profile_college', nextCollege);
                  window.localStorage.setItem('ph26_profile_location', nextLocation);
                  window.localStorage.setItem('ph26_profile_interests', nextInterests);
                  window.localStorage.setItem('ph26_profile_phone', nextPhone);
                  window.localStorage.setItem('ph26_profile_website', nextWebsite);
                } catch {
                  // Ignore storage errors
                }
                setEditingProfile(false);
                triggerHaptic();
                showToast('Profile details updated');
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
            >
              <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Research Interests (comma separated)</div>
                  <input
                    type="text"
                    aria-label="Research interests"
                    value={draftInterests}
                    onChange={(e) => setDraftInterests(e.target.value)}
                    placeholder="Astrophysics, Adaptive Optics, Exoplanets"
                    style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}
                  />
                </div>
                <Pencil size={15} style={{ color: 'var(--color-text-secondary)' }} />
              </div>

              <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Name</div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}>{profileName}</div>
                </div>
                <Lock size={16} style={{ color: 'var(--color-text-tertiary)' }} />
              </div>

              <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Institution / University</div>
                  <input
                    type="text"
                    aria-label="Institution"
                    value={draftCollege}
                    onChange={(e) => setDraftCollege(e.target.value)}
                    style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}
                  />
                </div>
                <Pencil size={15} style={{ color: 'var(--color-text-secondary)' }} />
              </div>

              <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Location</div>
                  <input
                    type="text"
                    aria-label="Location"
                    value={draftLocation}
                    onChange={(e) => setDraftLocation(e.target.value)}
                    style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}
                  />
                </div>
                <Pencil size={15} style={{ color: 'var(--color-text-secondary)' }} />
              </div>

              <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Phone</div>
                  <input
                    type="tel"
                    aria-label="Phone"
                    value={draftPhone}
                    onChange={(e) => setDraftPhone(e.target.value)}
                    placeholder="+91 ..."
                    style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}
                  />
                </div>
                <Pencil size={15} style={{ color: 'var(--color-text-secondary)' }} />
              </div>

              <div className="surface-card" style={{ padding: '12px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Website / Google Scholar</div>
                  <input
                    type="url"
                    aria-label="Website"
                    value={draftWebsite}
                    onChange={(e) => setDraftWebsite(e.target.value)}
                    placeholder="https://..."
                    style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', fontSize: 14, fontWeight: 600, color: 'var(--color-text-primary)', marginTop: 2 }}
                  />
                </div>
                <Pencil size={15} style={{ color: 'var(--color-text-secondary)' }} />
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="tactile-btn btn-outline" style={{ flex: 1, minHeight: 44, borderRadius: 999 }} onClick={() => setEditingProfile(false)}>
                  Cancel
                </button>
                <button type="submit" className="tactile-btn btn-primary" style={{ flex: 1, minHeight: 44, borderRadius: 999 }}>
                  Save changes
                </button>
              </div>
            </form>
          )}

          {myStay && (
            <div
              className="surface-card"
              style={{
                borderColor: myStay.status === 'Ending soon' ? 'var(--color-danger)' : 'var(--color-border-default)',
                background: myStay.status === 'Ending soon' ? 'var(--color-danger-tint)' : 'var(--color-bg-surface)',
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700 }}>
                  <BedDouble size={16} color={myStay.status === 'Ending soon' ? 'var(--color-danger)' : '#0b3a4b'} />
                  Accommodation &amp; Stay
                </div>
                <StatusPill tone={myStay.status === 'Ending soon' ? 'amber' : 'green'}>{myStay.status}</StatusPill>
              </div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{myStay.venue} · {myStay.room}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                {myStay.nights} nights · {myStay.checkIn} → {myStay.checkOut}
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', paddingTop: 4, borderTop: '1px solid var(--border-default)' }}>
                Payment contact: <strong>{STAY_PAYMENT_CONTACT.name}</strong> · {STAY_PAYMENT_CONTACT.phone} · UPI: {STAY_PAYMENT_CONTACT.upi}
              </div>
              {myStay.extensionRequested ? (
                <StatusPill tone="blue">
                  Extension requested (+{myStay.extensionRequested.extraNights} night · {myStay.extensionRequested.status})
                </StatusPill>
              ) : (
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ height: 36, fontSize: 12 }}
                  onClick={() => {
                    setStays((prev) =>
                      prev.map((s) =>
                        s.id === myStay.id
                          ? { ...s, extensionRequested: { extraNights: 1, requestedBy: activeUserEmail, status: 'Pending payment' } }
                          : s
                      )
                    );
                    showToast('Extension requested · Organiser notified');
                  }}
                >
                  Request stay extension (+1 night)
                </button>
              )}
            </div>
          )}

          {inActiveConference && myPoster && (
            <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-action-primary)' }}>YOUR POSTER PRESENTATION</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{myPoster.board} · {myPoster.time}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{myPoster.title}</div>
            </div>
          )}

          <button type="button" className="tactile-btn btn-primary" style={{ width: '100%', height: 44 }} onClick={() => pushRoute({ name: 'my-qr' })}>
            <QrCode size={15} /> Open My Connect QR
          </button>
        </div>
      );
    }

    if (current.name === 'contact') {
      const contact = contacts.find((c) => c.id === current.contactId);
      if (!contact) return <div className="surface-card">Contact not found</div>;
      return (
        <div key={`contact-${contact.id}`} className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="event-banner" style={{ padding: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <StatusPill tone="teal">{contact.role}</StatusPill>
              <span style={{ fontSize: 12, color: '#cce9ef' }}>{contact.savedAt}</span>
            </div>
            <div>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>{contact.name}</h2>
              <div style={{ fontSize: 13, color: '#cce9ef', marginTop: 4 }}>{contact.college} · {contact.location}</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="tactile-btn btn-primary" style={{ height: 44, textDecoration: 'none', fontSize: 13 }}>
              <Phone size={15} /> Call
            </a>
            <a href={`mailto:${contact.email}`} className="tactile-btn btn-tonal" style={{ height: 44, textDecoration: 'none', fontSize: 13 }}>
              <Mail size={15} /> Email
            </a>
          </div>

          <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>COLLEGE &amp; LOCATION</div>
              <div style={{ fontSize: 14, fontWeight: 600, marginTop: 2 }}>{contact.college} ({contact.location})</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>PHONE &amp; EMAIL</div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{contact.phone}</div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>{contact.email}</div>
            </div>
            {(contact.linkedin || contact.orcid || contact.scholar) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>ACADEMIC &amp; SOCIAL LINKS</div>
                {contact.linkedin && <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--color-action-primary)' }}><Linkedin size={14} /> {contact.linkedin}</div>}
                {contact.orcid && <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--green-600)' }}><BookOpen size={14} /> ORCID: {contact.orcid}</div>}
                {contact.scholar && <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--color-bg-brand)' }}><GraduationCap size={14} /> {contact.scholar}</div>}
              </div>
            )}
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>NOTES</div>
              <div style={{ fontSize: 13, lineHeight: 1.5, marginTop: 4 }}>{contact.notes}</div>
            </div>
          </div>

          <button
            type="button"
            className="tactile-btn btn-outline"
            style={{ width: '100%', height: 42, color: 'var(--red-600)' }}
            onClick={() => {
              setContacts((prev) => prev.filter((c) => c.id !== contact.id));
              showToast(`Removed ${contact.name}`);
              goBack();
            }}
          >
            <Trash2 size={15} /> Remove connection
          </button>
        </div>
      );
    }

    if (current.name === 'my-qr') {
      return (
        <div key="my-qr" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface-card" style={{ padding: 0, overflow: 'hidden', borderRadius: 24 }}>
            <div style={{ background: 'var(--color-action-primary)', color: '#ffffff', padding: '18px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: 30, height: 30, borderRadius: 8, background: 'var(--color-action-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PhotonicsMark size={20} />
                </div>
              </div>
              <div>
                <div style={{ fontSize: 17, fontWeight: 700 }}>{effectiveProfile.name}</div>
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.88)' }}>
                  {[profileCollege || effectiveProfile.college, profileLocation || effectiveProfile.location].filter(Boolean).join(' · ') || 'Attendee'}
                </div>
              </div>
            </div>
            <div style={{ padding: '24px 20px 20px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
              <QrPattern size={148} value={`CONNECT:${activeUserEmail}`} />
              <StatusPill tone="blue">Scan to save my profile &amp; academic links</StatusPill>
            </div>
            <hr className="ticket-divider-light" />
            <div style={{ padding: '18px 20px 20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>PHONE</div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{profilePhone || effectiveProfile.phone || 'Not added'}</div>
                </div>
                <div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>EMAIL</div>
                  <div style={{ fontSize: 13, fontWeight: 600, wordBreak: 'break-all' }}>{activeUserEmail}</div>
                </div>
              </div>
              {effectiveProfile.linkedin && <div style={{ fontSize: 12, color: 'var(--color-action-primary)', display: 'flex', alignItems: 'center', gap: 6 }}><Linkedin size={13} /> {effectiveProfile.linkedin}</div>}
              {effectiveProfile.orcid && <div style={{ fontSize: 12, color: 'var(--green-600)', display: 'flex', alignItems: 'center', gap: 6 }}><BookOpen size={13} /> ORCID: {effectiveProfile.orcid}</div>}
              {effectiveProfile.scholar && <div style={{ fontSize: 12, color: 'var(--color-bg-brand)', display: 'flex', alignItems: 'center', gap: 6 }}><GraduationCap size={13} /> {effectiveProfile.scholar}</div>}
            </div>
          </div>
          <button type="button" className="tactile-btn btn-primary" style={{ width: '100%', height: 46 }} onClick={() => setAddContactOpen(true)}>
            <UserPlus size={16} /> Scan someone else&apos;s QR
          </button>
        </div>
      );
    }

    // Volunteer Hub (ONLY unlocked via Organiser Studio permanent role assignment)
    if (activeTab === 'volunteer' && hasVolunteerRole) {
      const channelMsgs = discordMessages.filter((m) => m.channel === volChannel);
      const teamMembers = Array.from(
        new Map(volunteerShifts.map((s) => [s.volunteer, s])).values()
      );

      return (
        <div key="tab-volunteer" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Volunteer Identity + Hidden Team & Roles Drawer Toggle */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)' }}>{myVolunteerName}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {myVolunteerShift?.role ?? 'Volunteer Ops · Assigned Role'}
              </div>
            </div>
            <button
              type="button"
              className="tactile-btn btn-outline"
              style={{ padding: '6px 10px', fontSize: 12 }}
              onClick={() => setShowVolTeam((v) => !v)}
            >
              <Users size={13} /> Team ({teamMembers.length})
              <ChevronDown size={13} style={{ transform: showVolTeam ? 'rotate(180deg)' : 'none', transition: 'transform 150ms' }} />
            </button>
          </div>

          {/* Team Chat Card at Top (navigates to Team Channels page) */}
          <button
            type="button"
            className="surface-card"
            onClick={() => pushRoute({ name: 'volunteer-chat' })}
            style={{
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              textAlign: 'left',
              borderColor: 'var(--color-success)',
              background: 'var(--color-success-tint)',
              cursor: 'pointer',
            }}
          >
            <span
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                background: '#25D366',
                color: '#ffffff',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <MessageCircle size={18} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-success)' }}>Team Chat · #{volChannel}</span>
                <span
                  style={{
                    minWidth: 20,
                    height: 20,
                    padding: '0 6px',
                    borderRadius: 999,
                    background: '#25D366',
                    color: '#ffffff',
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {discordMessages.length}
                </span>
              </div>
              {channelMsgs.slice(-2).map((m) => (
                <div
                  key={m.id}
                  style={{
                    fontSize: 12,
                    color: 'var(--color-text-primary)',
                    marginTop: 2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <strong>{m.author.split(' ')[0]}:</strong> {m.text}
                </div>
              ))}
            </div>
          </button>

          {/* Quick Self Location Check-In (even when not on a scheduled duty) */}
          {(() => {
            const myCheckIn = volunteerCheckIns.find((c) => c.volunteer.toLowerCase() === myVolunteerName.toLowerCase());
            const quickSpots = ['Audi 1', 'Audi 2', 'Registration Desk', 'Poster Hall', 'Guest House', 'Free / Roaming'];
            const checkInHere = (loc: string) => {
              const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              setVolunteerCheckIns((prev) => {
                const others = prev.filter((c) => c.volunteer.toLowerCase() !== myVolunteerName.toLowerCase());
                return [{ volunteer: myVolunteerName, location: loc, updatedAt: now }, ...others];
              });
              triggerHaptic();
              showToast(`Checked in: I am in ${loc}`);
            };
            return (
              <div className="surface-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-primary)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MapPin size={14} style={{ color: 'var(--color-action-primary)' }} /> My Current Location
                  </span>
                  {myCheckIn ? (
                    <StatusPill tone="green">
                      <CheckCircle2 size={12} /> In {myCheckIn.location} · {myCheckIn.updatedAt}
                    </StatusPill>
                  ) : (
                    <StatusPill tone="neutral">Not checked in</StatusPill>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {quickSpots.map((spot) => {
                    const isHere = myCheckIn?.location === spot;
                    return (
                      <button
                        key={spot}
                        type="button"
                        onClick={() => checkInHere(spot)}
                        style={{
                          minHeight: 36,
                          padding: '0 10px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 600,
                          background: isHere ? 'var(--color-action-primary)' : 'var(--color-bg-subtle)',
                          color: isHere ? '#ffffff' : 'var(--color-text-primary)',
                          border: isHere ? '1px solid var(--color-action-primary)' : '1px solid var(--color-border-default)',
                        }}
                      >
                        {spot}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {showVolTeam && (
            <div className="surface-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Other Volunteers &amp; Active Roles
              </div>
              {teamMembers.map((tm) => (
                <div
                  key={tm.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    paddingTop: 6,
                    borderTop: '1px solid var(--border-default)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>
                      {tm.volunteer}{' '}
                      {tm.volunteer === myVolunteerName && (
                        <span style={{ fontSize: 12, color: 'var(--color-action-primary)' }}>(You)</span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {tm.role} · {tm.location}
                    </div>
                  </div>
                  <StatusPill tone={tm.status === 'Active now' ? 'green' : tm.status === 'Completed' ? 'neutral' : 'blue'}>
                    {tm.status}
                  </StatusPill>
                </div>
              ))}
            </div>
          )}

          {/* Channel Pills */}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
            {(['check-in-desk', 'hall-auditorium-1', 'accommodation-desk', 'general-ops'] as const).map((ch) => {
              const unread = getUnreadCount(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  onClick={() => selectVolChannel(ch)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    background: volChannel === ch ? 'var(--color-bg-brand)' : 'var(--bg-surface)',
                    color: volChannel === ch ? '#ffffff' : 'var(--text-secondary)',
                    border: volChannel === ch ? 'none' : '1px solid var(--border-default)',
                  }}
                >
                  <Hash size={12} /> {ch}
                  {unread > 0 && (
                    <span
                      style={{
                        minWidth: 16,
                        height: 16,
                        padding: '0 4px',
                        borderRadius: 999,
                        background: volChannel === ch ? '#ffffff' : 'var(--color-danger)',
                        color: volChannel === ch ? 'var(--color-bg-brand)' : '#ffffff',
                        fontSize: 12,
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {unread}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {volChannel === 'check-in-desk' && (() => {
            if (!volAccess.idCards) return <div className="surface-card" style={{ padding: 14, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--color-text-primary)' }}>ID cards &amp; check-in</strong>
                <div style={{ marginTop: 4 }}>The organiser hasn't turned this on for you. Ask them to give you access in Organiser Studio, Team &amp; access.</div>
              </div>;
            const q = volCheckInSearch.trim().toLowerCase();
            const matches = attendees.filter((a) => !q || a.name.toLowerCase().includes(q) || a.passId.toLowerCase().includes(q));
            return (
              <div className="surface-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>Check-in &amp; ID Card Desk</span>
                  <button
                    type="button"
                    className="tactile-btn btn-primary"
                    style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
                    onClick={() => setCheckInScanOpen(true)}
                  >
                    <Camera size={13} /> Scan QR
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Type attendee name or ID (e.g. Karthik)..."
                  value={volCheckInSearch}
                  onChange={(e) => setVolCheckInSearch(e.target.value)}
                  style={{ padding: '7px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 12 }}
                />
                {matches.map((a) => (
                  <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, gap: 6, paddingTop: 4, borderTop: '1px solid var(--border-default)' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{a.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{a.passId} · {a.college}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        onClick={() =>
                          setAttendees((prev) =>
                            prev.map((item) => (item.id === a.id ? { ...item, checkedIn: !item.checkedIn } : item))
                          )
                        }
                      >
                        <StatusPill tone={a.checkedIn ? 'green' : 'amber'}>
                          {a.checkedIn && <CheckCircle2 size={11} />}
                          {a.checkedIn ? 'Present' : 'Check in'}
                        </StatusPill>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setAttendees((prev) =>
                            prev.map((item) => (item.id === a.id ? { ...item, idCardIssued: !item.idCardIssued } : item))
                          )
                        }
                      >
                        <StatusPill tone={a.idCardIssued ? 'blue' : 'neutral'}>
                          {a.idCardIssued ? 'ID Issued' : 'Issue ID'}
                        </StatusPill>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}

          {volChannel === 'accommodation-desk' && (() => {
            if (!volAccess.stays) return <div className="surface-card" style={{ padding: 14, fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>
                <strong style={{ color: 'var(--color-text-primary)' }}>Accommodation</strong>
                <div style={{ marginTop: 4 }}>The organiser hasn't turned this on for you. Ask them to give you access in Organiser Studio, Team &amp; access.</div>
              </div>;
            const q = volStaySearch.trim().toLowerCase();
            const stayMatches = stays.filter((st) => !q || st.attendeeName.toLowerCase().includes(q) || st.room.toLowerCase().includes(q));
            return (
              <div className="surface-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700 }}>Accommodation Check-in &amp; Sync</span>
                  <button
                    type="button"
                    className="tactile-btn btn-outline"
                    style={{ padding: '4px 8px', fontSize: 12 }}
                    onClick={() => setVolNewStayOpen((v) => !v)}
                  >
                    <Plus size={12} /> {volNewStayOpen ? 'Close' : 'Add stay'}
                  </button>
                </div>
                {volNewStayOpen && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!volDraftStay.attendeeName.trim()) return;
                      setStays((prev) => [
                        {
                          id: `st-${Date.now()}`,
                          attendeeName: volDraftStay.attendeeName.trim(),
                          attendeeEmail: volDraftStay.attendeeEmail.trim().toLowerCase() || 'guest@iith.ac.in',
                          venue: volDraftStay.venue.trim() || 'IITH Guest House',
                          room: volDraftStay.room.trim() || 'Room 210',
                          checkIn: '09 Dec 2026',
                          checkOut: '13 Dec 2026',
                          nights: 4,
                          status: 'Assigned',
                          contactPhone: volDraftStay.contactPhone.trim() || undefined,
                        },
                        ...prev,
                      ]);
                      setVolDraftStay({ attendeeName: '', attendeeEmail: '', venue: 'IITH Guest House', room: '', contactPhone: '' });
                      setVolNewStayOpen(false);
                      showToast('Stay added & synced to Organiser Studio');
                    }}
                    style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8, borderRadius: 10, background: 'var(--bg-page)' }}
                  >
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      <input type="text" required placeholder="Attendee name *" value={volDraftStay.attendeeName} onChange={(e) => setVolDraftStay({ ...volDraftStay, attendeeName: e.target.value })} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-default)', fontSize: 12 }} />
                      <input type="email" placeholder="Email" value={volDraftStay.attendeeEmail} onChange={(e) => setVolDraftStay({ ...volDraftStay, attendeeEmail: e.target.value })} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-default)', fontSize: 12 }} />
                      <input type="text" placeholder="Room #" value={volDraftStay.room} onChange={(e) => setVolDraftStay({ ...volDraftStay, room: e.target.value })} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-default)', fontSize: 12 }} />
                      <input type="tel" placeholder="Contact phone" value={volDraftStay.contactPhone} onChange={(e) => setVolDraftStay({ ...volDraftStay, contactPhone: e.target.value })} style={{ padding: '6px 8px', borderRadius: 8, border: '1px solid var(--border-default)', fontSize: 12 }} />
                    </div>
                    <button type="submit" className="tactile-btn btn-primary" style={{ height: 32, fontSize: 12 }}>Save &amp; Sync Stay</button>
                  </form>
                )}
                <input
                  type="text"
                  placeholder="Type attendee name to check in..."
                  value={volStaySearch}
                  onChange={(e) => setVolStaySearch(e.target.value)}
                  style={{ padding: '7px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 12 }}
                />
                {stayMatches.map((st) => (
                  <div key={st.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, gap: 6, paddingTop: 4, borderTop: '1px solid var(--border-default)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{st.attendeeName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {st.venue} · {st.room} · {st.checkIn}→{st.checkOut} ({st.nights}n){st.contactPhone ? ` · ${st.contactPhone}` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className="tactile-btn btn-outline"
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        disabled={stayPhase(st) === 'Checked out'}
                        onClick={() =>
                          setStays((prev) =>
                            prev.map((item) => {
                              if (item.id !== st.id) return item;
                              return stayPhase(item) === 'Checked in'
                                ? { ...item, checkedOut: true }
                                : { ...item, status: 'Checked in', checkedOut: false, room: item.room === 'Unassigned' ? 'Room 210' : item.room };
                            })
                          )
                        }
                      >
                        {stayPhase(st) === 'Checked in' ? 'Check out' : stayPhase(st) === 'Checked out' ? 'Checked out' : 'Check in'}
                      </button>
                      <button
                        type="button"
                        className="tactile-btn btn-outline"
                        style={{ padding: '4px 8px', fontSize: 12, color: 'var(--color-action-primary)' }}
                        onClick={() => {
                          setStays((prev) =>
                            prev.map((item) =>
                              item.id === st.id
                                ? { ...item, extensionRequested: { extraNights: 1, requestedBy: 'Volunteer Desk', status: 'Pending payment' } }
                                : item
                            )
                          );
                          showToast(`Notified Organiser to extend ${st.attendeeName}'s stay`);
                        }}
                      >
                        +1d
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}

          <div className="surface-card" style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ fontSize: 12, fontWeight: 700 }}>Assigned Shifts</div>
            {volunteerShifts.map((sh) => {
              const isActive = sh.status === 'Active now';
              return (
                <div
                  key={sh.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: isActive ? 'var(--color-info-tint)' : 'var(--color-bg-page)',
                    border: isActive ? '1.5px solid var(--color-info)' : '1px solid var(--color-border-default)',
                    fontSize: 12,
                  }}
                >
                  <div style={{ fontWeight: isActive ? 700 : 500, color: isActive ? 'var(--color-info)' : 'var(--color-text-primary)' }}>
                    {sh.time} · {sh.role}
                  </div>
                  <div style={{ fontSize: 12, color: isActive ? 'var(--color-info)' : 'var(--color-text-secondary)', marginTop: 2 }}>
                    {sh.volunteer} · {sh.location}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // Programme Editor Tab inside Attendee App (ONLY for volunteers with calendar access)
    if (activeTab === 'programme' && hasVolunteerRole && volAccess.programme && setSessions) {
      return (
        <div key="tab-programme" className={animClass}>
          <VolunteerProgrammeEditor
            inline
            sessions={sessions}
            setSessions={setSessions}
            venues={venues}
            initialDay={selectedDay}
          />
        </div>
      );
    }

    // Exhibitor Tab inside Attendee App (ONLY unlocked via Organiser Invite!)
    if (activeTab === 'exhibitor' && hasExhibitorRole) {
      return (
        <div key="tab-exhibitor" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>Exhibitor · Booth E-14</span>
            <StatusPill tone="teal">OptoLab Instruments</StatusPill>
          </div>

          <div className="ios-segmented" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {(['overview', 'booth', 'leads'] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`ios-seg-btn ${exSubTab === t ? 'is-active' : ''}`}
                onClick={() => setExSubTab(t)}
              >
                {t === 'booth' ? 'Booth & setup' : t === 'leads' ? `Leads (${contacts.length})` : 'Overview'}
              </button>
            ))}
          </div>

          {exSubTab === 'overview' && (
            <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>Booth E-14 · Exhibition Area</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{contacts.length} leads captured · 3 / 4 exhibitor passes active</div>
              <button type="button" className="tactile-btn btn-primary" onClick={() => setAddContactOpen(true)}>
                <QrCode size={14} /> Scan attendee Connect QR
              </button>
            </div>
          )}

          {exSubTab === 'booth' && (
            <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>230V / 15A Power &amp; Surge</span><StatusPill tone="green">Verified</StatusPill></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Exhibitor Wi-Fi</span><StatusPill tone="green">Online</StatusPill></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Demo Safety Clearance</span><StatusPill tone="green">Approved</StatusPill></div>
            </div>
          )}

          {exSubTab === 'leads' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="tactile-btn btn-outline"
                style={{ width: '100%', height: 38, fontSize: 12 }}
                onClick={() => {
                  const rows = [
                    ['Name', 'Phone', 'Email', 'College', 'Location', 'Notes'],
                    ...contacts.map((c) => [c.name, c.phone, c.email, c.college, c.location, c.notes]),
                  ];
                  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = 'OptoLab_Booth_E14_Leads.csv';
                  a.click();
                  URL.revokeObjectURL(url);
                  showToast('Exported leads to CSV');
                }}
              >
                <Download size={14} /> Export Leads (.csv)
              </button>
              {contacts.map((c) => (
                <button key={c.id} type="button" className="schedule-card" onClick={() => pushRoute({ name: 'contact', contactId: c.id })}>
                  <span className="accent-bar" style={{ background: '#1a73e8' }} />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{c.name} · {c.college}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{c.phone} · {c.orcid ? `ORCID ${c.orcid}` : c.email}</div>
                  </div>
                  <ChevronRight size={15} color="#94a3b8" />
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (activeTab === 'qr-scan') {
      return (
        <div key="tab-qr-scan" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="surface-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-text-primary)' }}>My Connect QR</div>
            <div style={{ background: '#ffffff', padding: 14, borderRadius: 18, border: '1px solid var(--color-border-default)' }}>
              <QrPattern size={160} value={`CONNECT:${activeUserEmail}`} />
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
              {myAttendee?.name ?? effectiveProfile.name} · {activeUserEmail}
            </div>
            <button
              type="button"
              className="tactile-btn btn-primary"
              style={{ width: '100%', minHeight: 48, borderRadius: 999 }}
              onClick={() => setQrScannerOpen(true)}
            >
              <Camera size={16} /> Open QR Scanner
            </button>
          </div>
        </div>
      );
    }

    if (activeTab === 'transport') {
      const canEditTransport = hasVolunteerRole && Boolean(volAccess.transport) && Boolean(setTransportRoutes);
      return (
        <div key="tab-transport" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Getting to IIT Hyderabad</h2>
            {canEditTransport && (
              <button
                type="button"
                className={`tactile-btn ${editTransport ? 'btn-primary' : 'btn-outline'}`}
                style={{ minHeight: 34, padding: '0 12px', fontSize: 12, borderRadius: 999, flexShrink: 0 }}
                onClick={() => setEditTransport((v) => !v)}
              >
                <Pencil size={13} /> {editTransport ? 'Done' : 'Edit routes'}
              </button>
            )}
          </div>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 4px' }}>
            Kandi, Sangareddy · RGIA Airport, Secunderabad &amp; Lingampally routes
          </p>
          {canEditTransport && editTransport && setTransportRoutes && (
            <TransportEditor routes={transportRoutes} setRoutes={setTransportRoutes} />
          )}
          {transportRoutes.map((r) => {
            const isOpen = expandedRoute === r.id;
            return (
              <div key={r.id} className="surface-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <button type="button" onClick={() => setExpandedRoute(isOpen ? null : r.id)} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, width: '100%', textAlign: 'left' }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      background: 'var(--color-action-primary-tint)',
                      color: 'var(--color-action-primary)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      marginTop: 2,
                    }}
                  >
                    <Bus size={18} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', lineHeight: 1.3 }}>{r.title}</div>
                      <span style={{ flexShrink: 0 }}><StatusPill tone={r.tone}>{r.badge}</StatusPill></span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.35 }}>{r.subtitle}</div>
                  </div>
                  <ChevronDown size={16} style={{ flexShrink: 0, marginTop: 4, color: 'var(--color-text-secondary)', transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 160ms' }} />
                </button>
                {isOpen && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 4, borderTop: '1px solid var(--color-border-default)' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, background: 'var(--color-bg-page)', borderRadius: 14, padding: '10px 12px', textAlign: 'center' }}>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-primary)' }}>{r.badge}</div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>ETA / Mode</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-primary)' }}>{r.steps.length} stops</div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Route</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-primary)' }}>IITH Kandi</div>
                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Drop-off</div>
                      </div>
                    </div>
                    <div className="route-stepper">
                      {r.steps.map((st, idx) => (
                        <div key={idx} className="route-step">
                          <span className="route-step-dot" style={{ background: r.accent }} />
                          <span>{st}</span>
                        </div>
                      ))}
                    </div>
                    {safeUrl(r.mapsUrl) && (
                    <a
                      href={safeUrl(r.mapsUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="tactile-btn btn-primary"
                      style={{ width: '100%', minHeight: 44, borderRadius: 999, textDecoration: 'none' }}
                    >
                      Open in Google Maps <ExternalLink size={14} />
                    </a>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    if (activeTab === 'nearby') {
      const canEditNearby = hasVolunteerRole && Boolean(volAccess.nearby) && Boolean(setNearbySpots);
      return (
        <div key="tab-nearby" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Nearby &amp; Refreshments</h2>
            {canEditNearby && (
              <button
                type="button"
                className={`tactile-btn ${editNearby ? 'btn-primary' : 'btn-outline'}`}
                style={{ minHeight: 34, padding: '0 12px', fontSize: 12, borderRadius: 999, flexShrink: 0 }}
                onClick={() => setEditNearby((v) => !v)}
              >
                <Pencil size={13} /> {editNearby ? 'Done' : 'Edit places'}
              </button>
            )}
          </div>
          <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '0 0 4px' }}>
            Curated by conference organisers · Tap to open in Google Maps
          </p>
          {canEditNearby && editNearby && setNearbySpots && (
            <NearbyEditor spots={nearbySpots} setSpots={setNearbySpots} />
          )}
          {nearbySpots.map((s) => (
            <div key={s.id} className="surface-card" style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  background: 'var(--color-action-primary-tint)',
                  color: 'var(--color-action-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <MapPin size={18} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>{s.title}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>{s.subtitle}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                  <StatusPill tone={s.tone}>{s.badge}</StatusPill>
                  {safeUrl(s.mapsUrl) && (
                    <a
                      href={safeUrl(s.mapsUrl)}
                      target="_blank"
                      rel="noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: 'var(--color-action-primary)', textDecoration: 'none' }}
                    >
                      Google Maps <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (activeTab === 'wallet') {
      const filteredContacts = contacts.filter((c) => {
        const q = contactSearch.trim().toLowerCase();
        if (!q) return true;
        return c.name.toLowerCase().includes(q) || c.college.toLowerCase().includes(q) || c.notes.toLowerCase().includes(q) || c.phone.includes(q);
      });

      const passColors: Record<string, string> = {
        current: 'linear-gradient(150deg, #0F6F8A 0%, #0B3A4B 52%, #06222D 100%)',
        'obs-2025': 'linear-gradient(150deg, #2F55C8 0%, #1E3A8A 55%, #101F4D 100%)',
        'ilim-2025': 'linear-gradient(150deg, #1B7F76 0%, #134E4A 55%, #0A2B29 100%)',
        'npc-2024': 'linear-gradient(150deg, #6D3FD1 0%, #4C1D95 55%, #2A0F55 100%)',
      };

      const walletPasses: {
        id: string;
        name: string;
        dates: string;
        location: string;
        role: string;
        badge: string;
        passCode: string;
        isCurrent: boolean;
        conf?: AttendedConference;
      }[] = [
          ...(inActiveConference
            ? [
                {
                  id: 'current',
                  name: CONFERENCE_META.name,
                  dates: CONFERENCE_META.dates,
                  location: CONFERENCE_META.venue,
                  role: myAttendee?.tier ?? 'Delegate',
                  badge: myAttendee?.checkedIn ? 'Checked in' : 'Active pass',
                  passCode: myAttendee?.id?.toUpperCase() ?? 'ASTRO-2026',
                  isCurrent: true,
                },
              ]
            : []),
          ...attendedConfs.map((conf) => ({
            id: conf.id,
            name: conf.name,
            dates: conf.dates,
            location: conf.location,
            role: conf.role,
            badge: conf.certificateStatus,
            passCode: conf.id.toUpperCase(),
            isCurrent: false,
            conf,
          })),
        ];

      if (walletPasses.length === 0) {
        return (
          <div key="tab-wallet-empty" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 15, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <WalletIcon size={16} color="var(--color-text-brand)" /> Active Passes (0)
              </span>
              <button
                type="button"
                className="tactile-btn btn-outline"
                style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
                onClick={openAddConference}
              >
                <Plus size={13} /> Add
              </button>
            </div>
            <div className="surface-card" style={{ padding: '28px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <WalletIcon size={28} color="var(--color-text-tertiary)" />
              <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                Wallet not yet updated
              </div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
                Your conference passes and certificates will appear here once you join an event or add a conference.
              </div>
              <button
                type="button"
                className="tactile-btn btn-primary"
                style={{ minHeight: 42, padding: '0 18px', borderRadius: 999, fontSize: 13, marginTop: 4 }}
                onClick={openAddConference}
              >
                <Plus size={14} /> Add Conference
              </button>
            </div>
          </div>
        );
      }

      const activeIdxRaw = walletPasses.findIndex((p) => p.id === selectedWalletPassId);
      const activeIndex = activeIdxRaw >= 0 ? activeIdxRaw : 0;
      const activePass = walletPasses[activeIndex];
      const selectedAttendedConf = activePass.conf;
      // Deck rule: the card directly behind the front one always comes forward next,
      // whichever way the front card is thrown. The thrown card goes to the back.
      const advancePass = (throwDir: 'left' | 'right' = 'left') => {
        if (walletSlideDir || walletPasses.length <= 1) return;
        setWalletSlideDir(throwDir);
        triggerHaptic();
        const nextId = walletPasses[(activeIndex + 1) % walletPasses.length].id;
        window.setTimeout(() => {
          setSelectedWalletPassId(nextId);
          setWalletSlideDir(null);
          setWalletDragX(0);
        }, 240);
      };
      // Reverse: the card at the very back returns to the front.
      const retreatPass = () => {
        if (walletSlideDir || walletPasses.length <= 1) return;
        triggerHaptic();
        setSelectedWalletPassId(walletPasses[(activeIndex - 1 + walletPasses.length) % walletPasses.length].id);
      };
      const renderWalletCardBody = (pass: typeof activePass, idx: number) => (
        <>
          <div className="wallet-pass-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.18)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <PhotonicsMark size={16} />
              </div>
              <span style={{ fontSize: 13, fontWeight: 700, fontFamily: 'monospace', color: '#ffffff' }}>
                {pass.passCode}
              </span>
            </div>
            <span
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: '4px 10px',
                borderRadius: 999,
                background: 'rgba(255,255,255,0.18)',
                color: '#ffffff',
              }}
            >
              {pass.badge}
            </span>
          </div>

          <div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.78)' }}>{pass.location}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 21, fontWeight: 700, lineHeight: 1.2, marginTop: 2 }}>
              {pass.name}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)' }}>Date</div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{pass.dates}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)' }}>Role</div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>{pass.role}</div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.72)' }}>Pass</div>
              <div style={{ fontSize: 13, fontWeight: 600, marginTop: 2 }}>
                {idx + 1} of {walletPasses.length}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'rgba(255,255,255,0.82)', paddingTop: 2 }}>
            <span>{myAttendee?.name ?? 'Delegate'}</span>
            <span className="wallet-hint">Swipe to switch</span>
          </div>
        </>
      );

      return (
        <div key="tab-wallet" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Interactive Stacked Wallet Card Deck (Tap or Swipe to cycle) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 15, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <WalletIcon size={16} color="var(--color-text-brand)" /> Active Passes ({walletPasses.length})
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
                  onClick={() => pushRoute({ name: 'all-passes' })}
                >
                  View all <ChevronRight size={13} />
                </button>
                <button type="button" className="tactile-btn btn-outline" style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }} onClick={openAddConference}>
                  <Plus size={13} /> Add
                </button>
              </div>
            </div>

            <div
              className="wallet-stack-stage"
              role="region"
              aria-label={`Active pass ${activePass.name}. Slide left or right to view other passes.`}
              style={{ paddingTop: Math.min(walletPasses.length - 1, 3) * 38 }}
              onPointerDown={(e) => {
                walletSwipeStartX.current = e.clientX;
                setWalletDragX(0);
              }}
              onPointerMove={(e) => {
                if (walletSwipeStartX.current === null) return;
                const dx = e.clientX - walletSwipeStartX.current;
                setWalletDragX(Math.max(-90, Math.min(90, dx)));
              }}
              onPointerUp={(e) => {
                if (walletSwipeStartX.current === null) return;
                const dx = e.clientX - walletSwipeStartX.current;
                walletSwipeStartX.current = null;
                setWalletDragX(0);
                if (dx < -36) advancePass('left');
                else if (dx > 36) advancePass('right');
              }}
              onPointerCancel={() => {
                walletSwipeStartX.current = null;
                setWalletDragX(0);
              }}
            >
              {walletPasses.map((pass, i) => {
                const depth = (i - activeIndex + walletPasses.length) % walletPasses.length;
                const isTop = depth === 0;
                const leaving = isTop && walletSlideDir !== null;
                const dragging = isTop && walletDragX !== 0 && !walletSlideDir;
                let transform: string | undefined;
                if (leaving) {
                  transform = walletSlideDir === 'left'
                    ? 'translateX(-64%) rotate(-6deg)'
                    : 'translateX(64%) rotate(6deg)';
                } else if (dragging) {
                  transform = `translateX(${walletDragX}px) rotate(${walletDragX * 0.04}deg)`;
                }
                return (
                  <div
                    key={pass.id}
                    className={`wallet-stack-card ${isTop ? 'is-top' : 'is-stacked'}`}
                    aria-hidden={isTop ? undefined : true}
                    style={{
                      background: passColors[pass.id] ?? passColors['obs-2025'],
                      ['--depth' as string]: Math.min(depth, 3),
                      ['--drag' as string]: isTop ? walletDragX : 0,
                      zIndex: leaving ? walletPasses.length + 1 : walletPasses.length - depth,
                      opacity: depth > 3 ? 0 : 1,
                      transform,
                      transition: dragging ? 'none' : undefined,
                    }}
                  >
                    <div className="wallet-peek">
                      <span className="wallet-peek-name">{pass.name}</span>
                      <span className="wallet-peek-badge">{pass.badge}</span>
                    </div>
                    <div className="wallet-card-body">{renderWalletCardBody(pass, i)}</div>
                  </div>
                );
              })}
            </div>

            {/* Scannable QR Strip (shown only for active conference pass, hidden for past events) */}
            <div className="surface-card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              {activePass.isCurrent && (
                <>
                  <div style={{ background: '#ffffff', padding: 10, borderRadius: 14, border: '1px solid var(--color-border-default)' }}>
                    <QrPattern size={108} value={myAttendee?.passId ?? activePass.passCode} />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                    Scan at registration desk · {activePass.passCode}
                  </div>
                </>
              )}
              <div style={{ display: 'flex', gap: 8, width: '100%' }}>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 40, padding: '0 14px', borderRadius: 999 }}
                  onClick={retreatPass}
                  aria-label="Previous pass"
                >
                  <ChevronLeft size={16} />
                </button>
                {activePass.isCurrent ? (
                  <button
                    type="button"
                    className="tactile-btn btn-outline"
                    style={{ flex: 1, minHeight: 40, borderRadius: 999, color: 'var(--color-action-primary)' }}
                    onClick={() => pushRoute({ name: 'my-qr' })}
                  >
                    Full-Screen Pass &amp; Details
                  </button>
                ) : selectedAttendedConf ? (
                  <button
                    type="button"
                    className="tactile-btn btn-outline"
                    style={{ flex: 1, minHeight: 40, borderRadius: 999, color: 'var(--color-action-primary)' }}
                    onClick={() => openEditConference(selectedAttendedConf)}
                  >
                    Details &amp; Edit Paper / Files
                  </button>
                ) : null}
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 40, padding: '0 14px', borderRadius: 999 }}
                  onClick={() => advancePass('left')}
                  aria-label="Next pass"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>

            {/* Paper, Poster, Abstract & Certificate details for selected attended conference */}
            {selectedAttendedConf && (
              <div className="surface-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-bg-brand)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <FileText size={14} /> Presentation &amp; Documents
                  </span>
                  <StatusPill tone="indigo">{selectedAttendedConf.presentationType ?? 'Delegate'}</StatusPill>
                </div>

                {selectedAttendedConf.paperTitle ? (
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 600 }}>PAPER / POSTER TITLE</div>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2, lineHeight: 1.35 }}>
                      {selectedAttendedConf.paperTitle}
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    No paper or poster title added yet.
                  </div>
                )}

                {selectedAttendedConf.abstractText && (
                  <div style={{ background: 'var(--bg-subtle)', borderRadius: 10, padding: '8px 10px' }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 2 }}>ABSTRACT</div>
                    <div style={{ fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.45 }}>
                      {selectedAttendedConf.abstractText}
                    </div>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div style={{ border: '1px solid var(--border-default)', borderRadius: 10, padding: '8px 10px', fontSize: 12 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>CERTIFICATE</div>
                    <div style={{ fontWeight: 600, color: selectedAttendedConf.certificateFileName ? 'var(--green-600)' : 'var(--text-secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {selectedAttendedConf.certificateFileName ?? 'Not attached'}
                    </div>
                  </div>
                  <div style={{ border: '1px solid var(--border-default)', borderRadius: 10, padding: '8px 10px', fontSize: 12 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>POSTER / PAPER</div>
                    <div style={{ fontWeight: 600, color: selectedAttendedConf.posterFileName ? 'var(--color-action-primary)' : 'var(--text-secondary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {selectedAttendedConf.posterFileName ?? 'Not attached'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className="tactile-btn btn-tonal"
                  style={{ width: '100%', height: 36, fontSize: 12 }}
                  onClick={() => openEditConference(selectedAttendedConf)}
                >
                  <Upload size={13} /> Add / update paper, abstract, poster &amp; certificate
                </button>
              </div>
            )}

          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 15, fontWeight: 600 }}>Saved connections ({contacts.length})</span>
              <button type="button" className="tactile-btn btn-primary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => setQrScannerOpen(true)}>
                <Camera size={13} /> Scan QR
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: 12, padding: '0 10px', height: 38 }}>
              <Search size={14} color="var(--color-text-secondary)" />
              <input type="text" value={contactSearch} onChange={(e) => setContactSearch(e.target.value)} placeholder="Recall by name, college, or topic..." style={{ border: 'none', outline: 'none', flex: 1, fontSize: 13, background: 'transparent' }} />
            </div>

            {filteredContacts.map((c) => (
              <button key={c.id} type="button" className="schedule-card" onClick={() => pushRoute({ name: 'contact', contactId: c.id })}>
                <span className="accent-bar" style={{ background: '#1a73e8' }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{c.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.college} · {c.phone}
                  </div>
                </div>
                <ChevronRight size={16} color="#94a3b8" />
              </button>
            ))}
          </div>
        </div>
      );
    }

    // Default: Today · Conference timetable (official or personal uploaded PDF)
    const activeSourceSessions = inActiveConference ? sessions : personalSessions;
    const availablePersonalDays = Array.from(new Set(personalSessions.map((s) => s.day))).sort((a, b) => a - b);
    const activeDay =
      inActiveConference || availablePersonalDays.length <= 1
        ? selectedDay
        : availablePersonalDays.includes(selectedDay)
          ? selectedDay
          : availablePersonalDays[0];
    const starredCount = Object.values(starredIds).filter(Boolean).length;
    const todaySessions = activeSourceSessions.filter((s) => {
      if (inActiveConference && s.day !== selectedDay) return false;
      if (!inActiveConference && availablePersonalDays.length > 1 && s.day !== activeDay) return false;
      if (agendaFilter === 'starred' && !starredIds[s.id]) return false;
      if (categoryFilter !== 'all') {
        const text = `${s.title} ${s.track ?? ''}`.toLowerCase();
        if (categoryFilter === 'plenary') {
          if (s.category !== 'keynote' && !/\b(?:plenary|keynote)\b/.test(text)) return false;
        } else if (categoryFilter === 'meal') {
          if (
            s.category !== 'break' &&
            !/\b(?:tea|hi-?tea|high\s+tea|coffee|refreshments?|breakfast|lunch|dinner|banquet|meal)\b/.test(text)
          ) {
            return false;
          }
        } else if (categoryFilter === 'talk') {
          if (s.category !== 'talk' && !/\b(?:oral|technical\s+session|invited\s+talk|talk|session)\b/.test(text)) {
            return false;
          }
        } else if (s.category !== categoryFilter) {
          return false;
        }
      }
      const q = homeSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.venue.toLowerCase().includes(q) ||
        (s.speaker ?? '').toLowerCase().includes(q) ||
        (s.track ?? '').toLowerCase().includes(q)
      );
    });
    const groupedToday = groupByTimeSlot(todaySessions);
    const latestMention = myMentions[myMentions.length - 1];
    return (
      <div key="tab-today" className={animClass} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* Volunteer @Mention Immediate Check Alert at top of Today */}
        {hasVolunteerRole && latestMention && (
          <button
            type="button"
            className="schedule-card"
            style={{
              background: 'var(--color-warning-tint)',
              borderColor: '#fcd34d',
              padding: '10px 12px',
            }}
            onClick={() => {
              setVolChannel(latestMention.channel);
              pushRoute({ name: 'volunteer-chat' });
            }}
          >
            <span className="accent-bar" style={{ background: '#f59e0b', minHeight: 32 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#b45309' }}>
                  TAGGED FOR YOU · #{latestMention.channel}
                </span>
                <span style={{ fontSize: 12, color: '#92400e' }}>{latestMention.time}</span>
              </div>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {latestMention.text}
              </div>
            </div>
            <ChevronRight size={15} color="#b45309" />
          </button>
        )}

        {(() => {
          const bannerName = inActiveConference ? CONFERENCE_META.name : (personalConfName || 'My Schedule');
          const yearMatch = bannerName.match(/^(.*\S)\s+(\d{4})$/);
          return (
            <header className="event-banner banner-hero" aria-label={bannerName}>
              <div className="banner-eyebrow">
                <span>{inActiveConference ? 'Astrophysics & Optics' : 'Personal schedule'}</span>
                {!inActiveConference && (
                  <button type="button" className="banner-link" onClick={() => setUploadSchedOpen(true)}>
                    <Upload size={12} /> Update to v{personalScheduleVersion + 1}
                  </button>
                )}
              </div>
              <h2 className="banner-title">
                {yearMatch ? (
                  <>
                    <span className="sr-only">{bannerName}</span>
                    <span aria-hidden="true">
                      {yearMatch[1]} <span className="banner-year">{yearMatch[2]}</span>
                    </span>
                  </>
                ) : (
                  bannerName
                )}
              </h2>
              {inActiveConference ? (
                <>
                  <ul className="banner-facts">
                    <li><Calendar size={15} strokeWidth={1.8} /> {CONFERENCE_META.dates}</li>
                    <li><MapPin size={15} strokeWidth={1.8} /> {CONFERENCE_META.venue}</li>
                  </ul>
                  <div className="banner-progress">
                    <div className="banner-steps" role="tablist" aria-label="Conference day">
                      {([0, 1, 2, 3, 4] as const).map((d) => (
                        <button
                          key={d}
                          type="button"
                          role="tab"
                          aria-selected={d === selectedDay}
                          aria-label={DAY_LABELS[d]}
                          className={`banner-step ${d === selectedDay ? 'is-now' : d < selectedDay ? 'is-past' : ''}`}
                          onClick={() => { triggerHaptic(); setSelectedDay(d); }}
                        />
                      ))}
                    </div>
                    <div className="banner-dayrow">
                      <button
                        type="button"
                        className="banner-arrow"
                        aria-label="Previous day"
                        disabled={selectedDay === 0}
                        onClick={() => setSelectedDay((d) => Math.max(0, d - 1) as 0 | 1 | 2 | 3 | 4)}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <div className="banner-day" aria-live="polite">{DAY_LABELS[selectedDay]}</div>
                      <button
                        type="button"
                        className="banner-arrow"
                        aria-label="Next day"
                        disabled={selectedDay === 4}
                        onClick={() => setSelectedDay((d) => Math.min(4, d + 1) as 0 | 1 | 2 | 3 | 4)}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="banner-meta">Personal PDF schedule · v{personalScheduleVersion}</p>
                  {availablePersonalDays.length > 1 && (
                    <div className="banner-progress">
                      <div className="banner-steps" role="tablist" aria-label="Schedule day">
                        {availablePersonalDays.map((d) => (
                          <button
                            key={d}
                            type="button"
                            role="tab"
                            aria-selected={d === activeDay}
                            aria-label={`Day ${d}`}
                            className={`banner-step ${d === activeDay ? 'is-now' : d < activeDay ? 'is-past' : ''}`}
                            onClick={() => { triggerHaptic(); setSelectedDay(d); }}
                          />
                        ))}
                      </div>
                      <div className="banner-dayrow">
                        <button
                          type="button"
                          className="banner-arrow"
                          aria-label="Previous day"
                          disabled={availablePersonalDays.indexOf(activeDay) <= 0}
                          onClick={() => {
                            const i = availablePersonalDays.indexOf(activeDay);
                            if (i > 0) setSelectedDay(availablePersonalDays[i - 1]);
                          }}
                        >
                          <ChevronLeft size={18} />
                        </button>
                        <div className="banner-day" aria-live="polite">Day {activeDay}</div>
                        <button
                          type="button"
                          className="banner-arrow"
                          aria-label="Next day"
                          disabled={availablePersonalDays.indexOf(activeDay) >= availablePersonalDays.length - 1}
                          onClick={() => {
                            const i = availablePersonalDays.indexOf(activeDay);
                            if (i >= 0 && i < availablePersonalDays.length - 1) setSelectedDay(availablePersonalDays[i + 1]);
                          }}
                        >
                          <ChevronRight size={18} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </header>
          );
        })()}

        {/* Homepage Quick Connect: My QR + Scanner */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <button type="button" className="tactile-btn btn-primary" style={{ height: 42, fontSize: 13 }} onClick={() => pushRoute({ name: 'my-qr' })}>
            <QrCode size={15} /> My QR
          </button>
          <button type="button" className="tactile-btn btn-outline" style={{ height: 42, fontSize: 13 }} onClick={() => setQrScannerOpen(true)}>
            <Camera size={15} /> Scan QR
          </button>
        </div>

        {inActiveConference && roleInvites.some((i) => i.role === 'exhibitor') && (
          <button type="button" className="tactile-btn btn-outline" style={{ height: 42, fontSize: 13, width: '100%' }} onClick={() => pushRoute({ name: 'exhibition' })}>
            <MapPin size={15} /> Exhibition &amp; booths
          </button>
        )}

        {/* Presenter / Chair quick selector & pinned priority cards */}
        {activeSourceSessions.length > 0 && (
          <button
            type="button"
            className="tactile-btn btn-outline"
            style={{
              height: 40,
              fontSize: 13,
              width: '100%',
              justifyContent: 'space-between',
              padding: '0 12px',
            }}
            onClick={() => setPresenterPickerOpen(true)}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Mic size={15} color="#e11d48" /> Presenter / Chair Role
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>
              {activeSourceSessions.filter((s) => getEffectiveSessionRole(s, mySessionRoles)).length > 0
                ? `${activeSourceSessions.filter((s) => getEffectiveSessionRole(s, mySessionRoles)).length} pinned`
                : 'Mark yours'}
            </span>
          </button>
        )}

        {activeSourceSessions
          .filter((s) => getEffectiveSessionRole(s, mySessionRoles))
          .map((s) => {
            const roleMeta = SESSION_ROLE_META[getEffectiveSessionRole(s, mySessionRoles)!];
            return (
              <button
                key={`pin-${s.id}`}
                type="button"
                className="schedule-card"
                style={{
                  background: `color-mix(in srgb, ${roleMeta.color} 11%, var(--color-bg-surface))`,
                  borderColor: `color-mix(in srgb, ${roleMeta.color} 50%, var(--color-border-default))`,
                  padding: '10px 12px',
                }}
                onClick={() => pushRoute({ name: 'session', sessionId: s.id })}
              >
                <span className="accent-bar" style={{ background: roleMeta.color, width: 5, minHeight: 32 }} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: '0.03em',
                        padding: '2px 6px',
                        borderRadius: 999,
                        background: roleMeta.color,
                        color: '#ffffff',
                      }}
                    >
                      {roleMeta.badge}
                    </span>
                    <span style={{ fontSize: 12, fontWeight: 700, color: roleMeta.color, fontVariantNumeric: 'tabular-nums' }}>
                      {s.start}–{s.end}
                    </span>
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {s.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>{s.venue}</div>
                </div>
                <ChevronRight size={16} color={roleMeta.color} />
              </button>
            );
          })}

        {/* Same-day poster notice (compact single row) */}
        {inActiveConference && myPoster && (
          <button
            type="button"
            className="schedule-card"
            style={{ background: 'var(--color-action-primary-tint)', borderColor: 'var(--color-action-primary)', padding: '8px 12px' }}
            onClick={() => pushRoute({ name: 'session', sessionId: 'poster-viewing' })}
          >
            <span className="accent-bar" style={{ background: 'var(--color-action-primary)', minHeight: 24 }} />
            <div style={{ flex: 1, fontSize: 12 }}>
              <strong style={{ color: 'var(--color-action-primary)' }}>Your poster today:</strong> {myPoster.board} · {myPoster.time}
            </div>
            <ChevronRight size={15} color="#1a73e8" />
          </button>
        )}

        {/* All / Saved filter (day is chosen in the banner above) */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
          <div className="ios-segmented" style={{ gridTemplateColumns: '1fr 1fr', width: 144 }}>
            <button
              type="button"
              className={`ios-seg-btn ${agendaFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setAgendaFilter('all')}
            >
              All
            </button>
            <button
              type="button"
              className={`ios-seg-btn ${agendaFilter === 'starred' ? 'is-active' : ''}`}
              style={{ whiteSpace: 'nowrap' }}
              onClick={() => setAgendaFilter('starred')}
            >
              <Star size={11} fill={agendaFilter === 'starred' ? '#eab308' : 'none'} color={agendaFilter === 'starred' ? '#ca8a04' : 'currentColor'} />
              Saved{starredCount > 0 ? ` (${starredCount})` : ''}
            </button>
          </div>
        </div>

        {/* Live Session Search */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: 12, padding: '0 10px', height: 36 }}>
          <Search size={14} color="var(--color-text-secondary)" />
          <input
            type="text"
            value={homeSearch}
            onChange={(e) => setHomeSearch(e.target.value)}
            placeholder="Search talks, speakers, or rooms..."
            style={{ border: 'none', outline: 'none', flex: 1, fontSize: 13, background: 'transparent' }}
          />
        </div>

        {/* Category Icon Tiles (Design System v1 icon + label) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 6 }}>
          {(
            [
              { id: 'all', label: 'All', Icon: Calendar },
              { id: 'plenary', label: 'Plenary', Icon: Mic },
              { id: 'talk', label: 'Talks', Icon: MessageSquare },
              { id: 'poster', label: 'Posters', Icon: LayoutGrid },
              { id: 'meal', label: 'Meals', Icon: Coffee },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = categoryFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCategoryFilter(id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  minHeight: 54,
                  padding: '6px 4px',
                  borderRadius: 14,
                  fontSize: 12,
                  fontWeight: active ? 700 : 500,
                  background: active ? 'var(--color-action-primary-tint)' : 'var(--color-bg-surface)',
                  color: active ? 'var(--color-action-primary)' : 'var(--color-text-secondary)',
                  border: active ? '1.5px solid var(--color-action-primary)' : '1px solid var(--color-border-default)',
                }}
              >
                <Icon size={16} strokeWidth={1.75} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {groupedToday.length > 0 ? (
            groupedToday.map(renderTimeSlotGroup)
          ) : (
            <div className="surface-card" style={{ textAlign: 'center', padding: 20, fontSize: 13, color: 'var(--text-secondary)' }}>
              {agendaFilter === 'starred'
                ? 'No saved sessions on this day yet. Tap any session to save it to your agenda.'
                : 'No matching sessions found for this day.'}
            </div>
          )}
        </div>

        <button type="button" className="tactile-btn btn-tonal" style={{ width: '100%', height: 46, marginTop: 2 }} onClick={() => pushRoute({ name: 'venues' })}>
          <MapPin size={16} /> Find a venue
        </button>

        {/* Subtle Stay Alert Link at the bottom */}
        {myStay && (
          <button
            type="button"
            onClick={() => pushRoute({ name: 'profile' })}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              borderRadius: 12,
              fontSize: 12,
              color: myStay.status === 'Ending soon' ? 'var(--color-danger)' : 'var(--text-secondary)',
              background: myStay.status === 'Ending soon' ? 'var(--color-danger-tint)' : 'transparent',
            }}
          >
            <span>
              {myStay.status === 'Ending soon' ? 'Stay ending soon · Check room details' : `${myStay.venue} · ${myStay.room}`}
            </span>
            <ArrowRight size={14} color={myStay.status === 'Ending soon' ? 'var(--color-danger)' : '#64748b'} />
          </button>
        )}
      </div>
    );
  };

  const navItems: { id: TabId; label: string; ariaLabel?: string; icon: React.FC<{ size?: number; strokeWidth?: number }> }[] = inActiveConference
    ? [
        { id: 'today', label: 'Today', icon: Calendar },
        ...(hasVolunteerRole ? [{ id: 'volunteer' as const, label: 'Volunteer', icon: Users }] : []),
        ...(hasVolunteerRole && volAccess.programme && setSessions
          ? [{ id: 'programme' as const, label: 'Programme', ariaLabel: 'Edit programme', icon: Pencil }]
          : []),
        { id: 'transport', label: 'Transport', icon: Bus },
        { id: 'nearby', label: 'Nearby', icon: Coffee },
        { id: 'wallet', label: 'Wallet', icon: WalletIcon },
      ]
    : [
        { id: 'profile', label: 'Profile', icon: User },
        ...(personalSessions.length > 0 ? [{ id: 'today' as const, label: 'Schedule', icon: Calendar }] : []),
        { id: 'wallet', label: 'Wallet', icon: WalletIcon },
        { id: 'qr-scan', label: 'QR Scan', icon: QrCode },
      ];
  if (inActiveConference && hasExhibitorRole) navItems.push({ id: 'exhibitor', label: 'Exhibitor', icon: Store });

  return (
    <div className="mobile-stage">
      <div className="phone-frame">
        <div className="ios-status-bar" aria-hidden="true">
          <span>9:41</span>
          <span className="ios-dynamic-island" />
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
            <span>5G</span>
            <span
              style={{
                width: 20,
                height: 10,
                borderRadius: 3,
                border: '1.2px solid currentColor',
                padding: 1.5,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <span style={{ width: '82%', height: '100%', background: 'currentColor', borderRadius: 1 }} />
            </span>
          </span>
        </div>
        {renderAppBar()}
        <main className="screen-scroll">{renderBody()}</main>

        {toast && <div className="toast-banner">{toast}</div>}

        <nav
          className={`bottom-nav${navItems.length >= 6 ? ' is-dense' : ''}`}
          style={{ gridTemplateColumns: `repeat(${navItems.length}, 1fr)` }}
          aria-label="Attendee navigation"
        >
          {navItems.map(({ id, label, ariaLabel, icon: Icon }) => {
            const isAct = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                className={`bottom-nav-item ${isAct ? 'is-active' : ''}`}
                aria-label={ariaLabel}
                onClick={() => switchTab(id)}
              >
                <Icon size={navItems.length >= 6 ? 18 : 20} strokeWidth={isAct ? 2 : 1.6} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {confModalTarget !== null && (
          <div className="modal-backdrop" onClick={() => setConfModalTarget(null)}>
            <form className="modal-panel" style={{ maxHeight: '86vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveConference}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>
                {confModalTarget === 'new' ? 'Add attended conference' : 'Edit paper, abstract & files'}
              </h3>
              <input
                type="text"
                required
                placeholder="Conference name *"
                value={draftConf.name}
                onChange={(e) => setDraftConf({ ...draftConf, name: e.target.value })}
                style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  type="text"
                  placeholder="Dates (e.g. 14–16 Nov 2025)"
                  value={draftConf.dates}
                  onChange={(e) => setDraftConf({ ...draftConf, dates: e.target.value })}
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
                <input
                  type="text"
                  placeholder="Location (e.g. IIT Madras)"
                  value={draftConf.location}
                  onChange={(e) => setDraftConf({ ...draftConf, location: e.target.value })}
                  style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <select
                  aria-label="Your role"
                  value={draftConf.role}
                  onChange={(e) => setDraftConf({ ...draftConf, role: e.target.value as AttendedConference['role'] })}
                  style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                >
                  <option value="Presenter">Presenter</option>
                  <option value="Delegate">Delegate</option>
                  <option value="Workshop Lead">Workshop Lead</option>
                </select>
                <select
                  aria-label="Presentation type"
                  value={draftConf.presentationType}
                  onChange={(e) =>
                    setDraftConf({
                      ...draftConf,
                      presentationType: e.target.value as NonNullable<AttendedConference['presentationType']>,
                    })
                  }
                  style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                >
                  <option value="Poster">Poster</option>
                  <option value="Oral Paper">Oral Paper</option>
                  <option value="Workshop">Workshop</option>
                  <option value="Delegate">Delegate only</option>
                </select>
              </div>
              <input
                type="text"
                placeholder="Presented paper / poster title"
                value={draftConf.paperTitle}
                onChange={(e) => setDraftConf({ ...draftConf, paperTitle: e.target.value })}
                style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
              />
              <textarea
                rows={3}
                placeholder="Abstract (optional)..."
                value={draftConf.abstractText}
                onChange={(e) => setDraftConf({ ...draftConf, abstractText: e.target.value })}
                style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, fontFamily: 'inherit' }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)', border: '1px dashed var(--border-strong)', borderRadius: 10, padding: '8px 10px', cursor: 'pointer' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Certificate (PDF/Img)</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {draftConf.certificateFileName || 'Choose file...'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setDraftConf((prev) => ({ ...prev, certificateFileName: f.name }));
                    }}
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--text-secondary)', border: '1px dashed var(--border-strong)', borderRadius: 10, padding: '8px 10px', cursor: 'pointer' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>Poster / Paper (PDF/Img)</span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {draftConf.posterFileName || 'Choose file...'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setDraftConf((prev) => ({ ...prev, posterFileName: f.name }));
                    }}
                  />
                </label>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="tactile-btn btn-outline" style={{ flex: 1 }} onClick={() => setConfModalTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="tactile-btn btn-primary" style={{ flex: 1 }}>
                  Save to Wallet
                </button>
              </div>
            </form>
          </div>
        )}

        {uploadSchedOpen && (
          <div
            className="modal-backdrop"
            onClick={() => setUploadSchedOpen(false)}
            onDragOver={(e) => {
              e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (file) void processPersonalScheduleFile(file);
            }}
          >
            <div className="modal-panel" style={{ maxHeight: '88vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
              <div className="ds-sheet-grabber" />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>
                  {personalScheduleVersion === 0
                    ? 'Upload Conference Schedule PDF'
                    : `Upload Updated Schedule (v${personalScheduleVersion + 1})`}
                </h3>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 34, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                  onClick={() => setUploadSchedOpen(false)}
                >
                  Close
                </button>
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                For events not using this app: upload your schedule PDF/CSV. Uploading a newer version auto-updates your timetable and highlights changes. Transport &amp; Nearby stay hidden.
              </div>
              <input
                type="text"
                placeholder="Conference / Event name"
                value={uploadSchedName}
                onChange={(e) => setUploadSchedName(e.target.value)}
                style={{ minHeight: 44, padding: '0 12px', borderRadius: 12, border: '1px solid var(--color-border-default)', background: 'var(--color-bg-surface)', fontSize: 13 }}
              />
              <FileDropZone
                accept=".pdf,.csv,.txt"
                label="Drag & drop PDF, CSV, or TXT"
                hint="or click to browse (max 15 MB)"
                onFile={(file) => void processPersonalScheduleFile(file)}
              />
              {!cleanMode && (
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 36, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                  onClick={() => {
                    setUploadSchedName(DEMO_SCHEDULE_NAME);
                    setUploadSchedText(DEMO_SCHEDULE_TEXT);
                  }}
                >
                  Sample (3-day, 49 sessions)
                </button>
                <a
                  href={`${import.meta.env.BASE_URL}demo-schedule.pdf`}
                  download="demo-schedule.pdf"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 36, padding: '0 10px', fontSize: 12, borderRadius: 999, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
                >
                  Download Demo PDF
                </a>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 36, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                  onClick={() =>
                    setUploadSchedText(
                      'Day 1 · 10 Dec 2026\n09:00-10:00 | Opening Keynote: Silicon Photonics | Auditorium 1 | Prof. Rao | Moderator: Dr. Iyer\n11:00-12:00 | Ultrafast Fiber Lasers | Main Auditorium B | Dr. Mehta | Introduced by Dr. Nair\n14:00-15:30 | Poster & Networking Session | Poster Hall\nP-01 | Speckle Reduction in OCT — Asha Raman (IIT Madras)\nP-02 | Tunable Fiber Bragg Gratings — Rohan Das (IISc)\nDay 2 · 11 Dec 2026\n16:00-17:00 | Quantum Photonics Panel | Seminar Hall 1 | Dr. Sen | Convener: Prof. Verma'
                    )
                  }
                >
                  Sample v2 (with changes)
                </button>
              </div>
              )}
              <textarea
                rows={6}
                value={uploadSchedText}
                onChange={(e) => setUploadSchedText(e.target.value)}
                placeholder="Day 1 · 10 Dec 2026&#10;HH:MM-HH:MM | Session Title | Venue | Speaker | Chair: Name&#10;P-01 | Poster Title — Presenter (College)"
                style={{
                  flexShrink: 0,
                  minHeight: 140,
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid var(--color-border-default)',
                  background: 'var(--color-bg-surface)',
                  color: 'var(--color-text-primary)',
                  fontSize: 12.5,
                  lineHeight: 1.5,
                  fontFamily: 'monospace',
                  resize: 'vertical',
                }}
              />
              {uploadPreview && uploadPreview.stats.sessionCount > 0 && (
                <div style={{ background: 'var(--color-bg-page)', border: '1px solid var(--color-border-default)', borderRadius: 12, padding: 10, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                  <div style={{ fontWeight: 700, color: 'var(--color-text-primary)' }}>
                    Auto-detected summary
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', color: 'var(--color-text-secondary)' }}>
                    <span><strong>{uploadPreview.stats.sessionCount}</strong> sessions</span>
                    <span>· <strong>{uploadPreview.stats.dayCount}</strong> day(s)</span>
                    <span>· <strong>{uploadPreview.stats.speakersDetected}</strong> speaker(s)</span>
                    <span>· <strong>{uploadPreview.stats.chairsDetected}</strong> chair/moderator(s)</span>
                    <span>· <strong>{uploadPreview.stats.posterCount}</strong> poster(s)</span>
                  </div>
                  {uploadPreview.venues.length > 0 && (
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontWeight: 600, color: 'var(--color-text-secondary)' }}>Venues ({uploadPreview.venues.length}):</span>
                      {uploadPreview.venues.map((v) => (
                        <span key={v} style={{ padding: '2px 8px', borderRadius: 999, background: 'var(--color-bg-surface)', border: '1px solid var(--color-border-default)', fontSize: 11 }}>
                          {v}
                        </span>
                      ))}
                    </div>
                  )}
                  {uploadPreview.posters.length > 0 && (
                    <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>
                      Posters will be organized separately under the poster session details view.
                    </div>
                  )}
                </div>
              )}
              <button
                type="button"
                className="tactile-btn btn-primary"
                style={{ width: '100%', minHeight: 46, borderRadius: 999 }}
                onClick={() => parseAndApplyPersonalSchedule(uploadSchedText, uploadSchedName)}
              >
                Apply Schedule {personalScheduleVersion > 0 ? `(v${personalScheduleVersion + 1})` : '(v1)'}
              </button>
            </div>
          </div>
        )}

        {presenterPickerOpen && (
          <div className="modal-backdrop" onClick={() => setPresenterPickerOpen(false)}>
            <div className="modal-panel" style={{ maxHeight: '84vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
              <div className="ds-sheet-grabber" />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>
                  My Talk, Poster &amp; Chair Duties
                </h3>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ minHeight: 32, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                  onClick={() => setPresenterPickerOpen(false)}
                >
                  Done
                </button>
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                Select which session(s) are yours so they stay highlighted and pinned at the top of your schedule with a reminder.
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(inActiveConference ? sessions : personalSessions)
                  .filter((s) => getAllowedRolesForSession(s).length > 0)
                  .map((s) => {
                    const allowedRoles = getAllowedRolesForSession(s);
                    const activeRole = getEffectiveSessionRole(s, mySessionRoles);
                    const activeMeta = activeRole ? SESSION_ROLE_META[activeRole] : null;
                    return (
                      <div
                        key={`pick-${s.id}`}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 14,
                          border: `1px solid ${activeMeta ? `color-mix(in srgb, ${activeMeta.color} 55%, var(--color-border-default))` : 'var(--color-border-default)'}`,
                          background: activeMeta
                            ? `color-mix(in srgb, ${activeMeta.color} 9%, var(--color-bg-surface))`
                            : 'var(--color-bg-page)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--color-text-primary)' }}>{s.title}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--color-text-secondary)' }}>
                            {s.start}–{s.end} · {s.venue} · {isPosterSession(s) ? 'Poster session' : 'Talk session'}
                          </div>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${allowedRoles.length}, 1fr)`, gap: 6 }}>
                          {allowedRoles.map((role) => {
                            const meta = SESSION_ROLE_META[role];
                            const isSelected = activeRole === role;
                            return (
                              <button
                                key={role}
                                type="button"
                                onClick={() => toggleMySessionRole(s, role)}
                                style={{
                                  minHeight: 34,
                                  borderRadius: 10,
                                  fontSize: 12,
                                  fontWeight: 700,
                                  border: `1px solid ${isSelected ? meta.color : 'var(--color-border-default)'}`,
                                  background: isSelected ? meta.color : 'var(--color-bg-surface)',
                                  color: isSelected ? '#ffffff' : 'var(--color-text-primary)',
                                }}
                              >
                                {role === 'presenter' ? 'Talk (Presenter)' : role === 'poster' ? 'My Poster' : 'Chair'}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {selectedExploreConf && (
          <div className="modal-backdrop" onClick={() => setSelectedExploreConf(null)}>
            <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
              <div className="ds-sheet-grabber" />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {selectedExploreConf.category && (
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-action-primary)' }}>
                    {selectedExploreConf.category}
                  </div>
                )}
                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 20 }}>
                  {selectedExploreConf.name}
                </h3>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  {selectedExploreConf.dates} · {selectedExploreConf.host}
                  {selectedExploreConf.format ? ` · ${selectedExploreConf.format}` : ''}
                </div>
                {selectedExploreConf.convener && (
                  <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)' }}>
                    Convener: <strong>{selectedExploreConf.convener}</strong>
                  </div>
                )}
                <div style={{ marginTop: 4 }}>
                  <StatusPill tone={selectedExploreConf.status === 'Ongoing' || selectedExploreConf.status.startsWith('Verified') ? 'green' : selectedExploreConf.status === 'Needs review' ? 'amber' : 'blue'}>
                    {selectedExploreConf.status}
                  </StatusPill>
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: 'var(--color-text-secondary)', lineHeight: 1.5, background: 'var(--color-bg-page)', padding: '10px 12px', borderRadius: 12, border: '1px solid var(--color-border-default)' }}>
                {selectedExploreConf.isSubmitted
                  ? 'This conference registration is awaiting admin verification. Once verified, the organiser unlocks Organiser Studio and attendees can join with QR check-in.'
                  : 'To unlock live schedule, Transport, and Nearby details for this conference, ask the organiser to scan your QR code or share their invite link.'}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ flex: 1, minHeight: 44, borderRadius: 999 }}
                  onClick={() => setSelectedExploreConf(null)}
                >
                  Close
                </button>
                {!selectedExploreConf.isSubmitted && (
                  <button
                    type="button"
                    className="tactile-btn btn-primary"
                    style={{ flex: 1, minHeight: 44, borderRadius: 999 }}
                    onClick={() => {
                      setSelectedExploreConf(null);
                      switchTab('qr-scan');
                    }}
                  >
                    <QrCode size={15} /> Join via QR
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {qrScannerOpen && (
          <QrScanner
            title="Scan QR Code"
            hint="Point your camera at an attendee's Connect QR or conference pass."
            manualPlaceholder="Type a name or e-mail"
            onClose={() => setQrScannerOpen(false)}
            onResult={(raw) => {
              setQrScannerOpen(false);
              const email = raw.match(/[^\s:]+@[^\s]+/)?.[0] ?? '';
              setNewContact((prev) => ({
                ...prev,
                name: email ? email.split('@')[0] : raw.slice(0, 40),
                email: email || prev.email,
                notes: `Scanned QR: ${raw}`,
              }));
              setAddContactOpen(true);
              triggerHaptic();
              showToast('QR code scanned');
            }}
            footer={
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={() => {
                    setQrScannerOpen(false);
                    setAddContactOpen(true);
                  }}
                >
                  Enter Manually
                </button>
                <button
                  type="button"
                  className="tactile-btn btn-tonal"
                  style={{ flex: 1, minHeight: 44 }}
                  onClick={() => {
                    setQrScannerOpen(false);
                    simulateQrScan();
                    setAddContactOpen(true);
                  }}
                >
                  <QrCode size={15} /> Demo Scan
                </button>
              </div>
            }
          />
        )}

        {checkInScanOpen && (
          <QrScanner
            title="Scan attendee pass"
            hint="Scan the QR on the attendee's pass to check them in and issue their ID card."
            onClose={() => setCheckInScanOpen(false)}
            onResult={(raw) => {
              const hit = matchAttendee(raw, attendees);
              setCheckInScanOpen(false);
              if (!hit) {
                showToast(`No attendee found for "${raw.slice(0, 28)}"`);
                return;
              }
              setAttendees((prev) => prev.map((a) => (a.id === hit.id ? { ...a, checkedIn: true, idCardIssued: true } : a)));
              triggerHaptic();
              showToast(`${hit.name} · Checked in & ID issued`);
            }}
          />
        )}

        {addContactOpen && (
          <div className="modal-backdrop" onClick={() => setAddContactOpen(false)}>
            <form className="modal-panel" style={{ maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()} onSubmit={handleSaveContact}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>Save connection QR</h3>
                <button type="button" className="tactile-btn btn-outline" onClick={simulateQrScan}>
                  <QrCode size={14} /> Simulate QR scan
                </button>
              </div>
              <input type="text" required placeholder="Full name *" value={newContact.name} onChange={(e) => setNewContact({ ...newContact, name: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input type="tel" required placeholder="Phone number *" value={newContact.phone} onChange={(e) => setNewContact({ ...newContact, phone: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
                <input type="email" placeholder="Gmail / Email" value={newContact.email} onChange={(e) => setNewContact({ ...newContact, email: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input type="text" placeholder="College / Institution" value={newContact.college} onChange={(e) => setNewContact({ ...newContact, college: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
                <input type="text" placeholder="City / Location" value={newContact.location} onChange={(e) => setNewContact({ ...newContact, location: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
              </div>
              <input type="text" placeholder="LinkedIn URL (optional)" value={newContact.linkedin} onChange={(e) => setNewContact({ ...newContact, linkedin: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input type="text" placeholder="ORCID ID (optional)" value={newContact.orcid} onChange={(e) => setNewContact({ ...newContact, orcid: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
                <input type="text" placeholder="Google Scholar (optional)" value={newContact.scholar} onChange={(e) => setNewContact({ ...newContact, scholar: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }} />
              </div>
              <textarea rows={2} placeholder="Important details & research notes..." value={newContact.notes} onChange={(e) => setNewContact({ ...newContact, notes: e.target.value })} style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, fontFamily: 'inherit' }} />
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="tactile-btn btn-outline" style={{ flex: 1 }} onClick={() => setAddContactOpen(false)}>Cancel</button>
                <button type="submit" className="tactile-btn btn-primary" style={{ flex: 1 }}>Save contact</button>
              </div>
            </form>
          </div>
        )}

        {exitConfirmOpen && (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Exit app confirmation"
            onClick={() => {
              setExitConfirmOpen(false);
              try { window.history.pushState({ astroTab: homeTab }, '', window.location.href); } catch { /* ignore */ }
            }}
          >
            <div className="modal-panel" style={{ maxWidth: 320, textAlign: 'center', gap: 12 }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>Exit app?</h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                Are you sure you want to leave ASTROPHYSICS 2026?
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setExitConfirmOpen(false);
                    try { window.history.pushState({ astroTab: homeTab }, '', window.location.href); } catch { /* ignore */ }
                  }}
                >
                  Stay
                </button>
                <button
                  type="button"
                  className="tactile-btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    setExitConfirmOpen(false);
                    window.history.back();
                  }}
                >
                  Exit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
