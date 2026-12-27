import React, { useEffect, useState } from 'react';
import { FileDropZone } from './FileDropZone';
import {
  BedDouble,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  Mail,
  MapPin,
  Menu,
  Monitor,
  Plus,
  Send,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
  Camera,
  Bus,
} from 'lucide-react';
import {
  AttendeeRecord,
  CAMPUS_VENUES,
  CampusVenue,
  ConferenceSession,
  DiscordMessage,
  NearbySpot,
  PlatformConference,
  PosterItem,
  RoleInvite,
  type IdCardAccess,
  volunteerAccess,
  type VolunteerPermissions,
  stayPhase,
  StayAssignment,
  TransportRoute,
  VolunteerCheckIn,
  VolunteerShift,
} from '../data/conferenceData';
import { Avatar, StatusPill } from './Primitives';
import { matchAttendee } from '../utils/matchAttendee';
import { csvCell } from '../utils/safe';
import { ExhibitionManager } from './ExhibitionManager';
import { TransportEditor } from './TransportEditor';
import { NearbyEditor } from './NearbyEditor';
import { mergeStays, rowsToStays } from '../utils/stayImport';
import { readTableFile } from '../utils/exhibitorImport';
import { QrScanner } from './LazyQrScanner';

export type PortalKind = 'organiser' | 'admin';

import {
  CALENDAR_HOURS as HOURS,
  CALENDAR_HOUR_HEIGHT as HOUR_HEIGHT,
  addMinutes,
  layoutDayTimeline,
} from '../utils/calendarLayout';

export interface DesktopPortalsProps {
  portal: PortalKind;
  initialViewMode?: 'desktop' | 'app';
  attendees: AttendeeRecord[];
  setAttendees: React.Dispatch<React.SetStateAction<AttendeeRecord[]>>;
  sessions: ConferenceSession[];
  setSessions: React.Dispatch<React.SetStateAction<ConferenceSession[]>>;
  posters: PosterItem[];
  setPosters: React.Dispatch<React.SetStateAction<PosterItem[]>>;
  transportRoutes: TransportRoute[];
  setTransportRoutes: React.Dispatch<React.SetStateAction<TransportRoute[]>>;
  nearbySpots: NearbySpot[];
  setNearbySpots: React.Dispatch<React.SetStateAction<NearbySpot[]>>;
  venues?: CampusVenue[];
  setVenues?: React.Dispatch<React.SetStateAction<CampusVenue[]>>;
  volunteerShifts: VolunteerShift[];
  setVolunteerShifts: React.Dispatch<React.SetStateAction<VolunteerShift[]>>;
  volunteerCheckIns: VolunteerCheckIn[];
  roleInvites: RoleInvite[];
  setRoleInvites: React.Dispatch<React.SetStateAction<RoleInvite[]>>;
  idCardAccess: IdCardAccess;
  setIdCardAccess: (v: IdCardAccess) => void;
  exhibitionMap: string | null;
  setExhibitionMap: (v: string | null) => void;
  onPreviewInvite?: (invite: RoleInvite) => void;
  stays: StayAssignment[];
  setStays: React.Dispatch<React.SetStateAction<StayAssignment[]>>;
  discordMessages: DiscordMessage[];
  setDiscordMessages: React.Dispatch<React.SetStateAction<DiscordMessage[]>>;
  platformConferences: PlatformConference[];
  setPlatformConferences: React.Dispatch<React.SetStateAction<PlatformConference[]>>;
}

type OrgTabId = 'programme' | 'posters' | 'idcards' | 'invites' | 'exhibition' | 'stays' | 'catalogue';
const ORG_TAB_IDS: OrgTabId[] = ['programme', 'posters', 'idcards', 'invites', 'exhibition', 'stays', 'catalogue'];

export const DesktopPortals: React.FC<DesktopPortalsProps> = ({
  portal,
  initialViewMode = 'desktop',
  attendees,
  setAttendees,
  sessions,
  setSessions,
  posters,
  setPosters,
  transportRoutes,
  setTransportRoutes,
  nearbySpots,
  setNearbySpots,
  venues = CAMPUS_VENUES,
  setVenues,
  volunteerShifts,
  setVolunteerShifts,
  volunteerCheckIns,
  roleInvites,
  setRoleInvites,
  idCardAccess,
  setIdCardAccess,
  exhibitionMap,
  setExhibitionMap,
  onPreviewInvite,
  stays,
  setStays,
  discordMessages,
  setDiscordMessages,
  platformConferences,
  setPlatformConferences,
}) => {
  const [orgTab, setOrgTab] = useState<OrgTabId>(() => {
    try {
      const saved = sessionStorage.getItem('ph26_orgtab') as OrgTabId | null;
      return saved && ORG_TAB_IDS.includes(saved) ? saved : 'programme';
    } catch {
      return 'programme';
    }
  });
  useEffect(() => {
    try {
      sessionStorage.setItem('ph26_orgtab', orgTab);
    } catch {
      // storage unavailable: the tab just won't be remembered
    }
  }, [orgTab]);
  const [orgViewMode, setOrgViewMode] = useState<'desktop' | 'app'>(initialViewMode);
  const [orgMenuOpen, setOrgMenuOpen] = useState(false);
  const [stayFilter, setStayFilter] = useState<'All' | 'Not arrived' | 'Checked in' | 'Checked out'>('All');
  const [stayMsg, setStayMsg] = useState<string | null>(null);
  const [idCardFilter, setIdCardFilter] = useState<'All' | 'Collected' | 'Pending'>('All');
  const [orgView, setOrgView] = useState<'Calendar' | 'List' | 'Venues'>('Calendar');
  const [draftVenue, setDraftVenue] = useState({ name: '', building: '', mapsUrl: '' });
  const [orgCalDay, setOrgCalDay] = useState<0 | 1 | 2 | 3 | 4>(1);
  const [draggedSessionId, setDraggedSessionId] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [createSessionOpen, setCreateSessionOpen] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [draftSession, setDraftSession] = useState({
    title: '',
    day: 1 as 0 | 1 | 2 | 3 | 4,
    start: '10:00',
    end: '10:45',
    venue: 'Auditorium 1 (Main)',
    speaker: '',
    speakerEmail: '',
    chair: '',
    chairEmail: '',
    track: 'Track R1',
    summary: '',
  });

  // Smart Poster Import state
  const [posterSearch, setPosterSearch] = useState('');
  const [posterTrackFilter, setPosterTrackFilter] = useState<string>('All');
  const [posterVisibleCount, setPosterVisibleCount] = useState(25);
  const [smartText, setSmartText] = useState(
    'Board 31 | 11:30–12:15 | Plasmonic Biosensors for Point-of-Care | Priya Nair | priya.nair@gmail.com | +91 98412 33401 | NIT Calicut\nBoard 32 | 11:30–12:15 | Adaptive Optics in Retinal Imaging | Rahul Menon | rahul.menon@iitm.ac.in | +91 97890 11234 | IIT Madras'
  );
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [idScanOpen, setIdScanOpen] = useState(false);
  const [idScanMsg, setIdScanMsg] = useState<string | null>(null);

  // Invite & Shift state
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [draftShift, setDraftShift] = useState({ volunteer: '', time: '15:00–16:30', role: '', location: 'Convention Center Foyer' });
  const [showAssignedTeam, setShowAssignedTeam] = useState(false);
  const [groupChannel, setGroupChannel] = useState<DiscordMessage['channel']>('general-ops');
  const [groupBroadcast, setGroupBroadcast] = useState('');

  // Stay assignment state
  const [draftStay, setDraftStay] = useState({
    attendeeName: '',
    attendeeEmail: '',
    venue: 'IITH Guest House',
    room: '',
    checkIn: '09 Dec 2026',
    checkOut: '13 Dec 2026',
    nights: 4,
    contactPhone: '+91 40 2301 6000',
  });

  // Nearby & Map Pin Drop state

  // Admin state
  const [admTab, setAdmTab] = useState<'overview' | 'conferences'>('overview');
  const [mailTarget, setMailTarget] = useState<PlatformConference | null>(null);
  const [mailMessage, setMailMessage] = useState('Please update your conference venue and schedule details before publication.');

  const moveSessionToSlot = (sessionId: string, targetDay: 0 | 1 | 2 | 3 | 4, targetHour: string) => {
    setSessions((prev) =>
      prev.map((s) => {
        if (s.id !== sessionId) return s;
        const [sh, sm] = s.start.split(':').map(Number);
        const [eh, em] = s.end.split(':').map(Number);
        const dur = !Number.isNaN(sh) && !Number.isNaN(eh) ? Math.max(15, eh * 60 + em - (sh * 60 + sm)) : 45;
        return {
          ...s,
          day: targetDay,
          start: targetHour,
          end: addMinutes(targetHour, dur),
        };
      })
    );
  };

  const openQuickAddAt = (day: 0 | 1 | 2 | 3 | 4, hour: string) => {
    setEditingSessionId(null);
    setDraftSession({
      title: '',
      day,
      start: hour,
      end: addMinutes(hour, 45),
      venue: venues[0]?.name ?? 'Auditorium 1 (Main)',
      speaker: '',
      speakerEmail: '',
      chair: '',
      chairEmail: '',
      track: 'Track A · Talk',
      summary: '',
    });
    setCreateSessionOpen(true);
  };

  const openEditSession = (s: ConferenceSession, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingSessionId(s.id);
    setDraftSession({
      title: s.title,
      day: s.day,
      start: s.start,
      end: s.end,
      venue: s.venue,
      speaker: s.speaker ?? '',
      speakerEmail: s.speakerEmail ?? '',
      chair: s.chair ?? '',
      chairEmail: s.chairEmail ?? '',
      track: s.track ?? 'Track R1',
      summary: s.summary ?? '',
    });
    setCreateSessionOpen(true);
  };

  const handleAddSession = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftSession.title.trim()) return;
    if (editingSessionId) {
      setSessions((prev) =>
        prev
          .map((s) =>
            s.id === editingSessionId
              ? {
                  ...s,
                  day: draftSession.day,
                  start: draftSession.start,
                  end: draftSession.end,
                  title: draftSession.title.trim(),
                  venue: draftSession.venue.trim() || venues[0]?.name || 'Auditorium 1 (Main)',
                  speaker: draftSession.speaker.trim() || undefined,
                  speakerEmail: draftSession.speakerEmail.trim() || undefined,
                  chair: draftSession.chair.trim() || undefined,
                  chairEmail: draftSession.chairEmail.trim() || undefined,
                  track: draftSession.track.trim() || s.track,
                  summary: draftSession.summary.trim() || s.summary,
                }
              : s
          )
          .sort((a, b) => a.start.localeCompare(b.start))
      );
      setEditingSessionId(null);
      setCreateSessionOpen(false);
      return;
    }
    const item: ConferenceSession = {
      id: `sess-${Date.now()}`,
      indexLabel: `${String(sessions.length + 1).padStart(2, '0')} / ${sessions.length + 1}`,
      day: draftSession.day,
      start: draftSession.start,
      end: draftSession.end,
      title: draftSession.title.trim(),
      venue: draftSession.venue.trim() || venues[0]?.name || 'Auditorium 1 (Main)',
      speaker: draftSession.speaker.trim() || 'TBA',
      speakerEmail: draftSession.speakerEmail.trim() || 'presenter@gmail.com',
      chair: draftSession.chair.trim() || undefined,
      chairEmail: draftSession.chairEmail.trim() || undefined,
      track: draftSession.track.trim() || 'Programme',
      category: 'talk',
      accentColor: '#1a73e8',
      summary: draftSession.summary.trim() || `Scheduled via Organiser Calendar (${draftSession.speaker || 'Organiser'}).`,
    };
    setSessions((prev) => [...prev, item].sort((a, b) => a.start.localeCompare(b.start)));
    setCreateSessionOpen(false);
  };

  const parseCsvLine = (line: string, delimiter: string): string[] => {
    if (delimiter !== ',') return line.split(delimiter).map((p) => p.trim());
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const parseAndImportPosters = (raw: string, replaceExisting = false) => {
    const rawLines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    const delimiter = rawLines.some((l) => l.includes('\t'))
      ? '\t'
      : rawLines.some((l) => l.includes('|'))
        ? '|'
        : ',';
    const dataLines = rawLines.filter((l, idx) => {
      if (idx === 0 && /^(board|id|poster)\b/i.test(l) && /title|presenter/i.test(l)) return false;
      return l.includes(delimiter);
    });
    if (dataLines.length === 0) {
      setImportMsg('No structured rows found. Use CSV, Tab-separated Excel paste, or Pipe (|) format: Board, Time, Title, Presenter, Email, Phone, College, Track');
      return;
    }
    const parsed: PosterItem[] = dataLines.map((line, i) => {
      const parts = parseCsvLine(line, delimiter);
      return {
        id: `p-imp-${Date.now()}-${i}`,
        board: parts[0] || `P-${(replaceExisting ? 0 : posters.length) + i + 1}`,
        time: parts[1] || '11:30–12:15',
        title: parts[2] || 'Untitled Poster',
        presenter: parts[3] || 'TBA',
        email: parts[4] || '',
        phone: parts[5] || '',
        college: parts[6] || 'Academic Delegate',
        track: parts[7] || 'Astrophysics',
      };
    });
    setPosters((prev) => (replaceExisting ? parsed : [...prev, ...parsed]));
    setImportMsg(`Imported ${parsed.length} poster(s) from ${delimiter === '\t' ? 'Excel/TSV' : delimiter === ',' ? 'CSV' : 'text'}.`);
  };

  const handleCsvExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    parseAndImportPosters(text, false);
    e.target.value = '';
  };

  const downloadPosterTemplate = () => {
    const csv = [
      'Board,Time,Title,Presenter,Email,Phone,College,Track',
      'Board 25,11:30-12:15,"Integrated Silicon Nitride Frequency Combs",Dr. Priya Nair,priya@iitm.ac.in,+91 98400 11223,IIT Madras,Quantum Optics',
      'Board 26,11:30-12:15,"Adaptive Optics Wavefront Control for Exoplanets",Arjun Rao,arjun@iisc.ac.in,+91 99001 44556,IISc Bengaluru,Adaptive Optics',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'posters_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const processPosterPdfFile = async (file: File) => {
    try {
      const { extractTextFromFile, normalizeScheduleLines } = await import('../utils/pdfScheduleParser');
      const rawText = await extractTextFromFile(file);
      const extracted = normalizeScheduleLines(rawText);
      if (extracted.trim()) {
        setSmartText(extracted);
        setImportMsg(`Loaded text from ${file.name}. Review below and click Smart Import.`);
      } else {
        setImportMsg(`Selected ${file.name}. Paste or verify pipe-separated rows below to import.`);
      }
    } catch {
      setImportMsg(`Could not parse ${file.name}. Paste CSV or pipe-separated rows below.`);
    }
  };

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const email = inviteEmail.trim().toLowerCase();
    if (!email) return;
    if (roleInvites.some((i) => i.email.toLowerCase() === email && i.role === 'volunteer')) {
      setInviteEmail('');
      return;
    }
    setRoleInvites((prev) => [
      {
        id: `inv-${Date.now()}`,
        name: inviteName.trim() || undefined,
        email,
        role: 'volunteer',
        boothOrChannel: 'Volunteer',
        status: 'Invited',
        inviteLink: `?invite=volunteer&email=${encodeURIComponent(email)}`,
        permissions: { programme: false, idCards: false, stays: false },
      },
      ...prev,
    ]);
    setInviteName('');
    setInviteEmail('');
  };

  /** Hotels and guest houses ask for a rooming list: who, which room, which nights, payment. */
  const exportRoomingList = () => {
    const esc = csvCell;
    const header = ['Guest', 'Email', 'Phone', 'Venue', 'Room', 'Check-in', 'Check-out', 'Nights', 'Status', 'Extension'];
    const rows = stays.map((st) => [
      st.attendeeName, st.attendeeEmail, st.contactPhone, st.venue, st.room, st.checkIn, st.checkOut, st.nights, st.status,
      st.extensionRequested ? `+${st.extensionRequested.extraNights} night (${st.extensionRequested.status})` : '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(esc).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rooming-list.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddStay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftStay.attendeeName.trim() || !draftStay.attendeeEmail.trim()) return;
    setStays((prev) => [
      {
        id: `st-${Date.now()}`,
        attendeeName: draftStay.attendeeName.trim(),
        attendeeEmail: draftStay.attendeeEmail.trim().toLowerCase(),
        venue: draftStay.venue,
        room: draftStay.room.trim() || 'Room 105',
        checkIn: draftStay.checkIn,
        checkOut: draftStay.checkOut,
        nights: Number(draftStay.nights) || 2,
        status: draftStay.room.trim() ? 'Assigned' : 'Unmapped',
        contactPhone: draftStay.contactPhone.trim() || undefined,
      },
      ...prev,
    ]);
    setDraftStay({ ...draftStay, attendeeName: '', attendeeEmail: '', room: '' });
  };

  const handleExportExcel = () => {
    const rows = [
      ['Type', 'ID / Board', 'Name / Title', 'Presenter / Email', 'Phone / College', 'Track / Tier', 'Status'],
      ...posters.map((p) => ['Poster', p.board, p.title, `${p.presenter} (${p.email})`, `${p.phone} · ${p.college}`, `${p.track} · ${p.time}`, 'Scheduled']),
      ...attendees.map((a) => ['Attendee', a.passId, a.name, a.email, a.college, a.tier, `${a.checkedIn ? 'Present' : 'Not checked in'} / ${a.idCardIssued ? 'ID Issued' : 'ID Pending'}`]),
    ];
    const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ASTROPHYSICS2026_Posters_Registrations.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePostGroupBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupBroadcast.trim()) return;
    setDiscordMessages((prev) => [
      ...prev,
      {
        id: `dm-${Date.now()}`,
        channel: groupChannel,
        author: 'Organiser Desk',
        role: 'Organiser',
        text: groupBroadcast.trim(),
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setGroupBroadcast('');
  };

  const handleAddShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftShift.volunteer.trim() || !draftShift.role.trim()) return;
    setVolunteerShifts((prev) => [
      ...prev,
      {
        id: `vs-${Date.now()}`,
        volunteer: draftShift.volunteer.trim(),
        time: draftShift.time,
        role: draftShift.role.trim(),
        location: draftShift.location.trim() || 'Main Auditorium',
        status: 'Upcoming',
      },
    ]);
    setDraftShift({ volunteer: '', time: '15:00–16:30', role: '', location: 'Main Auditorium' });
  };

  if (portal === 'organiser') {
    const orgTabs = [
      { id: 'programme', label: 'Calendar', icon: Calendar },
      { id: 'posters', label: 'Posters', icon: BookOpen },
      { id: 'idcards', label: 'ID Cards', icon: ShieldCheck },
      { id: 'invites', label: 'Team', icon: Users },
      { id: 'exhibition', label: 'Exhibition', icon: MapPin },
      { id: 'stays', label: 'Stays', icon: BedDouble },
      { id: 'catalogue', label: 'Travel', icon: Bus },
    ] as const;

    const orgBody = (
      <>
            {orgTab === 'programme' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Programme Calendar</h2>
                    <span className="tactile-btn btn-outline" style={{ padding: '6px 14px' }}>9–13 Dec 2026 · IIT Hyderabad</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <span className="tactile-btn btn-outline" style={{ width: 32, height: 32, padding: 0 }}><ChevronLeft size={15} /></span>
                      <span className="tactile-btn btn-outline" style={{ width: 32, height: 32, padding: 0 }}><ChevronRight size={15} /></span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ display: 'flex', background: 'var(--bg-surface)', border: '1px solid var(--border-default)', borderRadius: 999, padding: 3 }}>
                      {(['Calendar', 'List', 'Venues'] as const).map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setOrgView(v)}
                          style={{
                            padding: '5px 12px',
                            borderRadius: 999,
                            fontSize: 12,
                            fontWeight: orgView === v ? 600 : 500,
                            background: orgView === v ? 'var(--color-action-primary-tint)' : 'transparent',
                            color: orgView === v ? 'var(--color-action-primary)' : 'var(--text-secondary)',
                          }}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="tactile-btn btn-primary" onClick={() => openQuickAddAt(1, '10:00')}>
                      <Plus size={15} /> Create session
                    </button>
                  </div>
                </div>

                {orgView === 'Calendar' && orgViewMode === 'app' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {/* Mobile Prev / Next Day Header */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px' }}>
                      <button
                        type="button"
                        aria-label="Previous day"
                        disabled={orgCalDay === 0}
                        onClick={() => setOrgCalDay((d) => Math.max(0, d - 1) as 0 | 1 | 2 | 3 | 4)}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 999,
                          border: '1px solid var(--color-border-default)',
                          background: 'var(--color-bg-surface)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: orgCalDay === 0 ? 0.4 : 1,
                        }}
                      >
                        <ChevronLeft size={16} />
                      </button>
                      <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
                        {['Wed 9 Dec (Day 0)', 'Thu 10 Dec (Day 1)', 'Fri 11 Dec (Day 2)', 'Sat 12 Dec (Day 3)', 'Sun 13 Dec (Day 4)'][orgCalDay]}
                      </span>
                      <button
                        type="button"
                        aria-label="Next day"
                        disabled={orgCalDay === 4}
                        onClick={() => setOrgCalDay((d) => Math.min(4, d + 1) as 0 | 1 | 2 | 3 | 4)}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 999,
                          border: '1px solid var(--color-border-default)',
                          background: 'var(--color-bg-surface)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: orgCalDay === 4 ? 0.4 : 1,
                        }}
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>

                    {/* Mobile Hour-by-Hour Timeline (08:00-17:00, readable horizontal scroll for 3+ parallel tracks, no overlap) */}
                    {(() => {
                      const daySessions = sessions.filter((s) => s.day === orgCalDay);
                      const positioned = layoutDayTimeline(daySessions);
                      const totalHeight = HOURS.length * HOUR_HEIGHT;
                      const maxCols = Math.max(1, ...positioned.map((p) => p.totalCols));
                      const canvasMinWidth = maxCols >= 3 ? maxCols * 150 : undefined;
                      return (
                        <div className="surface-card" style={{ padding: 0, overflowX: 'auto', overflowY: 'hidden' }}>
                          <div style={{ display: 'grid', gridTemplateColumns: '54px 1fr', minWidth: canvasMinWidth ? canvasMinWidth + 54 : '100%' }}>
                            {/* Left Time Axis (click any hour to add event) */}
                            <div>
                              {HOURS.map((hr) => (
                                <button
                                  key={hr}
                                  type="button"
                                  onClick={() => openQuickAddAt(orgCalDay, hr)}
                                  title={`Add session at ${hr}`}
                                  style={{
                                    width: '100%',
                                    height: HOUR_HEIGHT,
                                    borderRight: '1px solid var(--color-border-default)',
                                    borderBottom: '1px solid var(--color-border-default)',
                                    padding: '8px 4px',
                                    fontSize: 12,
                                    fontWeight: 600,
                                    color: 'var(--color-action-primary)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'flex-start',
                                    gap: 2,
                                  }}
                                >
                                  <span>{hr}</span>
                                  <span style={{ fontSize: 12, opacity: 0.8 }}>+</span>
                                </button>
                              ))}
                            </div>

                            {/* Right Proportional Event Canvas */}
                            <div style={{ position: 'relative', height: totalHeight, minWidth: 0 }}>
                                {HOURS.map((hr, idx) => {
                                  const slotKey = `m-${orgCalDay}-${hr}`;
                                  const isOver = dragOverSlot === slotKey;
                                  return (
                                    <div
                                      key={hr}
                                      onClick={() => openQuickAddAt(orgCalDay, hr)}
                                      onDragOver={(e) => {
                                        e.preventDefault();
                                        setDragOverSlot(slotKey);
                                      }}
                                      onDragLeave={() => setDragOverSlot(null)}
                                      onDrop={(e) => {
                                        e.preventDefault();
                                        if (draggedSessionId) moveSessionToSlot(draggedSessionId, orgCalDay, hr);
                                        setDraggedSessionId(null);
                                        setDragOverSlot(null);
                                      }}
                                      style={{
                                        position: 'absolute',
                                        top: idx * HOUR_HEIGHT,
                                        left: 0,
                                        right: 0,
                                        height: HOUR_HEIGHT,
                                        borderBottom: '1px solid var(--color-border-default)',
                                        background: isOver ? 'var(--color-action-primary-tint)' : 'transparent',
                                        cursor: 'pointer',
                                      }}
                                    />
                                  );
                                })}

                                {positioned.map(({ session: s, top, height, col, totalCols }) => {
                                  const widthPct = 100 / totalCols;
                                  const leftPct = col * widthPct;
                                  return (
                                    <div
                                      key={s.id}
                                      draggable
                                      onDragStart={() => setDraggedSessionId(s.id)}
                                      onDragEnd={() => {
                                        setDraggedSessionId(null);
                                        setDragOverSlot(null);
                                      }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openEditSession(s, e);
                                      }}
                                      style={{
                                        position: 'absolute',
                                        top,
                                        height,
                                        left: `calc(${leftPct}% + 4px)`,
                                        width: `calc(${widthPct}% - 8px)`,
                                        background: 'var(--color-bg-surface)',
                                        border: '1px solid var(--color-border-default)',
                                        borderLeft: `4px solid ${s.accentColor}`,
                                        borderRadius: 12,
                                        padding: height < 52 ? '4px 8px' : '8px 10px',
                                        boxShadow: '0 4px 12px rgba(15, 27, 38, 0.08), 0 1px 3px rgba(15, 27, 38, 0.05)',
                                        cursor: 'grab',
                                        overflow: 'hidden',
                                        zIndex: 2,
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: 2,
                                      }}
                                    >
                                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-action-primary)', lineHeight: 1.15 }}>
                                        {s.start}–{s.end}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 12,
                                          fontWeight: 700,
                                          color: 'var(--color-text-primary)',
                                          lineHeight: 1.25,
                                          display: '-webkit-box',
                                          WebkitLineClamp: height > 90 ? 3 : 1,
                                          WebkitBoxOrient: 'vertical',
                                          overflow: 'hidden',
                                        }}
                                      >
                                        {s.title}
                                      </div>
                                      {height >= 72 && (
                                        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                          {s.venue}{s.speaker ? ` · ${s.speaker}` : ''}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : orgView === 'Calendar' ? (
                  (() => {
                    const totalHeight = HOURS.length * HOUR_HEIGHT;
                    const day1Positioned = layoutDayTimeline(sessions.filter((s) => s.day === 1));
                    const day2Positioned = layoutDayTimeline(sessions.filter((s) => s.day === 2));
                    // Parallel sessions get a readable width each; the calendar scrolls sideways when there are many.
                    const laneW = 210;
                    const w1 = Math.max(320, Math.max(1, ...day1Positioned.map((p) => p.totalCols)) * laneW);
                    const w2 = Math.max(320, Math.max(1, ...day2Positioned.map((p) => p.totalCols)) * laneW);
                    const cols = `72px minmax(${w1}px, 1fr) minmax(${w2}px, 1fr)`;
                    return (
                      <div className="surface-card" style={{ padding: 0, overflow: 'hidden' }}>
                        <div className="cal-scroll" style={{ overflowX: 'auto' }}>
                        <div style={{ minWidth: 72 + w1 + w2 }}>
                        <div style={{ display: 'grid', gridTemplateColumns: cols, borderBottom: '1px solid var(--border-default)', padding: '12px 0', textAlign: 'center' }}>
                          <div style={{ fontSize: 11, lineHeight: 1.35, color: 'var(--text-secondary)', alignSelf: 'center', justifySelf: 'center', textAlign: 'center', position: 'sticky', left: 0, background: 'var(--color-bg-surface)', zIndex: 3, padding: '4px 0' }}>IST<br />Drag · +</div>
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-action-primary)' }}>DAY 1 · THU</div>
                            <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--color-action-primary)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600, marginTop: 4 }}>10</div>
                          </div>
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>DAY 2 · FRI</div>
                            <div style={{ fontSize: 16, fontWeight: 600, marginTop: 6 }}>11</div>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: cols }}>
                          {/* Left Hour Axis */}
                          <div style={{ position: 'sticky', left: 0, zIndex: 3, background: 'var(--color-bg-surface)' }}>
                            {HOURS.map((hr) => (
                              <button
                                key={hr}
                                type="button"
                                onClick={() => openQuickAddAt(1, hr)}
                                title={`Click to add session at ${hr}`}
                                style={{
                                  width: '100%',
                                  height: HOUR_HEIGHT,
                                  borderRight: '1px solid var(--color-border-default)',
                                  borderBottom: '1px solid var(--color-border-default)',
                                  padding: '8px 6px',
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: 'var(--color-action-primary)',
                                  textAlign: 'center',
                                  display: 'flex',
                                  alignItems: 'flex-start',
                                  justifyContent: 'center',
                                }}
                              >
                                {hr} +
                              </button>
                            ))}
                          </div>

                          {/* Day 1 & Day 2 Proportional Event Columns */}
                          {(
                            [
                              { day: 1 as const, positioned: day1Positioned },
                              { day: 2 as const, positioned: day2Positioned },
                            ] as const
                          ).map(({ day, positioned }) => (
                            <div
                              key={day}
                              style={{
                                position: 'relative',
                                height: totalHeight,
                                borderRight: day === 1 ? '1px solid var(--color-border-default)' : 'none',
                                minWidth: 0,
                              }}
                            >
                              {HOURS.map((hr, idx) => {
                                const slotKey = `d-${day}-${hr}`;
                                const isOver = dragOverSlot === slotKey;
                                return (
                                  <div
                                    key={hr}
                                    onClick={() => openQuickAddAt(day, hr)}
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      setDragOverSlot(slotKey);
                                    }}
                                    onDragLeave={() => setDragOverSlot(null)}
                                    onDrop={(e) => {
                                      e.preventDefault();
                                      if (draggedSessionId) moveSessionToSlot(draggedSessionId, day, hr);
                                      setDraggedSessionId(null);
                                      setDragOverSlot(null);
                                    }}
                                    style={{
                                      position: 'absolute',
                                      top: idx * HOUR_HEIGHT,
                                      left: 0,
                                      right: 0,
                                      height: HOUR_HEIGHT,
                                      borderBottom: '1px solid var(--color-border-default)',
                                      background: isOver ? 'var(--color-action-primary-tint)' : 'transparent',
                                      cursor: 'pointer',
                                    }}
                                    title={`Drag block here or click to add Day ${day} session at ${hr}`}
                                  />
                                );
                              })}

                              {positioned.map(({ session: s, top, height, col, totalCols }) => {
                                const widthPct = 100 / totalCols;
                                const leftPct = col * widthPct;
                                return (
                                  <div
                                    key={s.id}
                                    draggable
                                    onDragStart={() => setDraggedSessionId(s.id)}
                                    onDragEnd={() => {
                                      setDraggedSessionId(null);
                                      setDragOverSlot(null);
                                    }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditSession(s, e);
                                    }}
                                    style={{
                                      position: 'absolute',
                                      top,
                                      height,
                                      left: `calc(${leftPct}% + 4px)`,
                                      width: `calc(${widthPct}% - 8px)`,
                                      background: 'var(--color-bg-surface)',
                                      border: '1px solid var(--color-border-default)',
                                      borderLeft: `4px solid ${s.accentColor}`,
                                      borderRadius: 10,
                                      padding: height < 52 ? '4px 8px' : '8px 10px',
                                      boxShadow: '0 4px 12px rgba(15, 27, 38, 0.08), 0 1px 3px rgba(15, 27, 38, 0.05)',
                                      cursor: 'grab',
                                      overflow: 'hidden',
                                      zIndex: 2,
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: 2,
                                    }}
                                  >
                                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-action-primary)', lineHeight: 1.15 }}>
                                      {s.start}–{s.end}
                                    </div>
                                    <div
                                      style={{
                                        fontSize: 12,
                                        fontWeight: 700,
                                        color: 'var(--color-text-primary)',
                                        lineHeight: 1.25,
                                        display: '-webkit-box',
                                        WebkitLineClamp: height > 90 ? 3 : 2,
                                        WebkitBoxOrient: 'vertical',
                                        overflow: 'hidden',
                                      }}
                                    >
                                      {s.title}
                                    </div>
                                    {height >= 72 && (
                                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                        {s.venue}{s.speaker ? ` · ${s.speaker}` : ''}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                        </div>
                        </div>
                      </div>
                    );
                  })()
                ) : orgView === 'Venues' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>Conference venues</div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                        Add each venue and its Google Maps link once. Every session you tag with that venue automatically links to its pinned location.
                      </div>
                      {venues.map((v) => (
                        <div key={v.id} style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 0', borderBottom: '1px solid var(--color-border-default)' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ fontWeight: 600, fontSize: 14 }}>{v.name}</div>
                              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{v.building}</div>
                            </div>
                            {setVenues && (
                              <button
                                type="button"
                                className="tactile-btn btn-outline"
                                style={{ minHeight: 30, padding: '0 10px', fontSize: 12, color: 'var(--color-danger)' }}
                                onClick={() => setVenues((prev) => prev.filter((x) => x.id !== v.id))}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                          {setVenues && (
                            <input
                              type="url"
                              aria-label={`Google Maps link for ${v.name}`}
                              placeholder="https://maps.google.com/..."
                              value={v.mapsUrl}
                              onChange={(e) =>
                                setVenues((prev) =>
                                  prev.map((x) => (x.id === v.id ? { ...x, mapsUrl: e.target.value } : x))
                                )
                              }
                              style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 12, width: '100%' }}
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    {setVenues && (
                      <form
                        className="surface-card"
                        style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!draftVenue.name.trim()) return;
                          const name = draftVenue.name.trim();
                          const mapsUrl =
                            draftVenue.mapsUrl.trim() ||
                            `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name}, IIT Hyderabad Convention Center, Kandi, Telangana`)}`;
                          setVenues((prev) => [
                            ...prev,
                            {
                              id: `venue-${Date.now()}`,
                              name,
                              building: draftVenue.building.trim() || 'Convention Center',
                              status: 'Active',
                              tone: 'teal',
                              mapsUrl,
                            },
                          ]);
                          setDraftVenue({ name: '', building: '', mapsUrl: '' });
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 14 }}>Add venue</div>
                        <input
                          type="text"
                          required
                          placeholder="Venue name (e.g. Convention Hall Foyer) *"
                          aria-label="New venue name"
                          value={draftVenue.name}
                          onChange={(e) => setDraftVenue({ ...draftVenue, name: e.target.value })}
                          style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                        />
                        <input
                          type="text"
                          placeholder="Building / room note"
                          aria-label="New venue building or room note"
                          value={draftVenue.building}
                          onChange={(e) => setDraftVenue({ ...draftVenue, building: e.target.value })}
                          style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                        />
                        <input
                          type="url"
                          placeholder="Google Maps pin link"
                          aria-label="New venue Google Maps link"
                          value={draftVenue.mapsUrl}
                          onChange={(e) => setDraftVenue({ ...draftVenue, mapsUrl: e.target.value })}
                          style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                        />
                        <button type="submit" className="tactile-btn btn-primary" style={{ alignSelf: 'flex-start', padding: '0 16px' }}>
                          <Plus size={14} /> Add venue
                        </button>
                      </form>
                    )}
                  </div>
                ) : (

                <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {sessions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className="schedule-card"
                        onClick={(e) => openEditSession(s, e)}
                        style={{ textAlign: 'left', width: '100%' }}
                      >
                        <span className="accent-bar" style={{ background: s.accentColor }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 14, fontWeight: 600 }}>Day {s.day} · {s.start}–{s.end} · {s.title}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {s.venue} {s.speaker ? `· ${s.speaker}` : ''} {s.speakerEmail ? `(${s.speakerEmail})` : ''}
                          </div>
                        </div>
                        <StatusPill tone="teal">{s.track ?? s.category}</StatusPill>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {orgTab === 'posters' && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>
                    Poster Presentations ({posters.length} posters)
                  </h2>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="tactile-btn btn-primary" onClick={handleExportExcel}>
                      <Download size={14} /> Export Excel (.csv)
                    </button>
                  </div>
                </div>

                <FileDropZone
                  accept=".pdf,.txt,.csv"
                  label="Drag & drop Poster / Schedule PDF, CSV, or TXT"
                  hint="or click to browse"
                  compact
                  onFile={(file) => void processPosterPdfFile(file)}
                />


                <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={15} color="var(--color-action-primary)" /> Bulk Excel / CSV Poster Import (supports 500+ rows)
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="button" className="tactile-btn btn-outline" style={{ minHeight: 36, padding: '0 12px', fontSize: 12 }} onClick={downloadPosterTemplate}>
                        <Download size={13} /> Sample CSV Template
                      </button>
                      <label className="tactile-btn btn-primary" style={{ minHeight: 36, padding: '0 12px', fontSize: 12, cursor: 'pointer' }}>
                        <FileUp size={13} /> Upload CSV / Excel Export
                        <input type="file" accept=".csv,.tsv,.txt" style={{ display: 'none' }} onChange={handleCsvExcelUpload} />
                      </label>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    Paste directly from Excel (Tab-separated), CSV, or Pipe (<code>|</code>) format: <code>Board, Time, Title, Presenter, Email, Phone, College, Track</code>
                  </div>
                  <textarea
                    rows={3}
                    aria-label="Paste schedule text"
                    value={smartText}
                    onChange={(e) => setSmartText(e.target.value)}
                    style={{ padding: 10, borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 12, fontFamily: 'monospace', background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, color: 'var(--color-success)' }}>{importMsg ?? ''}</span>
                    <button type="button" className="tactile-btn btn-primary" onClick={() => parseAndImportPosters(smartText)}>
                      <Sparkles size={14} /> Import Pasted Rows
                    </button>
                  </div>
                </div>

                {(() => {
                  const tracks = ['All', ...Array.from(new Set(posters.map((p) => p.track || 'General')))];
                  const q = posterSearch.trim().toLowerCase();
                  const filteredPosters = posters.filter((p) => {
                    const matchesTrack = posterTrackFilter === 'All' || (p.track || 'General') === posterTrackFilter;
                    const matchesSearch =
                      !q ||
                      p.title.toLowerCase().includes(q) ||
                      p.presenter.toLowerCase().includes(q) ||
                      p.board.toLowerCase().includes(q) ||
                      p.college.toLowerCase().includes(q) ||
                      p.track.toLowerCase().includes(q);
                    return matchesTrack && matchesSearch;
                  });
                  const visiblePosters = filteredPosters.slice(0, posterVisibleCount);

                  return (
                    <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>
                          Poster Catalogue ({filteredPosters.length} of {posters.length})
                        </div>
                        <input
                          type="search"
                          placeholder="Search board #, title, presenter, college, or track..."
                          value={posterSearch}
                          onChange={(e) => {
                            setPosterSearch(e.target.value);
                            setPosterVisibleCount(25);
                          }}
                          style={{ minWidth: 260, flex: '1 1 260px', maxWidth: 400, minHeight: 38, padding: '0 12px', borderRadius: 10, border: '1px solid var(--color-border-default)', fontSize: 13, background: 'var(--color-bg-page)', color: 'var(--color-text-primary)' }}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {tracks.map((tr) => {
                          const count = tr === 'All' ? posters.length : posters.filter((p) => (p.track || 'General') === tr).length;
                          const active = posterTrackFilter === tr;
                          return (
                            <button
                              key={tr}
                              type="button"
                              onClick={() => {
                                setPosterTrackFilter(tr);
                                setPosterVisibleCount(25);
                              }}
                              style={{
                                minHeight: 32,
                                padding: '0 12px',
                                borderRadius: 999,
                                fontSize: 12,
                                fontWeight: 600,
                                background: active ? 'var(--color-action-primary)' : 'var(--color-bg-subtle)',
                                color: active ? '#ffffff' : 'var(--color-text-primary)',
                              }}
                            >
                              {tr} ({count})
                            </button>
                          );
                        })}
                      </div>

                      {visiblePosters.map((p) => (
                        <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid var(--color-border-default)' }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>{p.board} · {p.time} · {p.title}</div>
                            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                              Speaker: {p.presenter} · {p.college} {p.email ? `· ${p.email}` : ''}
                            </div>
                          </div>
                          <StatusPill tone="teal">{p.track}</StatusPill>
                        </div>
                      ))}

                      {filteredPosters.length > visiblePosters.length && (
                        <button
                          type="button"
                          className="tactile-btn btn-outline"
                          style={{ alignSelf: 'center', minHeight: 40, borderRadius: 999 }}
                          onClick={() => setPosterVisibleCount((c) => c + 25)}
                        >
                          Show 25 more ({filteredPosters.length - visiblePosters.length} remaining)
                        </button>
                      )}
                    </div>
                  );
                })()}
              </>
            )}

            {orgTab === 'invites' && (
              <>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Volunteer team</h2>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                  Add a volunteer by email. They sign in with that email, then you choose what they can do. Exhibitors are added in the Exhibition tab.
                </p>

                <form className="surface-card" onSubmit={handleSendInvite} style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr auto', gap: 10, alignItems: 'center' }}>
                  <input className="ds-input" type="text" placeholder="Name (optional)" aria-label="Name" value={inviteName} onChange={(e) => setInviteName(e.target.value)} style={{ minHeight: 42, padding: '0 12px', fontSize: 13 }} />
                  <input className="ds-input" type="email" required placeholder="Email ID *" aria-label="Email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} style={{ minHeight: 42, padding: '0 12px', fontSize: 13 }} />
                  <button type="submit" className="tactile-btn btn-primary" style={{ borderRadius: 999 }}><Plus size={14} /> Add volunteer</button>
                </form>

                <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>Volunteer team &amp; access ({roleInvites.filter((i) => i.role === 'volunteer').length})</div>
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                        Choose what each volunteer can do. They only see the tools you turn on.
                      </div>
                    </div>
                    <div className="ios-segmented" role="group" aria-label="ID card desk access" style={{ gridTemplateColumns: '1fr 1fr', width: 260 }}>
                      {([['everyone', 'ID cards: everyone'], ['selected', 'ID cards: selected']] as const).map(([val, label]) => (
                        <button
                          key={val}
                          type="button"
                          className={`ios-seg-btn ${idCardAccess === val ? 'is-active' : ''}`}
                          aria-pressed={idCardAccess === val}
                          onClick={() => setIdCardAccess(val)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {roleInvites.filter((inv) => inv.role === 'volunteer').map((inv) => {
                    const eff = volunteerAccess(inv, idCardAccess);
                    const setPerm = (key: keyof VolunteerPermissions, value: boolean) =>
                      setRoleInvites((prev) =>
                        prev.map((x) =>
                          x.id === inv.id
                            ? { ...x, permissions: { ...(x.permissions ?? { programme: false, idCards: true, stays: true }), [key]: value } }
                            : x
                        )
                      );
                    return (
                      <div key={inv.id} style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 12, borderBottom: '0.5px solid var(--color-border-default)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: 14 }}>{inv.name ?? inv.email}</div>
                            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                              {inv.name ? inv.email : ''}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <StatusPill tone={inv.status === 'Accepted' ? 'green' : 'blue'}>{inv.status}</StatusPill>
                            {onPreviewInvite && (
                              <button type="button" className="tactile-btn btn-outline" style={{ padding: '4px 10px', fontSize: 12 }} onClick={() => onPreviewInvite(inv)}>
                                Open as volunteer
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="perm-row">
                          {([
                            ['programme', 'Edit calendar', eff.programme, false],
                            ['idCards', 'ID cards & check-in', eff.idCards, idCardAccess === 'everyone'],
                            ['stays', 'Accommodation', eff.stays, false],
                            ['transport', 'Transport', Boolean(eff.transport), false],
                            ['nearby', 'Nearby & refreshments', Boolean(eff.nearby), false],
                          ] as const).map(([key, label, on, locked]) => (
                            <label key={key} className={`perm-switch ${locked ? 'is-locked' : ''}`}>
                              <input type="checkbox" role="switch" checked={on} disabled={locked} onChange={(e) => setPerm(key, e.target.checked)} />
                              <span className="perm-track" aria-hidden="true" />
                              <span>{label}{locked ? ' (everyone)' : ''}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="surface-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>Exhibitors ({roleInvites.filter((i) => i.role === 'exhibitor').length})</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                      Exhibitors have no team tools. Upload them, allot booths and place them on the map in the Exhibition tab.
                    </div>
                  </div>
                  <button type="button" className="tactile-btn btn-outline" style={{ borderRadius: 999 }} onClick={() => setOrgTab('exhibition')}>
                    Open Exhibition
                  </button>
                </div>

                <form className="surface-card" onSubmit={handleAddShift} style={{ display: 'grid', gridTemplateColumns: '160px 130px 1fr 160px auto', gap: 10, alignItems: 'center' }}>
                  <input
                    type="text"
                    required
                    placeholder="Volunteer name *"
                    value={draftShift.volunteer}
                    onChange={(e) => setDraftShift({ ...draftShift, volunteer: e.target.value })}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                  />
                  <input
                    type="text"
                    placeholder="Time"
                    value={draftShift.time}
                    onChange={(e) => setDraftShift({ ...draftShift, time: e.target.value })}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                  />
                  <input
                    type="text"
                    required
                    placeholder="Duty / Channel *"
                    value={draftShift.role}
                    onChange={(e) => setDraftShift({ ...draftShift, role: e.target.value })}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                  />
                  <input
                    type="text"
                    placeholder="Location"
                    value={draftShift.location}
                    onChange={(e) => setDraftShift({ ...draftShift, location: e.target.value })}
                    style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                  />
                  <button type="submit" className="tactile-btn btn-primary"><Plus size={14} /> Assign shift</button>
                </form>

                {/* Volunteer Roster: Who they are, Live Location Check-In, Done So Far, and Other Works */}
                {(() => {
                  const volunteerNames = Array.from(
                    new Set([
                      ...volunteerShifts.map((s) => s.volunteer),
                      ...volunteerCheckIns.map((c) => c.volunteer),
                    ])
                  );
                  return (
                    <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-text-primary)' }}>
                            Volunteer Roster, Live Locations &amp; Duties ({volunteerNames.length})
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                            See where each volunteer checked in, what they completed so far, and their active or upcoming tasks.
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
                        {volunteerNames.map((name) => {
                          const shifts = volunteerShifts.filter((s) => s.volunteer.toLowerCase() === name.toLowerCase());
                          const doneShifts = shifts.filter((s) => s.status === 'Completed');
                          const otherShifts = shifts.filter((s) => s.status !== 'Completed');
                          const checkIn = volunteerCheckIns.find((c) => c.volunteer.toLowerCase() === name.toLowerCase());

                          return (
                            <div
                              key={name}
                              style={{
                                border: '1px solid var(--color-border-default)',
                                borderRadius: 14,
                                padding: 14,
                                background: 'var(--color-bg-page)',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 10,
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <Avatar name={name} size={32} />
                                  <div>
                                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-text-primary)' }}>{name}</div>
                                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                                      {doneShifts.length} done · {otherShifts.length} active/upcoming
                                    </div>
                                  </div>
                                </div>
                                {checkIn ? (
                                  <StatusPill tone="green">
                                    <MapPin size={12} /> In {checkIn.location} · {checkIn.updatedAt}
                                  </StatusPill>
                                ) : (
                                  <StatusPill tone="neutral">No location check-in</StatusPill>
                                )}
                              </div>

                              <div style={{ borderTop: '1px solid var(--color-border-default)', paddingTop: 8 }}>
                                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                                  Done so far ({doneShifts.length})
                                </div>
                                {doneShifts.length === 0 ? (
                                  <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>No completed duties yet.</div>
                                ) : (
                                  doneShifts.map((sh) => (
                                    <div key={sh.id} style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 3 }}>
                                      <CheckCircle2 size={13} style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                                      <span><strong>{sh.time}</strong> · {sh.role} ({sh.location})</span>
                                    </div>
                                  ))
                                )}
                              </div>

                              <div style={{ borderTop: '1px solid var(--color-border-default)', paddingTop: 8 }}>
                                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)', marginBottom: 4 }}>
                                  Current &amp; other works ({otherShifts.length})
                                </div>
                                {otherShifts.length === 0 ? (
                                  <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>
                                    No scheduled duties — free / roaming{checkIn ? ` (currently in ${checkIn.location})` : ''}.
                                  </div>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    {otherShifts.map((sh) => (
                                      <div
                                        key={sh.id}
                                        style={{
                                          background: 'var(--color-bg-surface)',
                                          border: '1px solid var(--color-border-default)',
                                          borderRadius: 10,
                                          padding: '8px 10px',
                                          display: 'flex',
                                          flexDirection: 'column',
                                          gap: 6,
                                        }}
                                      >
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-primary)' }}>
                                            {sh.time} · {sh.role}
                                          </span>
                                          <StatusPill tone={sh.status === 'Active now' ? 'blue' : 'amber'}>{sh.status}</StatusPill>
                                        </div>
                                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                          <select
                                            aria-label={`Status for ${sh.volunteer} ${sh.role}`}
                                            value={sh.status}
                                            onChange={(e) => {
                                              const nextStatus = e.target.value as VolunteerShift['status'];
                                              setVolunteerShifts((prev) =>
                                                prev.map((item) => (item.id === sh.id ? { ...item, status: nextStatus } : item))
                                              );
                                            }}
                                            style={{ padding: '4px 8px', borderRadius: 8, border: '1px solid var(--color-border-default)', fontSize: 12, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                                          >
                                            <option value="Active now">Active now</option>
                                            <option value="Upcoming">Upcoming</option>
                                            <option value="Completed">Completed</option>
                                          </select>
                                          <select
                                            aria-label={`Location for ${sh.volunteer} ${sh.role}`}
                                            value={sh.location}
                                            onChange={(e) => {
                                              const loc = e.target.value;
                                              setVolunteerShifts((prev) =>
                                                prev.map((item) => (item.id === sh.id ? { ...item, location: loc } : item))
                                              );
                                            }}
                                            style={{ padding: '4px 8px', borderRadius: 8, border: '1px solid var(--color-border-default)', fontSize: 12, background: 'var(--color-bg-surface)', color: 'var(--color-text-primary)' }}
                                          >
                                            <option value="Auditorium 1 (Main)">Auditorium 1 (Main)</option>
                                            <option value="Convention Center Foyer">Convention Center Foyer</option>
                                            <option value="Poster Hall / Exhibition Area">Poster Hall / Exhibition Area</option>
                                            <option value="IITH Guest House Lobby">IITH Guest House Lobby</option>
                                            <option value="Registration Counter B">Registration Counter B</option>
                                          </select>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 600 }}>Community Group Info &amp; Check-in Broadcast ({discordMessages.length} msgs)</span>
                    <button
                      type="button"
                      className="tactile-btn btn-outline"
                      style={{ padding: '5px 12px', fontSize: 12 }}
                      onClick={() => setShowAssignedTeam((v) => !v)}
                    >
                      <Users size={13} /> {showAssignedTeam ? 'Hide' : 'Show'} assigned team ({volunteerShifts.length})
                      <ChevronDown size={13} style={{ transform: showAssignedTeam ? 'rotate(180deg)' : 'none' }} />
                    </button>
                  </div>
                  <form onSubmit={handlePostGroupBroadcast} style={{ display: 'grid', gridTemplateColumns: '180px 1fr auto', gap: 10 }}>
                    <select
                      aria-label="Channel"
                      value={groupChannel}
                      onChange={(e) => setGroupChannel(e.target.value as DiscordMessage['channel'])}
                      style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                    >
                      <option value="general-ops">#general-ops</option>
                      <option value="hall-auditorium-1">#hall-auditorium-1</option>
                      <option value="accommodation-desk">#accommodation-desk</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Post check-in or info update to community group (use @Name to tag)..."
                      value={groupBroadcast}
                      onChange={(e) => setGroupBroadcast(e.target.value)}
                      style={{ padding: '9px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                    />
                    <button type="submit" className="tactile-btn btn-primary"><Send size={14} /> Post</button>
                  </form>
                </div>

                {showAssignedTeam && (
                  <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ fontWeight: 600 }}>Assigned Volunteers &amp; Flexible Role Shifting ({volunteerShifts.length})</div>
                    {volunteerShifts.map((sh) => (
                      <div key={sh.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, gap: 10, paddingTop: 6, borderTop: '1px solid var(--border-default)' }}>
                        <span><strong>{sh.volunteer}</strong> · {sh.time} · {sh.role} ({sh.location})</span>
                        <select
                          aria-label={`Shift ${sh.volunteer} group`}
                          value={sh.location}
                          onChange={(e) => {
                            const loc = e.target.value;
                            setVolunteerShifts((prev) => prev.map((item) => (item.id === sh.id ? { ...item, location: loc } : item)));
                          }}
                          style={{ padding: '5px 8px', borderRadius: 8, border: '1px solid var(--border-default)', fontSize: 12 }}
                        >
                          <option value="Convention Center Foyer">Convention Center Foyer</option>
                          <option value="Auditorium 1 (Main)">Auditorium 1 (Main)</option>
                          <option value="Poster Hall / Exhibition Area">Poster Hall / Exhibition Area</option>
                          <option value="IITH Guest House Lobby">IITH Guest House Lobby</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {orgTab === 'idcards' && (() => {
              const collectedCount = attendees.filter((a) => a.idCardIssued).length;
              const pendingCount = attendees.length - collectedCount;
              const visibleAttendees = attendees.filter((a) =>
                idCardFilter === 'All' ? true : idCardFilter === 'Collected' ? a.idCardIssued : !a.idCardIssued
              );
              return (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>
                      ID Cards Collected &amp; Check-in Tracker
                    </h2>
                    <button type="button" className="tactile-btn btn-primary" style={{ borderRadius: 999 }} onClick={() => { setIdScanMsg(null); setIdScanOpen(true); }}>
                      <Camera size={16} /> Scan pass QR
                    </button>
                  </div>
                  {idScanMsg && (
                    <div className="surface-card" role="status" style={{ padding: '10px 16px', fontSize: 13, background: 'var(--brand-50)' }}>
                      {idScanMsg}
                    </div>
                  )}
                  {idScanOpen && (
                    <QrScanner
                      title="Scan attendee pass"
                      hint="Scan the QR on a pass to check the attendee in and mark their ID card collected."
                      onClose={() => setIdScanOpen(false)}
                      onResult={(raw) => {
                        const hit = matchAttendee(raw, attendees);
                        setIdScanOpen(false);
                        if (!hit) {
                          setIdScanMsg(`No attendee found for "${raw.slice(0, 32)}".`);
                          return;
                        }
                        setAttendees((prev) => prev.map((a) => (a.id === hit.id ? { ...a, checkedIn: true, idCardIssued: true } : a)));
                        setIdScanMsg(`${hit.name} (${hit.passId}) checked in and ID card collected.`);
                      }}
                    />
                  )}
                  <div className="id-stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
                    <div className="surface-card">
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Total registered</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{attendees.length}</div>
                    </div>
                    <div className="surface-card">
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>ID cards collected</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4, color: 'var(--green-600)' }}>{collectedCount}</div>
                    </div>
                    <div className="surface-card">
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>ID cards pending</div>
                      <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4, color: 'var(--amber-600)' }}>{pendingCount}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {(['All', 'Collected', 'Pending'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        className="tactile-btn"
                        onClick={() => setIdCardFilter(f)}
                        style={{
                          padding: '6px 14px',
                          fontSize: 12,
                          background: idCardFilter === f ? 'var(--color-bg-brand)' : 'var(--bg-surface)',
                          color: idCardFilter === f ? '#fff' : 'var(--text-primary)',
                          border: idCardFilter === f ? 'none' : '1px solid var(--border-default)',
                        }}
                      >
                        {f}
                      </button>
                    ))}
                  </div>

                <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {visibleAttendees.map((a) => (
                      <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid var(--border-default)' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{a.name} · {a.passId}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{a.college} · {a.email} · {a.tier}</div>
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <StatusPill tone={a.checkedIn ? 'green' : 'neutral'}>{a.checkedIn ? 'Present' : 'Not arrived'}</StatusPill>
                          <button
                            type="button"
                            onClick={() =>
                              setAttendees((prev) =>
                                prev.map((item) => (item.id === a.id ? { ...item, idCardIssued: !item.idCardIssued } : item))
                              )
                            }
                          >
                            <StatusPill tone={a.idCardIssued ? 'blue' : 'amber'}>
                              {a.idCardIssued ? 'ID Collected' : 'Pending ID'}
                            </StatusPill>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              );
            })()}

            {orgTab === 'exhibition' && (
              <ExhibitionManager
                roleInvites={roleInvites}
                setRoleInvites={setRoleInvites}
                exhibitionMap={exhibitionMap}
                setExhibitionMap={setExhibitionMap}
              />
            )}

            {orgTab === 'stays' && (() => {
              const phase = (st: (typeof stays)[number]) => stayPhase(st);
              const counts = {
                total: stays.length,
                notArrived: stays.filter((x) => phase(x) === 'Not arrived').length,
                inHouse: stays.filter((x) => phase(x) === 'Checked in').length,
                out: stays.filter((x) => phase(x) === 'Checked out').length,
                nights: stays.reduce((n, x) => n + x.nights, 0),
              };
              const shown = stays.filter((x) => stayFilter === 'All' || phase(x) === stayFilter);
              const setStay = (id: string, change: Partial<(typeof stays)[number]>) =>
                setStays((prev) => prev.map((x) => (x.id === id ? { ...x, ...change } : x)));
              const onStaySheet = async (file?: File) => {
                if (!file) return;
                try {
                  const { items, skipped } = rowsToStays(await readTableFile(file));
                  if (!items.length) {
                    setStayMsg('No stays found. The first row must be headings, and each guest needs a name and email.');
                    return;
                  }
                  const r = mergeStays(stays, items);
                  setStays(r.next);
                  setStayMsg(`${r.added} added, ${r.updated} updated${skipped ? `, ${skipped} skipped` : ''}.`);
                } catch (e) {
                  setStayMsg(e instanceof Error && e.message.startsWith('That file') ? e.message : 'Could not read that file. Use .xlsx or .csv.');
                }
              };
              const downloadStayTemplate = () => {
                const csv = 'Guest,Email,Phone,Guest house / Hotel,Room,Check-in,Check-out\nAsha Raman,asha@example.com,+91 90000 00001,Guest House A,204,9 Dec 2026,13 Dec 2026\n';
                const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = 'stays-template.csv';
                a.click();
                URL.revokeObjectURL(url);
              };
              return (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Accommodation</h2>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <label className="tactile-btn btn-primary" style={{ borderRadius: 999, cursor: 'pointer' }}>
                      Upload stays
                      <input type="file" accept=".xlsx,.xls,.csv,text/csv" hidden onChange={(e) => { void onStaySheet(e.target.files?.[0]); e.target.value = ''; }} />
                    </label>
                    <button type="button" className="tactile-btn btn-outline" style={{ borderRadius: 999 }} onClick={downloadStayTemplate}>Template</button>
                    <button type="button" className="tactile-btn btn-outline" style={{ borderRadius: 999 }} onClick={exportRoomingList}>Export list</button>
                  </div>
                </div>
                <FileDropZone
                  accept=".xlsx,.xls,.csv,text/csv"
                  label="Drag & drop stays Excel / CSV"
                  hint="or click to browse"
                  compact
                  onFile={(file) => void onStaySheet(file)}
                />
                {stayMsg && <div role="status" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{stayMsg}</div>}

                <div className="stay-stats">
                  {([['Registered', counts.total], ['Not arrived', counts.notArrived], ['Checked in', counts.inHouse], ['Checked out', counts.out], ['Total nights', counts.nights]] as const).map(([label, n]) => (
                    <div key={label} className="surface-card stay-stat">
                      <div className="stay-stat-n">{n}</div>
                      <div className="stay-stat-l">{label}</div>
                    </div>
                  ))}
                </div>

                <form className="surface-card" onSubmit={handleAddStay} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 140px 90px 70px 130px auto', gap: 8, alignItems: 'center' }}>
                  <input className="ds-input" type="text" required placeholder="Attendee name *" value={draftStay.attendeeName} onChange={(e) => setDraftStay({ ...draftStay, attendeeName: e.target.value })} style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} />
                  <input className="ds-input" type="email" required placeholder="Attendee email *" value={draftStay.attendeeEmail} onChange={(e) => setDraftStay({ ...draftStay, attendeeEmail: e.target.value })} style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} />
                  <input className="ds-input" type="text" placeholder="Guest House / Hostel" value={draftStay.venue} onChange={(e) => setDraftStay({ ...draftStay, venue: e.target.value })} style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} />
                  <input className="ds-input" type="text" placeholder="Room #" value={draftStay.room} onChange={(e) => setDraftStay({ ...draftStay, room: e.target.value })} style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} />
                  <input className="ds-input" type="number" min={1} max={14} aria-label="Nights" value={draftStay.nights} onChange={(e) => setDraftStay({ ...draftStay, nights: Number(e.target.value) })} style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} />
                  <input className="ds-input" type="tel" placeholder="Contact phone" value={draftStay.contactPhone} onChange={(e) => setDraftStay({ ...draftStay, contactPhone: e.target.value })} style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} />
                  <button type="submit" className="tactile-btn btn-primary" style={{ borderRadius: 999 }}><Plus size={14} /> Add stay</button>
                </form>

                <div className="ios-segmented" role="group" aria-label="Filter stays" style={{ gridTemplateColumns: 'repeat(4, 1fr)', maxWidth: 480 }}>
                  {(['All', 'Not arrived', 'Checked in', 'Checked out'] as const).map((f) => (
                    <button key={f} type="button" className={`ios-seg-btn ${stayFilter === f ? 'is-active' : ''}`} aria-pressed={stayFilter === f} onClick={() => setStayFilter(f)}>{f}</button>
                  ))}
                </div>

                <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {shown.length === 0 && <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No guests here yet.</div>}
                  {shown.map((st) => {
                    const ph = phase(st);
                    return (
                      <div key={st.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingBottom: 10, borderBottom: '0.5px solid var(--color-border-default)', flexWrap: 'wrap' }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{st.attendeeName}</div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                            {st.venue} · {st.room} · <strong>{st.nights} {st.nights === 1 ? 'night' : 'nights'}</strong>{st.checkIn ? ` (${st.checkIn} → ${st.checkOut})` : ''}{st.contactPhone ? ` · ${st.contactPhone}` : ''}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          {st.extensionRequested && (
                            <button
                              type="button"
                              className="tactile-btn btn-tonal"
                              style={{ padding: '5px 10px', fontSize: 12, borderRadius: 999 }}
                              onClick={() => setStay(st.id, { nights: st.nights + (st.extensionRequested?.extraNights ?? 1), extensionRequested: undefined })}
                            >
                              Approve +{st.extensionRequested.extraNights} night
                            </button>
                          )}
                          <StatusPill tone={ph === 'Checked in' ? 'green' : ph === 'Checked out' ? 'neutral' : 'amber'}>{ph}</StatusPill>
                          {ph === 'Not arrived' && (
                            <button type="button" className="tactile-btn btn-outline" style={{ padding: '5px 12px', fontSize: 12, borderRadius: 999 }} onClick={() => setStay(st.id, { status: 'Checked in', checkedOut: false })}>Check in</button>
                          )}
                          {ph === 'Checked in' && (
                            <button type="button" className="tactile-btn btn-outline" style={{ padding: '5px 12px', fontSize: 12, borderRadius: 999 }} onClick={() => setStay(st.id, { checkedOut: true })}>Check out</button>
                          )}
                          {ph === 'Checked out' && (
                            <button type="button" className="tactile-btn btn-outline" style={{ padding: '5px 12px', fontSize: 12, borderRadius: 999 }} onClick={() => setStay(st.id, { checkedOut: false })}>Undo</button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
              );
            })()}

            {orgTab === 'catalogue' && (
              <>
                <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Travel &amp; nearby</h2>
                <TransportEditor routes={transportRoutes} setRoutes={setTransportRoutes} />
                <NearbyEditor spots={nearbySpots} setSpots={setNearbySpots} />
              </>
            )}

        {createSessionOpen && (
          <div className="modal-backdrop" onClick={() => setCreateSessionOpen(false)}>
            <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleAddSession}>
              <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>
                {editingSessionId ? 'Edit session (Google Calendar)' : 'Add session (Google Calendar)'}
              </h3>
              <input
                type="text"
                required
                placeholder="Add session title *"
                value={draftSession.title}
                onChange={(e) => setDraftSession({ ...draftSession, title: e.target.value })}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 14 }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <select
                  aria-label="Day"
                  value={draftSession.day}
                  onChange={(e) => setDraftSession({ ...draftSession, day: Number(e.target.value) as 0 | 1 | 2 | 3 | 4 })}
                  style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                >
                  <option value={0}>Day 0 (9 Dec)</option>
                  <option value={1}>Day 1 (10 Dec)</option>
                  <option value={2}>Day 2 (11 Dec)</option>
                  <option value={3}>Day 3 (12 Dec)</option>
                  <option value={4}>Day 4 (13 Dec)</option>
                </select>
                <input
                  type="time"
                  aria-label="Start time"
                  value={draftSession.start}
                  onChange={(e) => setDraftSession({ ...draftSession, start: e.target.value })}
                  style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
                <input
                  type="time"
                  aria-label="End time"
                  value={draftSession.end}
                  onChange={(e) => setDraftSession({ ...draftSession, end: e.target.value })}
                  style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Venue (select from Venues tab)</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {venues.map((v) => {
                    const selected = draftSession.venue === v.name;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setDraftSession({ ...draftSession, venue: v.name })}
                        style={{
                          padding: '6px 11px',
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: selected ? 600 : 500,
                          border: selected ? '1px solid var(--color-action-primary)' : '1px solid var(--color-border-default)',
                          background: selected ? 'var(--color-action-primary)' : 'var(--color-bg-surface)',
                          color: selected ? '#ffffff' : 'var(--color-text-primary)',
                        }}
                      >
                        {v.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <input
                type="text"
                placeholder="Track / Event type"
                aria-label="Track or event type"
                value={draftSession.track}
                onChange={(e) => setDraftSession({ ...draftSession, track: e.target.value })}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  type="text"
                  placeholder="Presenter name"
                  aria-label="Presenter name"
                  value={draftSession.speaker}
                  onChange={(e) => setDraftSession({ ...draftSession, speaker: e.target.value })}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
                <input
                  type="email"
                  placeholder="Presenter email"
                  aria-label="Presenter email"
                  value={draftSession.speakerEmail}
                  onChange={(e) => setDraftSession({ ...draftSession, speakerEmail: e.target.value })}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <input
                  type="text"
                  placeholder="Session chair name"
                  aria-label="Session chair name"
                  value={draftSession.chair}
                  onChange={(e) => setDraftSession({ ...draftSession, chair: e.target.value })}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
                <input
                  type="email"
                  placeholder="Chair email"
                  aria-label="Session chair email"
                  value={draftSession.chairEmail}
                  onChange={(e) => setDraftSession({ ...draftSession, chairEmail: e.target.value })}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
                />
              </div>
              <textarea
                rows={2}
                placeholder="Session details / overview"
                aria-label="Session details"
                value={draftSession.summary}
                onChange={(e) => setDraftSession({ ...draftSession, summary: e.target.value })}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, resize: 'vertical' }}
              />
              <div style={{ display: 'flex', gap: 10 }}>
                {editingSessionId && (
                  <button
                    type="button"
                    className="tactile-btn btn-outline"
                    style={{ color: 'var(--red-600)' }}
                    onClick={() => {
                      setSessions((prev) => prev.filter((s) => s.id !== editingSessionId));
                      setEditingSessionId(null);
                      setCreateSessionOpen(false);
                    }}
                  >
                    Delete
                  </button>
                )}
                <button type="button" className="tactile-btn btn-outline" style={{ flex: 1 }} onClick={() => setCreateSessionOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="tactile-btn btn-primary" style={{ flex: 1 }}>
                  {editingSessionId ? 'Update session' : 'Save to calendar'}
                </button>
              </div>
            </form>
          </div>
        )}
      </>
    );

    if (orgViewMode === 'app') {
      const checkedInCount = attendees.filter((a) => a.checkedIn).length;
      const activeVolCount = new Set(volunteerShifts.map((s) => s.volunteer)).size;
      const activeOrgTab = orgTabs.find((t) => t.id === orgTab);
      return (
        <div className="mobile-stage">
          <div className="phone-frame org-app-mode">
            <div className="ios-status-bar" aria-hidden="true">
              <span>9:41</span>
              <span className="ios-dynamic-island" />
              <span style={{ fontSize: 12 }}>5G</span>
            </div>
            <header className="app-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <button
                  type="button"
                  aria-label="Open organiser menu"
                  onClick={() => setOrgMenuOpen(true)}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    border: '1px solid var(--color-border-default)',
                    background: 'var(--color-bg-surface)',
                    color: 'var(--color-text-primary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Menu size={18} />
                </button>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 15, fontFamily: 'var(--font-display)', whiteSpace: 'nowrap' }}>Organiser</span>
                    <StatusPill tone="green">Live</StatusPill>
                  </div>
                  {activeOrgTab && (
                    <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', lineHeight: 1.1 }}>{activeOrgTab.label}</div>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="tactile-btn btn-outline"
                style={{ minHeight: 34, padding: '0 10px', fontSize: 12, borderRadius: 999, flexShrink: 0 }}
                onClick={() => {
                  setOrgMenuOpen(false);
                  setOrgViewMode('desktop');
                  setOrgView('Calendar');
                }}
              >
                <Monitor size={13} /> Desktop
              </button>
            </header>
            <main className="screen-scroll" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 28 }}>
              <div className="org-kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                {[
                  { label: 'Sessions', value: sessions.length },
                  { label: 'Posters', value: posters.length },
                  { label: 'Checked in', value: `${checkedInCount}/${attendees.length}` },
                  { label: 'Volunteers', value: activeVolCount },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    style={{
                      background: 'var(--color-bg-surface)',
                      border: '1px solid var(--color-border-default)',
                      borderRadius: 14,
                      padding: '8px 6px',
                      textAlign: 'center',
                      minWidth: 0,
                    }}
                  >
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--color-text-primary)' }}>{stat.value}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{stat.label}</div>
                  </div>
                ))}
              </div>
              {orgBody}
            </main>
            {orgMenuOpen && (
              <div className="org-drawer-backdrop" onClick={() => setOrgMenuOpen(false)}>
                <aside className="org-drawer" aria-label="Organiser menu" onClick={(e) => e.stopPropagation()}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-action-primary)' }}>ASTROPHYSICS 2026</div>
                      <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 700 }}>Organiser Menu</div>
                    </div>
                    <button
                      type="button"
                      aria-label="Close menu"
                      onClick={() => setOrgMenuOpen(false)}
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 999,
                        border: '1px solid var(--color-border-default)',
                        background: 'var(--color-bg-surface)',
                        color: 'var(--color-text-primary)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <X size={16} />
                    </button>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {orgTabs.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        className={`sidebar-nav-item ${orgTab === id ? 'is-active' : ''}`}
                        onClick={() => {
                          setOrgTab(id);
                          setOrgMenuOpen(false);
                        }}
                      >
                        <Icon size={16} /> {label}
                      </button>
                    ))}
                  </div>
                </aside>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="desktop-portal">
        <aside className="desktop-sidebar">
          <div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-bg-brand)' }}>ASTROPHYSICS 2026</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, marginTop: 2 }}>
              Organiser Studio
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>Catalogue, Invites &amp; Stays</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {(
              [
                { id: 'programme', label: 'Google Calendar', icon: Calendar },
                { id: 'posters', label: 'Posters (500+ Excel)', icon: BookOpen },
                { id: 'idcards', label: 'ID Cards & Check-in', icon: ShieldCheck },
                { id: 'invites', label: 'Volunteers', icon: Users },
                { id: 'exhibition', label: 'Exhibition', icon: MapPin },
                { id: 'stays', label: 'Accommodation', icon: BedDouble },
                { id: 'catalogue', label: 'Travel & Nearby', icon: Bus },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className={`sidebar-nav-item ${orgTab === id ? 'is-active' : ''}`}
                onClick={() => setOrgTab(id)}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
        </aside>

        <div className="desktop-main">
          <div className="desktop-context-bar">
            <span style={{ fontSize: 14, fontWeight: 600 }}>ASTROPHYSICS 2026 · Organiser Control</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <button
                type="button"
                className="tactile-btn btn-outline"
                style={{ minHeight: 36, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
                onClick={() => {
                  setOrgViewMode('app');
                  setOrgView('List');
                }}
              >
                <Smartphone size={14} /> App Mode
              </button>
              <StatusPill tone="green">Live Sync to Attendee App</StatusPill>
            </div>
          </div>
          <div className="desktop-content">
            {orgBody}
          </div>
        </div>
      </div>
    );
  }

  // Admin Console
  return (
    <div className="desktop-portal">
      <aside className="desktop-sidebar">
        <div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-bg-brand)' }}>ACADEMIC PLATFORM</div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, marginTop: 2 }}>
            Admin Console
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>Oversight &amp; Takedowns</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {(
            [
              { id: 'overview', label: 'Platform overview' },
              { id: 'conferences', label: 'Conferences & verification' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sidebar-nav-item ${admTab === item.id ? 'is-active' : ''}`}
              onClick={() => setAdmTab(item.id)}
            >
              <ShieldCheck size={16} /> {item.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="desktop-main">
        <div className="desktop-context-bar">
          <span style={{ fontSize: 14, fontWeight: 600 }}>Admin Oversight</span>
          <StatusPill tone="green">Auto-approve active for .edu &amp; .in</StatusPill>
        </div>
        <div className="desktop-content">
          {admTab === 'overview' && (
            <>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, margin: 0 }}>Platform overview</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                <div className="surface-card">
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Active conferences</div>
                  <div style={{ fontSize: 24, fontWeight: 700, margin: '6px 0' }}>
                    {platformConferences.filter((c) => c.status !== 'Taken down').length}
                  </div>
                  <StatusPill tone="green">Auto-verified (.edu/.in)</StatusPill>
                </div>
                <div className="surface-card">
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Needs review</div>
                  <div style={{ fontSize: 24, fontWeight: 700, margin: '6px 0' }}>
                    {platformConferences.filter((c) => c.status === 'Needs review').length}
                  </div>
                  <StatusPill tone="amber">Non-academic email</StatusPill>
                </div>
                <div className="surface-card">
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Taken down</div>
                  <div style={{ fontSize: 24, fontWeight: 700, margin: '6px 0' }}>
                    {platformConferences.filter((c) => c.status === 'Taken down').length}
                  </div>
                  <StatusPill tone="neutral">Suspended</StatusPill>
                </div>
              </div>
            </>
          )}

          {admTab === 'conferences' && (
            <>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 24, margin: 0 }}>
                Conferences &amp; Admin Actions
              </h2>
              <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {platformConferences.map((cf) => (
                  <div key={cf.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingBottom: 10, borderBottom: '1px solid var(--border-default)' }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{cf.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        {cf.dates} · {cf.location} · {cf.organiserEmail}
                        {cf.convenerName ? ` · Convener: ${cf.convenerName}` : ''}
                        {cf.convenerAffiliation ? ` (${cf.convenerAffiliation})` : ''}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <StatusPill
                        tone={
                          cf.status === 'Live' || cf.status === 'Auto-approved (.edu/.in)'
                            ? 'green'
                            : cf.status === 'Needs review'
                              ? 'amber'
                              : 'neutral'
                        }
                      >
                        {cf.status === 'Needs review' ? 'Pending verification' : cf.status}
                      </StatusPill>
                      {cf.status === 'Needs review' && (
                        <button
                          type="button"
                          className="tactile-btn btn-primary"
                          style={{ minHeight: 38, padding: '0 12px', fontSize: 12 }}
                          onClick={() =>
                            setPlatformConferences((prev) =>
                              prev.map((item) => (item.id === cf.id ? { ...item, status: 'Live' } : item))
                            )
                          }
                        >
                          <CheckCircle2 size={14} /> Verify &amp; Unlock Organiser Studio
                        </button>
                      )}
                      <button
                        type="button"
                        className="tactile-btn btn-outline"
                        style={{ padding: '6px 12px', fontSize: 12 }}
                        onClick={() => setMailTarget(cf)}
                      >
                        <Mail size={13} /> Mail organiser
                      </button>
                      <button
                        type="button"
                        className="tactile-btn btn-outline"
                        style={{ padding: '6px 12px', fontSize: 12, color: cf.status === 'Taken down' ? 'var(--green-600)' : 'var(--red-600)' }}
                        onClick={() =>
                          setPlatformConferences((prev) =>
                            prev.map((item) =>
                              item.id === cf.id
                                ? { ...item, status: item.status === 'Taken down' ? 'Live' : 'Taken down' }
                                : item
                            )
                          )
                        }
                      >
                        <ShieldAlert size={13} /> {cf.status === 'Taken down' ? 'Restore' : 'Take down'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {mailTarget && (
        <div className="modal-backdrop" onClick={() => setMailTarget(null)}>
          <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>
              Email organiser · {mailTarget.name}
            </h3>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>To: {mailTarget.organiserEmail}</div>
            <textarea
              rows={3}
              aria-label="Message"
              value={mailMessage}
              onChange={(e) => setMailMessage(e.target.value)}
              style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, fontFamily: 'inherit' }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="tactile-btn btn-outline" style={{ flex: 1 }} onClick={() => setMailTarget(null)}>
                Cancel
              </button>
              <a
                href={`mailto:${mailTarget.organiserEmail}?subject=${encodeURIComponent(`Action required: ${mailTarget.name}`)}&body=${encodeURIComponent(mailMessage)}`}
                className="tactile-btn btn-primary"
                style={{ flex: 1, textDecoration: 'none' }}
                onClick={() => setMailTarget(null)}
              >
                <Mail size={14} /> Send email
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
