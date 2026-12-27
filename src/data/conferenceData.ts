export type SessionCategory = 'keynote' | 'talk' | 'poster' | 'break' | 'special';

export interface ConferenceSession {
  id: string;
  indexLabel: string;
  day: 0 | 1 | 2 | 3 | 4;
  start: string;
  end: string;
  title: string;
  venue: string;
  speaker?: string;
  speakerEmail?: string;
  chair?: string;
  chairEmail?: string;
  venueMapsUrl?: string;
  track?: string;
  category: SessionCategory;
  accentColor: string;
  venueChanged?: {
    newVenue: string;
    oldVenue: string;
    note: string;
  };
  summary: string;
  isOngoing?: boolean;
}

export interface TransportRoute {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tone: 'green' | 'blue' | 'amber' | 'teal' | 'neutral';
  accent: string;
  steps: string[];
  mapsUrl: string;
  waypoints?: { label: string; mapsUrl?: string }[];
}

export interface NearbySpot {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  tone: 'green' | 'blue' | 'amber' | 'teal' | 'neutral';
  accent: string;
  mapsUrl?: string;
  coordinates?: { lat: number; lng: number };
}

export interface PosterItem {
  id: string;
  board: string;
  time: string;
  title: string;
  presenter: string;
  email: string;
  phone: string;
  college: string;
  track: string;
}

export interface VolunteerShift {
  id: string;
  volunteer: string;
  time: string;
  role: string;
  location: string;
  status: 'Completed' | 'Active now' | 'Upcoming';
}

export interface VolunteerCheckIn {
  volunteer: string;
  location: string;
  updatedAt: string;
}

/** What an organiser lets a volunteer do. Set per person in Organiser Studio, Team & Access. */
export interface VolunteerPermissions {
  programme: boolean; // edit the calendar
  idCards: boolean; // ID card desk and check-in scanning
  stays: boolean; // accommodation records
  transport?: boolean; // edit transport routes
  nearby?: boolean; // edit nearby & refreshments
}

/** ID card desk: only the people ticked, or every volunteer. */
export type IdCardAccess = 'selected' | 'everyone';

export interface RoleInvite {
  id: string;
  email: string;
  role: 'volunteer' | 'exhibitor';
  boothOrChannel: string;
  status: 'Invited' | 'Accepted';
  inviteLink: string;
  name?: string;
  /** Exhibitors: allotted booth number, and its position on the exhibition map (percent of image). */
  boothNumber?: string;
  boothPos?: { x: number; y: number };
  permissions?: VolunteerPermissions;
}

/** Effective access for a volunteer. Invites saved before permissions existed keep desk access. */
export const volunteerAccess = (invite: RoleInvite | undefined, idCardAccess: IdCardAccess): VolunteerPermissions => {
  const p = invite?.permissions ?? { programme: false, idCards: true, stays: true };
  return {
    programme: p.programme,
    idCards: idCardAccess === 'everyone' || p.idCards,
    stays: p.stays,
    transport: Boolean(p.transport),
    nearby: Boolean(p.nearby),
  };
};

export interface StayAssignment {
  id: string;
  attendeeName: string;
  attendeeEmail: string;
  venue: string;
  room: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  status: 'Checked in' | 'Ending soon' | 'Assigned' | 'Unmapped';
  contactPhone?: string;
  checkedOut?: boolean;
  extensionRequested?: {
    extraNights: number;
    requestedBy: string;
    status: 'Pending payment' | 'Approved';
  };
}

export interface AttendeeRecord {
  id: string;
  passId: string;
  name: string;
  email: string;
  college: string;
  tier: string;
  checkedIn: boolean;
  idCardIssued: boolean;
}

export interface DiscordMessage {
  id: string;
  channel: 'check-in-desk' | 'hall-auditorium-1' | 'accommodation-desk' | 'general-ops';
  author: string;
  role: string;
  text: string;
  time: string;
}

export interface PlatformConference {
  id: string;
  name: string;
  organiserEmail: string;
  convenerName?: string;
  convenerAffiliation?: string;
  dates: string;
  location: string;
  attendees: number;
  status: 'Live' | 'Auto-approved (.edu/.in)' | 'Needs review' | 'Taken down';
}

export interface AttendedConference {
  id: string;
  name: string;
  dates: string;
  location: string;
  role: 'Presenter' | 'Delegate' | 'Workshop Lead';
  certificateStatus: string;
  presentationType?: 'Oral Paper' | 'Poster' | 'Workshop' | 'Delegate';
  paperTitle?: string;
  abstractText?: string;
  certificateFileName?: string;
  posterFileName?: string;
}

export interface SavedContact {
  id: string;
  name: string;
  phone: string;
  email: string;
  college: string;
  location: string;
  role: string;
  conference: string;
  linkedin?: string;
  orcid?: string;
  scholar?: string;
  notes: string;
  savedAt: string;
}

export const CONFERENCE_META = {
  name: 'PHOTONICS 2026',
  dates: '9–13 Dec 2026',
  venue: 'Convention Center, IIT Hyderabad',
  city: 'Kandi, Sangareddy, Hyderabad',
};

/** Last day of the conference, used to tell a normal stay from an extended one. */
export const CONFERENCE_END_DATE = '13 Dec 2026';

export const DAY_LABELS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'Day 0 · Wed, 9 Dec (Pre-conf)',
  1: 'Day 1 · Thu, 10 Dec',
  2: 'Day 2 · Fri, 11 Dec',
  3: 'Day 3 · Sat, 12 Dec',
  4: 'Day 4 · Sun, 13 Dec',
};

/** Where a guest is in their stay: not arrived yet, in the room, or left. */
export const stayPhase = (st: StayAssignment): 'Not arrived' | 'Checked in' | 'Checked out' =>
  st.checkedOut ? 'Checked out' : st.status === 'Checked in' || st.status === 'Ending soon' ? 'Checked in' : 'Not arrived';

export const STAY_PAYMENT_CONTACT = {
  name: 'Prof. Aneesh Sobhanan (Accommodation & Finance)',
  phone: '+91 98400 55112',
  upi: 'photonics2026.iith@okicici',
};

export const isAcademicEmail = (email: string): boolean => {
  const domain = email.trim().toLowerCase().split('@')[1] ?? '';
  return domain.endsWith('.edu') || domain.endsWith('.in') || domain.includes('.edu.');
};

export const MY_PROFILE = {
  name: 'Asha Raman',
  phone: '+91 98401 23456',
  email: 'asha.raman@gmail.com',
  college: 'IIT Madras',
  location: 'Chennai, India',
  role: 'PhD Scholar · Biophotonics',
  linkedin: 'linkedin.com/in/asha-raman-oct',
  orcid: '0000-0002-1825-0097',
  scholar: 'scholar.google.com/citations?user=asha-oct',
  researchFocus: 'Full-Field OCT, Bessel beam shaping & optical imaging',
};

export const ALL_SESSIONS: ConferenceSession[] = [
  // DAY 0 — Wed, 9 Dec 2026
  {
    id: 'd0-reg',
    indexLabel: 'D0 · REG',
    day: 0,
    start: '08:00',
    end: '09:00',
    title: 'Registration opens',
    venue: 'Convention Center Foyer',
    track: 'Registration',
    category: 'break',
    accentColor: '#64748b',
    summary: 'Badge & kit collection opens 08:00 onwards at the IIT Hyderabad Convention Center.',
  },
  {
    id: 'd0-ina',
    indexLabel: 'D0 · INA',
    day: 0,
    start: '09:00',
    end: '10:00',
    title: 'Inauguration Ceremony',
    venue: 'Auditorium 1 (Main)',
    track: 'Ceremony',
    category: 'special',
    accentColor: '#9f1239',
    summary: 'Official inauguration of PHOTONICS 2026 at IIT Hyderabad.',
  },
  {
    id: 'd0-pln',
    indexLabel: 'D0 · PLN',
    day: 0,
    start: '10:00',
    end: '11:00',
    title: 'From Nonlinear Optics to High-Intensity Laser Physics',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary (Nobel Laureate)',
    speaker: 'Prof. Donna Strickland · University of Waterloo, Canada',
    speakerEmail: 'dstrickland.plenary@uwaterloo.ca',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'Chairs: Prof. B S Murty (Director, IIT Hyderabad) & Prof. Ajoy Ghatak (Honorary Professor, IIT Delhi).',
  },
  {
    id: 'd0-tua-1',
    indexLabel: 'D0 · TUA',
    day: 0,
    start: '11:30',
    end: '13:00',
    title: 'Integrated Quantum Photonics',
    venue: 'Auditorium 1 (Main)',
    track: 'Tutorial · R1',
    speaker: 'Prof. K. Thyagarajan · IIT Delhi',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Pre-conference tutorial on integrated quantum photonic circuits and waveguides.',
  },
  {
    id: 'd0-tua-2',
    indexLabel: 'D0 · TUA',
    day: 0,
    start: '11:30',
    end: '13:00',
    title: 'Specialty Optical Fibers: Linear & Nonlinear Domains',
    venue: 'Auditorium 2',
    track: 'Tutorial · R2',
    speaker: 'Prof. Bishnu Pal · Mahindra University',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Applications of specialty optical fibers across linear and nonlinear optical regimes.',
  },
  {
    id: 'd0-tub-1',
    indexLabel: 'D0 · TUB',
    day: 0,
    start: '14:00',
    end: '15:30',
    title: 'Semiconductor Quantum Well Devices in Photonics',
    venue: 'Auditorium 1 (Main)',
    track: 'Tutorial · R1',
    speaker: 'Prof. M. R. Shenoy · IIT Delhi',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'A perspective on semiconductor quantum well optoelectronic and photonic devices.',
  },
  {
    id: 'd0-tub-2',
    indexLabel: 'D0 · TUB',
    day: 0,
    start: '14:00',
    end: '15:30',
    title: 'Spin Photonics: Spatio-Temporal Symmetry & Duality',
    venue: 'Auditorium 2',
    track: 'Tutorial · R2',
    speaker: 'Prof. Subhasish Dutta Gupta · TIFR Hyderabad',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Brief overview of spin photonics, symmetry, and electromagnetic duality.',
  },
  {
    id: 'd0-jnt',
    indexLabel: 'D0 · JNT',
    day: 0,
    start: '17:30',
    end: '18:30',
    title: 'Polarization of Light, Entanglement & Bell’s Inequality',
    venue: 'Auditorium 1 (Main)',
    track: 'Joint Lecture',
    speaker: 'Prof. Ajoy Ghatak · IIT Delhi',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'Joint lecture exploring polarization, quantum entanglement, and Bell’s inequality.',
  },
  {
    id: 'd0-din',
    indexLabel: 'D0 · DIN',
    day: 0,
    start: '19:00',
    end: '20:30',
    title: 'Welcome Dinner',
    venue: 'Convention Center Dining Lawn',
    track: 'Special Event',
    category: 'special',
    accentColor: '#b06000',
    summary: 'Pre-conference welcome dinner for registered delegates and speakers.',
  },

  // DAY 1 — Thu, 10 Dec 2026
  {
    id: 'd1-reg',
    indexLabel: 'D1 · REG',
    day: 1,
    start: '08:00',
    end: '09:30',
    title: 'Registration (08:00 onwards)',
    venue: 'Convention Center Foyer',
    track: 'Registration',
    category: 'break',
    accentColor: '#64748b',
    summary: 'Delegate check-in and ID card collection.',
  },
  {
    id: 'd1-pln',
    indexLabel: 'D1 · PLN',
    day: 1,
    start: '09:30',
    end: '10:30',
    title: 'Advances in ultrafast solid-state lasers',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary Lecture',
    speaker: 'Prof. Ursula Keller · ETH Zürich',
    speakerEmail: 'keller.ultrafast@ethz.ch',
    category: 'keynote',
    accentColor: '#0b3a4b',
    isOngoing: true,
    summary: 'Plenary lecture on ultrafast solid-state laser physics and applications.',
  },
  {
    id: 'd1-tb1',
    indexLabel: 'D1 · TB1',
    day: 1,
    start: '10:30',
    end: '11:00',
    title: 'Tea Break · Technical Exhibition Open',
    venue: 'Exhibition Area',
    category: 'break',
    accentColor: '#b06000',
    summary: 'Morning tea break alongside the opening of the Technical Exhibition.',
  },
  {
    id: 'd1-s01',
    indexLabel: 'D1 · S01',
    day: 1,
    start: '11:00',
    end: '13:00',
    title: 'S01 · Fiber & Guided-Wave Photonics I',
    venue: 'Auditorium 1 (Main)',
    track: 'Track R1 · Invited + Oral',
    speaker: 'Prof. Philippe Grelu (Bourgogne) · Prof. Anurag Sharma (IITD)',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Invited talks by Prof. Philippe Grelu & Prof. Anurag Sharma, plus Oral Papers 224, 262, 1066, 121.',
  },
  {
    id: 'd1-s02',
    indexLabel: 'D1 · S02',
    day: 1,
    start: '11:00',
    end: '13:00',
    title: 'S02 · Quantum Photonics & Technologies I',
    venue: 'Auditorium 2',
    track: 'Track R2 · Invited + Oral',
    speaker: 'Prof. Nadia Belabas (Paris-Saclay) · Prof. Anil Prabhakar (IITM)',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Invited talks by Prof. Nadia Belabas & Prof. Anil Prabhakar, plus Oral Papers 106, 197, 238, 301.',
  },
  {
    id: 'd1-s03',
    indexLabel: 'D1 · S03',
    day: 1,
    start: '11:00',
    end: '13:00',
    title: 'S03 · Optoelectronic Devices I',
    venue: 'Seminar Room 2',
    track: 'Track R3 · Invited + Oral',
    speaker: 'Prof. Ishii Satoshi (NIMS) · Prof. Hikaru Saito (Kyushu)',
    category: 'talk',
    accentColor: '#137333',
    summary: 'Invited talks by Prof. Ishii Satoshi & Prof. Hikaru Saito, plus Oral Papers 361, 231, 538.',
  },
  {
    id: 'd1-s04',
    indexLabel: 'D1 · S04',
    day: 1,
    start: '11:00',
    end: '13:00',
    title: 'S04 · Singular Optics & Structured Beams I',
    venue: 'Seminar Room 1',
    track: 'Track R4 · Invited + Oral',
    speaker: 'Prof. Nirmal K. Viswanathan (UoH) · Prof. Takashige Omatsu',
    category: 'talk',
    accentColor: '#7c3aed',
    summary: 'Invited talks by Prof. Nirmal K. Viswanathan & Prof. Takashige Omatsu, plus Oral Papers 330, 340, 625, 671.',
  },
  {
    id: 'd1-s05',
    indexLabel: 'D1 · S05',
    day: 1,
    start: '11:00',
    end: '13:00',
    title: 'S05 · Lasers & Nonlinear Optics I',
    venue: 'Seminar Room 5',
    track: 'Track R5 · Invited + Oral',
    speaker: 'Prof. Majid Ebrahim-Zadeh · Prof. Ravi Pant (IISER TVM)',
    category: 'talk',
    accentColor: '#b06000',
    summary: 'Invited talks by Prof. Majid Ebrahim-Zadeh & Prof. Ravi Pant, plus Oral Papers 428, 447, 744, 233.',
  },
  {
    id: 'd1-s06',
    indexLabel: 'D1 · S06',
    day: 1,
    start: '11:00',
    end: '13:00',
    title: 'S06 · Laser Technologies I',
    venue: 'Seminar Room 6',
    track: 'Track R6 · Invited + Oral',
    speaker: 'Dr. Douglas Dykaar (DifTek) · Prof. V. R. Supradeepa (IISc)',
    category: 'talk',
    accentColor: '#0b3a4b',
    summary: 'Invited talks by Dr. Douglas Dykaar & Prof. V. R. Supradeepa, plus Oral Papers 82, 97, 296, 703.',
  },
  {
    id: 'd1-pos',
    indexLabel: 'D1 · POS',
    day: 1,
    start: '13:30',
    end: '15:00',
    title: 'Student Poster Session — Phase I',
    venue: 'Poster Hall',
    track: 'Posters & Exhibition',
    category: 'poster',
    accentColor: '#64748b',
    summary: 'Student Poster Session Phase I with Technical Exhibition open in parallel.',
  },
  {
    id: 'd1-s13',
    indexLabel: 'D1 · S13',
    day: 1,
    start: '17:00',
    end: '18:30',
    title: 'S13 · Biophotonics I',
    venue: 'Auditorium 1 (Main)',
    track: 'Evening · R1',
    speaker: 'Prof. Senthil Murugan (Southampton) · Prof. Basudev Roy (IITM)',
    category: 'talk',
    accentColor: '#137333',
    summary: 'Invited talks by Prof. Senthil Murugan & Prof. Basudev Roy, plus Oral Papers 662 & 173.',
  },
  {
    id: 'd1-s18',
    indexLabel: 'D1 · S18',
    day: 1,
    start: '17:00',
    end: '18:30',
    title: 'S18 · AI for Photonics & Neuromorphic Computing',
    venue: 'Seminar Room 6',
    track: 'Evening · R6',
    speaker: 'Prof. Daniel Brunner (FEMTO-ST) · Prof. Vishwa Pal (IIT Ropar)',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Invited talks by Prof. Daniel Brunner & Prof. Vishwa Pal, plus Oral Papers 331 & 396.',
  },
  {
    id: 'd1-evn',
    indexLabel: 'D1 · EVN',
    day: 1,
    start: '19:00',
    end: '21:30',
    title: 'Cultural Event & Conference Dinner',
    venue: 'Convention Center',
    track: 'Special Event',
    category: 'special',
    accentColor: '#9f1239',
    summary: '19:00–20:00 Cultural Event followed by 20:00–21:30 Conference Dinner.',
  },

  // DAY 2 — Fri, 11 Dec 2026
  {
    id: 'd2-pln',
    indexLabel: 'D2 · PLN',
    day: 2,
    start: '09:30',
    end: '10:30',
    title: 'Semiconductor Nanostructures for Optoelectronics',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary Lecture',
    speaker: 'Prof. Chennupati Jagadish · ANU Canberra',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'Plenary lecture on semiconductor nanostructures for next-generation optoelectronics.',
  },
  {
    id: 'd2-pos',
    indexLabel: 'D2 · POS',
    day: 2,
    start: '13:30',
    end: '15:00',
    title: 'Student Poster Session — Phase II',
    venue: 'Poster Hall',
    track: 'Posters & Exhibition',
    category: 'poster',
    accentColor: '#64748b',
    summary: 'Student Poster Session Phase II with Technical Exhibition open in parallel.',
  },
  {
    id: 'd2-se1',
    indexLabel: 'D2 · SE1',
    day: 2,
    start: '15:00',
    end: '15:45',
    title: 'SheShines · Women in Optics',
    venue: 'Auditorium 1 (Main)',
    track: 'Special Event',
    speaker: 'Chair: Prof. Donna Strickland',
    category: 'special',
    accentColor: '#9f1239',
    summary: 'Panel and networking session celebrating women in optics and photonics.',
  },
  {
    id: 'd2-ind',
    indexLabel: 'D2 · IND',
    day: 2,
    start: '15:00',
    end: '15:45',
    title: 'Industry Academia Connect',
    venue: 'Auditorium 2',
    track: 'Industry Focus',
    category: 'special',
    accentColor: '#1a73e8',
    summary: 'Industry-academia collaboration showcase alongside AOC Testbed: From Lab to Field.',
  },
  {
    id: 'd2-gal',
    indexLabel: 'D2 · GAL',
    day: 2,
    start: '19:00',
    end: '21:30',
    title: 'Gala Dinner',
    venue: 'Convention Center Lawn',
    track: 'Special Event',
    category: 'special',
    accentColor: '#b06000',
    summary: 'PHOTONICS 2026 Gala Dinner.',
  },

  // DAY 3 — Sat, 12 Dec 2026
  {
    id: 'd3-s31',
    indexLabel: 'D3 · S31',
    day: 3,
    start: '09:30',
    end: '11:00',
    title: 'S31 · Laser Technologies III',
    venue: 'Auditorium 1 (Main)',
    track: 'Track R1',
    speaker: 'Prof. Pavel Peterka (UFE Prague) · Prof. Eric Cormier (Bordeaux)',
    category: 'talk',
    accentColor: '#0b3a4b',
    summary: 'Morning Session I on laser technologies and high-power fiber sources.',
  },
  {
    id: 'd3-pos',
    indexLabel: 'D3 · POS',
    day: 3,
    start: '14:00',
    end: '15:30',
    title: 'Student Poster Session — Phase III',
    venue: 'Poster Hall',
    track: 'Posters & Exhibition',
    category: 'poster',
    accentColor: '#64748b',
    summary: 'Student Poster Session Phase III with Technical Exhibition open in parallel.',
  },
  {
    id: 'd3-nob',
    indexLabel: 'D3 · NOB',
    day: 3,
    start: '15:30',
    end: '16:30',
    title: 'Plenary Talk (Nobel Laureate) — Online',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary · Online',
    speaker: "Prof. Anne L'Huillier · Lund University, Sweden",
    category: 'keynote',
    accentColor: '#1a73e8',
    summary: 'Nobel Laureate plenary lecture delivered online from Lund University.',
  },
  {
    id: 'd3-din',
    indexLabel: 'D3 · DIN',
    day: 3,
    start: '19:30',
    end: '21:00',
    title: 'Conference Dinner',
    venue: 'Convention Center',
    track: 'Special Event',
    category: 'special',
    accentColor: '#9f1239',
    summary: 'Evening networking & conference dinner.',
  },

  // DAY 4 — Sun, 13 Dec 2026
  {
    id: 'd4-key',
    indexLabel: 'D4 · KEY',
    day: 4,
    start: '09:30',
    end: '10:15',
    title: 'Thematic Symposium · 8 Parallel Keynotes (S49–S56)',
    venue: 'Auditorium 1 & Rooms R1–R8',
    track: 'Thematic Symposium',
    speaker: 'Prof. Venugopal Achanta · Prof. Shriganesh Prabhu · Dr. Shovan K. Majumder',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: '8-parallel thematic symposium across Quantum Photonics, Nanophotonics, Biophotonics, Ultrafast, Guided-Wave, Imaging/AR/VR, Space & Defence, and Silicon Photonics.',
  },
  {
    id: 'd4-phd',
    indexLabel: 'D4 · ASK',
    day: 4,
    start: '11:30',
    end: '12:00',
    title: 'PhD Clinic & Research Lounge',
    venue: 'Rooms R1–R8',
    track: 'Doctoral Mentoring',
    category: 'special',
    accentColor: '#137333',
    summary: 'Dedicated platform for doctoral students to discuss research challenges and receive expert feedback.',
  },
  {
    id: 'd4-flt',
    indexLabel: 'D4 · FLT',
    day: 4,
    start: '12:00',
    end: '12:30',
    title: 'Student Flash Talks (6 × 3 mins per track)',
    venue: 'Rooms R1–R8',
    track: 'Flash Talks',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Rapid 3-minute student flash presentations across all 8 symposium tracks.',
  },
  {
    id: 'd4-pos',
    indexLabel: 'D4 · POS',
    day: 4,
    start: '14:00',
    end: '15:30',
    title: 'Student Poster Session — Phase IV',
    venue: 'Poster Hall',
    track: 'Posters',
    category: 'poster',
    accentColor: '#64748b',
    summary: 'Final Student Poster Session Phase IV.',
  },
  {
    id: 'd4-end',
    indexLabel: 'D4 · END',
    day: 4,
    start: '16:00',
    end: '17:00',
    title: 'Closing Ceremony & Award Distribution',
    venue: 'Auditorium 1 (Main)',
    track: 'Ceremony',
    category: 'special',
    accentColor: '#9f1239',
    summary: 'Best paper/poster awards and closing remarks for PHOTONICS 2026.',
  },
];

export const DAY_1_SESSIONS: ConferenceSession[] = ALL_SESSIONS;

export const INITIAL_POSTERS: PosterItem[] = [
  // Biophotonics (5)
  {
    id: 'p-15',
    board: 'Paper ID: 15 (Phase I)',
    time: 'Thu 10 Dec · 13:30–15:00',
    title: 'Speckle Reduction in Swept-Source Full-Field OCT',
    presenter: 'Asha Raman',
    email: 'asha.raman@gmail.com',
    phone: '+91 98401 23456',
    college: 'IIT Madras',
    track: 'Biophotonics',
  },
  {
    id: 'p-21',
    board: 'Paper ID: 21 (Phase I)',
    time: 'Thu 10 Dec · 13:30–15:00',
    title: 'Label-Free Raman Microspectroscopy for Early Cancer Margins',
    presenter: 'Dr. Kavitha Sundaram',
    email: 'kavitha.s@iisc.ac.in',
    phone: '+91 98450 31024',
    college: 'IISc Bengaluru',
    track: 'Biophotonics',
  },
  {
    id: 'p-28',
    board: 'Paper ID: 28 (Phase II)',
    time: 'Fri 11 Dec · 13:30–15:00',
    title: 'Portable Smartphone Fluorescence Reader for Dengue Diagnostics',
    presenter: 'Harshini Reddy',
    email: 'harshini.r@iith.ac.in',
    phone: '+91 97012 44810',
    college: 'IIT Hyderabad',
    track: 'Biophotonics',
  },
  {
    id: 'p-34',
    board: 'Paper ID: 34 (Phase II)',
    time: 'Fri 11 Dec · 13:30–15:00',
    title: 'Photoacoustic Imaging of Microvascular Oxygenation in Tissue Phantoms',
    presenter: 'Nikhil Chatterjee',
    email: 'nikhil.c@iitkgp.ac.in',
    phone: '+91 98300 77421',
    college: 'IIT Kharagpur',
    track: 'Biophotonics',
  },
  {
    id: 'p-42',
    board: 'Paper ID: 42 (Phase III)',
    time: 'Sat 12 Dec · 13:30–15:00',
    title: 'Adaptive Optics Two-Photon Microscopy for Deep Cortical Imaging',
    presenter: 'Meghana Deshmukh',
    email: 'meghana.d@iitb.ac.in',
    phone: '+91 98201 66213',
    college: 'IIT Bombay',
    track: 'Biophotonics',
  },

  // Fiber Optics (5)
  {
    id: 'p-18',
    board: 'Paper ID: 18 (Phase I)',
    time: 'Thu 10 Dec · 13:30–15:00',
    title: 'Femtosecond Fiber Bragg Gratings for Cryogenic Sensing',
    presenter: 'Karthik Rao',
    email: 'karthik.rao.vit@gmail.com',
    phone: '+91 94430 88215',
    college: 'IIT Hyderabad',
    track: 'Fiber Optics',
  },
  {
    id: 'p-49',
    board: 'Paper ID: 49 (Phase I)',
    time: 'Thu 10 Dec · 13:30–15:00',
    title: 'Hollow-Core Anti-Resonant Fiber for Low-Latency Telecom Links',
    presenter: 'Siddharth Iyer',
    email: 'siddharth.iyer@iitd.ac.in',
    phone: '+91 98110 55234',
    college: 'IIT Delhi',
    track: 'Fiber Optics',
  },
  {
    id: 'p-53',
    board: 'Paper ID: 53 (Phase II)',
    time: 'Fri 11 Dec · 13:30–15:00',
    title: 'Distributed Acoustic Sensing Along Railway Tracks via Single-Mode Fiber',
    presenter: 'Divya Krishnan',
    email: 'divya.k@nitc.ac.in',
    phone: '+91 94471 19032',
    college: 'NIT Calicut',
    track: 'Fiber Optics',
  },
  {
    id: 'p-57',
    board: 'Paper ID: 57 (Phase III)',
    time: 'Sat 12 Dec · 13:30–15:00',
    title: 'Erbium-Doped Multicore Fiber Amplifiers for Space-Division Multiplexing',
    presenter: 'Arjun Malhotra',
    email: 'arjun.m@iitk.ac.in',
    phone: '+91 99350 71209',
    college: 'IIT Kanpur',
    track: 'Fiber Optics',
  },
  {
    id: 'p-61',
    board: 'Paper ID: 61 (Phase IV)',
    time: 'Sun 13 Dec · 14:00–15:30',
    title: 'Photonic Crystal Fiber Biosensor for Trace Heavy-Metal Detection',
    presenter: 'Tanvi Joshi',
    email: 'tanvi.joshi@bits-pilani.ac.in',
    phone: '+91 98290 61487',
    college: 'BITS Pilani',
    track: 'Fiber Optics',
  },

  // Nanophotonics (5)
  {
    id: 'p-104',
    board: 'Paper ID: 104 (Phase IV)',
    time: 'Sun 13 Dec · 14:00–15:30',
    title: 'Metasurface Beam Shapers for Mid-IR Spectroscopy',
    presenter: 'Sneha Kulkarni',
    email: 'sneha.kulkarni@iisc.ac.in',
    phone: '+91 99001 44521',
    college: 'IISc Bengaluru',
    track: 'Nanophotonics',
  },
  {
    id: 'p-108',
    board: 'Paper ID: 108 (Phase I)',
    time: 'Thu 10 Dec · 13:30–15:00',
    title: 'All-Dielectric Silicon Metagratings for Wide-Angle LiDAR Steering',
    presenter: 'Pranav Sharma',
    email: 'pranav.s@iitm.ac.in',
    phone: '+91 98409 88721',
    college: 'IIT Madras',
    track: 'Nanophotonics',
  },
  {
    id: 'p-112',
    board: 'Paper ID: 112 (Phase II)',
    time: 'Fri 11 Dec · 13:30–15:00',
    title: 'Plasmonic Nanoantenna Arrays for Enhanced Perovskite Solar Absorption',
    presenter: 'Anjali Menon',
    email: 'anjali.m@cusat.ac.in',
    phone: '+91 94460 22318',
    college: 'CUSAT Kochi',
    track: 'Nanophotonics',
  },
  {
    id: 'p-116',
    board: 'Paper ID: 116 (Phase III)',
    time: 'Sat 12 Dec · 13:30–15:00',
    title: 'Bound States in the Continuum for Ultra-High-Q Thermal Emitters',
    presenter: 'Rohit Sen',
    email: 'rohit.sen@tifr.res.in',
    phone: '+91 98204 51092',
    college: 'TIFR Mumbai',
    track: 'Nanophotonics',
  },
  {
    id: 'p-120',
    board: 'Paper ID: 120 (Phase IV)',
    time: 'Sun 13 Dec · 14:00–15:30',
    title: 'Chiral Metasurfaces for Enantioselective Optical Sensing',
    presenter: 'Pooja Verma',
    email: 'pooja.v@iitr.ac.in',
    phone: '+91 97601 38940',
    college: 'IIT Roorkee',
    track: 'Nanophotonics',
  },

  // Quantum Photonics (5)
  {
    id: 'p-141',
    board: 'Paper ID: 141 (Phase I)',
    time: 'Thu 10 Dec · 13:30–15:00',
    title: 'On-Chip Silicon Nitride Ring Resonators for Entangled Photon Pairs',
    presenter: 'Aditya Banerjee',
    email: 'aditya.b@rri.res.in',
    phone: '+91 98455 77102',
    college: 'RRI Bengaluru',
    track: 'Quantum Photonics',
  },
  {
    id: 'p-145',
    board: 'Paper ID: 145 (Phase II)',
    time: 'Fri 11 Dec · 13:30–15:00',
    title: 'Integrated Single-Photon Avalanche Diodes for Handheld QKD Receivers',
    presenter: 'Shruti Patel',
    email: 'shruti.patel@iitgn.ac.in',
    phone: '+91 98250 11294',
    college: 'IIT Gandhinagar',
    track: 'Quantum Photonics',
  },
  {
    id: 'p-149',
    board: 'Paper ID: 149 (Phase II)',
    time: 'Fri 11 Dec · 13:30–15:00',
    title: 'Polarization-Encoded Quantum Key Distribution Over 80 km Deployed Fiber',
    presenter: 'Vivek Nambiar',
    email: 'vivek.n@iiserpune.ac.in',
    phone: '+91 98220 45619',
    college: 'IISER Pune',
    track: 'Quantum Photonics',
  },
  {
    id: 'p-153',
    board: 'Paper ID: 153 (Phase III)',
    time: 'Sat 12 Dec · 13:30–15:00',
    title: 'Hong-Ou-Mandel Interference in Laser-Written Borosilicate Waveguides',
    presenter: 'Neha Gupta',
    email: 'neha.gupta@iitb.ac.in',
    phone: '+91 98670 33018',
    college: 'IIT Bombay',
    track: 'Quantum Photonics',
  },
  {
    id: 'p-157',
    board: 'Paper ID: 157 (Phase IV)',
    time: 'Sun 13 Dec · 14:00–15:30',
    title: 'Deterministic Single-Photon Emission from Strained WSe2 Monolayers',
    presenter: 'Manav Kapoor',
    email: 'manav.k@iith.ac.in',
    phone: '+91 96180 99214',
    college: 'IIT Hyderabad',
    track: 'Quantum Photonics',
  },

  // Ultrafast Lasers (5)
  {
    id: 'p-171',
    board: 'Paper ID: 171 (Phase I)',
    time: 'Thu 10 Dec · 13:30–15:00',
    title: 'Sub-20 fs Mode-Locked Ytterbium Fiber Oscillator with Saturable Absorber',
    presenter: 'Raghav Subramanian',
    email: 'raghav.s@iitm.ac.in',
    phone: '+91 98402 61209',
    college: 'IIT Madras',
    track: 'Ultrafast Lasers',
  },
  {
    id: 'p-175',
    board: 'Paper ID: 175 (Phase II)',
    time: 'Fri 11 Dec · 13:30–15:00',
    title: 'High-Harmonic Generation in Gas-Filled Hollow Capillaries at 100 kHz',
    presenter: 'Ishita Dasgupta',
    email: 'ishita.d@iiserkol.ac.in',
    phone: '+91 98310 55420',
    college: 'IISER Kolkata',
    track: 'Ultrafast Lasers',
  },
  {
    id: 'p-179',
    board: 'Paper ID: 179 (Phase III)',
    time: 'Sat 12 Dec · 13:30–15:00',
    title: 'Terahertz Pulse Generation via Two-Color Femtosecond Filamentation',
    presenter: 'Suresh Babu',
    email: 'suresh.b@nitt.edu',
    phone: '+91 94431 70981',
    college: 'NIT Tiruchirappalli',
    track: 'Ultrafast Lasers',
  },
  {
    id: 'p-183',
    board: 'Paper ID: 183 (Phase III)',
    time: 'Sat 12 Dec · 13:30–15:00',
    title: 'Attosecond Transient Absorption of Charge Transfer in Transition Metal Oxides',
    presenter: 'Rhea Sengupta',
    email: 'rhea.s@iisertvm.ac.in',
    phone: '+91 94950 28413',
    college: 'IISER Thiruvananthapuram',
    track: 'Ultrafast Lasers',
  },
  {
    id: 'p-187',
    board: 'Paper ID: 187 (Phase IV)',
    time: 'Sun 13 Dec · 14:00–15:30',
    title: 'Compact Supercontinuum Source Spanning 450–2400 nm in Chalcogenide Fiber',
    presenter: 'Deepak Yadav',
    email: 'deepak.y@nitk.edu.in',
    phone: '+91 98451 62084',
    college: 'NITK Surathkal',
    track: 'Ultrafast Lasers',
  },
];

export const INITIAL_VOLUNTEER_SHIFTS: VolunteerShift[] = [
  {
    id: 'vs-1',
    volunteer: 'Rohan Verma',
    time: '08:00–09:30',
    role: 'Registration Desk A · Badge & ID card issue',
    location: 'Convention Center Foyer',
    status: 'Completed',
  },
  {
    id: 'vs-2',
    volunteer: 'Rohan Verma',
    time: '09:30–11:00',
    role: 'Hall Usher · Prof. Ursula Keller Plenary',
    location: 'Auditorium 1 (Main)',
    status: 'Active now',
  },
  {
    id: 'vs-3',
    volunteer: 'Ananya Das',
    time: '13:30–15:00',
    role: 'Poster Phase I & Exhibition Support',
    location: 'Poster Hall / Exhibition Area',
    status: 'Active now',
  },
  {
    id: 'vs-4',
    volunteer: 'Meera Nair',
    time: '10:00–14:00',
    role: 'Guest House & Accommodation Desk',
    location: 'IITH Guest House Lobby',
    status: 'Active now',
  },
  {
    id: 'vs-5',
    volunteer: 'Vikram Menon',
    time: '08:30–12:30',
    role: 'ID Card Printing & Kit Distribution',
    location: 'Registration Counter B',
    status: 'Upcoming',
  },
];

export const INITIAL_VOLUNTEER_CHECKINS: VolunteerCheckIn[] = [
  { volunteer: 'Ananya Das', location: 'Poster Hall', updatedAt: '10:45' },
  { volunteer: 'Meera Nair', location: 'Guest House Lobby', updatedAt: '10:30' },
];

export const INITIAL_ROLE_INVITES: RoleInvite[] = [
  {
    id: 'inv-1',
    name: 'Rohan Verma',
    email: 'rohan.verma@iith.ac.in',
    role: 'volunteer',
    boothOrChannel: 'Volunteer Group',
    status: 'Accepted',
    inviteLink: '?invite=volunteer&email=rohan.verma@iith.ac.in',
    permissions: { programme: false, idCards: true, stays: true },
  },
  {
    id: 'inv-3',
    name: 'Ananya Das',
    email: 'ananya.das@iith.ac.in',
    role: 'volunteer',
    boothOrChannel: 'Poster Hall',
    status: 'Accepted',
    inviteLink: '?invite=volunteer&email=ananya.das@iith.ac.in',
    permissions: { programme: true, idCards: true, stays: false },
  },
  {
    id: 'inv-4',
    name: 'Meera Nair',
    email: 'meera.nair@iith.ac.in',
    role: 'volunteer',
    boothOrChannel: 'Guest House Lobby',
    status: 'Accepted',
    inviteLink: '?invite=volunteer&email=meera.nair@iith.ac.in',
    permissions: { programme: false, idCards: false, stays: true },
  },
  {
    id: 'inv-5',
    name: 'Vikram Menon',
    email: 'vikram.menon@iith.ac.in',
    role: 'volunteer',
    boothOrChannel: 'Transport Desk',
    status: 'Accepted',
    inviteLink: '?invite=volunteer&email=vikram.menon@iith.ac.in',
    permissions: { programme: false, idCards: false, stays: false },
  },
  {
    id: 'inv-2',
    email: 'optolab.exhibitor@gmail.com',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-14 (Exhibition Area)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=optolab.exhibitor@gmail.com',
    name: 'OptoLab',
    boothNumber: 'E-14',
    boothPos: { x: 62, y: 38 },
  },
  {
    id: 'inv-ex-01',
    email: 'sales@photonicindia.in',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-01 (Hall A)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=sales@photonicindia.in',
    name: 'Photonics India Systems',
    boothNumber: 'E-01',
    boothPos: { x: 16, y: 24 },
  },
  {
    id: 'inv-ex-02',
    email: 'info@thorlabs-demo.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-02 (Hall A)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=info@thorlabs-demo.example',
    name: 'ThorOptics Demo India',
    boothNumber: 'E-02',
    boothPos: { x: 32, y: 24 },
  },
  {
    id: 'inv-ex-03',
    email: 'contact@laserwave.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-03 (Hall A)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=contact@laserwave.example',
    name: 'LaserWave Instruments',
    boothNumber: 'E-03',
    boothPos: { x: 48, y: 24 },
  },
  {
    id: 'inv-ex-04',
    email: 'hello@fibercore-labs.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-04 (Hall A)',
    status: 'Invited',
    inviteLink: '?invite=exhibitor&email=hello@fibercore-labs.example',
    name: 'FiberCore Labs',
    boothNumber: 'E-04',
    boothPos: { x: 64, y: 24 },
  },
  {
    id: 'inv-ex-05',
    email: 'desk@nanospectra.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-05 (Hall A)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=desk@nanospectra.example',
    name: 'NanoSpectra Pvt Ltd',
    boothNumber: 'E-05',
    boothPos: { x: 80, y: 24 },
  },
  {
    id: 'inv-ex-06',
    email: 'team@quantumoptix.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-06 (Hall B)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=team@quantumoptix.example',
    name: 'QuantumOptix',
    boothNumber: 'E-06',
    boothPos: { x: 16, y: 52 },
  },
  {
    id: 'inv-ex-07',
    email: 'events@bioscan-tech.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-07 (Hall B)',
    status: 'Invited',
    inviteLink: '?invite=exhibitor&email=events@bioscan-tech.example',
    name: 'BioScan Imaging Tech',
    boothNumber: 'E-07',
    boothPos: { x: 32, y: 52 },
  },
  {
    id: 'inv-ex-08',
    email: 'support@cryophoton.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-08 (Hall B)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=support@cryophoton.example',
    name: 'CryoPhoton Solutions',
    boothNumber: 'E-08',
    boothPos: { x: 48, y: 52 },
  },
  {
    id: 'inv-ex-09',
    email: 'expo@femtopulse.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-09 (Hall B)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=expo@femtopulse.example',
    name: 'FemtoPulse Lasers',
    boothNumber: 'E-09',
    boothPos: { x: 64, y: 52 },
  },
  {
    id: 'inv-ex-10',
    email: 'india@terawave.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-10 (Hall B)',
    status: 'Invited',
    inviteLink: '?invite=exhibitor&email=india@terawave.example',
    name: 'TeraWave Optics',
    boothNumber: 'E-10',
    boothPos: { x: 80, y: 52 },
  },
  {
    id: 'inv-ex-11',
    email: 'connect@precisionmirror.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-11 (Hall C)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=connect@precisionmirror.example',
    name: 'Precision Mirror Works',
    boothNumber: 'E-11',
    boothPos: { x: 24, y: 74 },
  },
  {
    id: 'inv-ex-12',
    email: 'booth@spectrasense.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-12 (Hall C)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=booth@spectrasense.example',
    name: 'SpectraSense Analytics',
    boothNumber: 'E-12',
    boothPos: { x: 56, y: 74 },
  },
];

export const INITIAL_ATTENDEES: AttendeeRecord[] = [
  { id: 'att-1', passId: 'PH26-0187', name: 'Asha Raman', email: 'asha.raman@gmail.com', college: 'IIT Madras', tier: 'Full Delegate', checkedIn: true, idCardIssued: true },
  { id: 'att-2', passId: 'PH26-0012', name: 'Prof. Ursula Keller', email: 'keller.ultrafast@ethz.ch', college: 'ETH Zürich', tier: 'Plenary Speaker', checkedIn: true, idCardIssued: true },
  { id: 'att-3', passId: 'PH26-0214', name: 'Karthik Rao', email: 'karthik.rao.vit@gmail.com', college: 'IIT Hyderabad', tier: 'Student Presenter', checkedIn: false, idCardIssued: false },
  { id: 'att-4', passId: 'PH26-0245', name: 'Priya Nair', email: 'priya.nair@gmail.com', college: 'NIT Calicut', tier: 'Student Presenter', checkedIn: false, idCardIssued: false },
  { id: 'att-5', passId: 'PH26-0301', name: 'Dr. Kavitha Sundaram', email: 'kavitha.s@iisc.ac.in', college: 'IISc Bengaluru', tier: 'Faculty Delegate', checkedIn: true, idCardIssued: true },
  { id: 'att-6', passId: 'PH26-0308', name: 'Siddharth Iyer', email: 'siddharth.iyer@iitd.ac.in', college: 'IIT Delhi', tier: 'Student Presenter', checkedIn: true, idCardIssued: false },
  { id: 'att-7', passId: 'PH26-0315', name: 'Sneha Kulkarni', email: 'sneha.kulkarni@iisc.ac.in', college: 'IISc Bengaluru', tier: 'Student Presenter', checkedIn: true, idCardIssued: true },
  { id: 'att-8', passId: 'PH26-0322', name: 'Aditya Banerjee', email: 'aditya.b@rri.res.in', college: 'RRI Bengaluru', tier: 'Full Delegate', checkedIn: false, idCardIssued: false },
  { id: 'att-9', passId: 'PH26-0329', name: 'Raghav Subramanian', email: 'raghav.s@iitm.ac.in', college: 'IIT Madras', tier: 'Student Presenter', checkedIn: true, idCardIssued: true },
  { id: 'att-10', passId: 'PH26-0334', name: 'Ishita Dasgupta', email: 'ishita.d@iiserkol.ac.in', college: 'IISER Kolkata', tier: 'Student Presenter', checkedIn: false, idCardIssued: false },
  { id: 'att-11', passId: 'PH26-0341', name: 'Nikhil Chatterjee', email: 'nikhil.c@iitkgp.ac.in', college: 'IIT Kharagpur', tier: 'Full Delegate', checkedIn: true, idCardIssued: true },
  { id: 'att-12', passId: 'PH26-0348', name: 'Tanvi Joshi', email: 'tanvi.joshi@bits-pilani.ac.in', college: 'BITS Pilani', tier: 'Student Presenter', checkedIn: false, idCardIssued: false },
  { id: 'att-13', passId: 'PH26-0355', name: 'Vivek Nambiar', email: 'vivek.n@iiserpune.ac.in', college: 'IISER Pune', tier: 'Full Delegate', checkedIn: true, idCardIssued: false },
  { id: 'att-14', passId: 'PH26-0362', name: 'Meghana Deshmukh', email: 'meghana.d@iitb.ac.in', college: 'IIT Bombay', tier: 'Student Presenter', checkedIn: false, idCardIssued: false },
  { id: 'att-15', passId: 'PH26-0370', name: 'Suresh Babu', email: 'suresh.b@nitt.edu', college: 'NIT Tiruchirappalli', tier: 'Faculty Delegate', checkedIn: true, idCardIssued: true },
];

export const INITIAL_STAYS: StayAssignment[] = [
  { id: 'st-1', attendeeName: 'Asha Raman', attendeeEmail: 'asha.raman@gmail.com', venue: 'IITH Guest House (Kandi)', room: 'Room 204', checkIn: '9 Dec 2026', checkOut: '13 Dec 2026', nights: 4, status: 'Ending soon' },
  { id: 'st-2', attendeeName: 'Prof. Ursula Keller', attendeeEmail: 'keller.ultrafast@ethz.ch', venue: 'IITH Executive Guest Suite', room: 'Suite 102', checkIn: '9 Dec 2026', checkOut: '14 Dec 2026', nights: 5, status: 'Checked in' },
  { id: 'st-3', attendeeName: 'Karthik Rao', attendeeEmail: 'karthik.rao.vit@gmail.com', venue: 'IITH Hostel Block B', room: 'Unassigned', checkIn: '10 Dec 2026', checkOut: '13 Dec 2026', nights: 3, status: 'Unmapped' },
  { id: 'st-4', attendeeName: 'Dr. Kavitha Sundaram', attendeeEmail: 'kavitha.s@iisc.ac.in', venue: 'IITH Guest House (Kandi)', room: 'Room 108', checkIn: '9 Dec 2026', checkOut: '13 Dec 2026', nights: 4, status: 'Checked in' },
  { id: 'st-5', attendeeName: 'Siddharth Iyer', attendeeEmail: 'siddharth.iyer@iitd.ac.in', venue: 'IITH Hostel Block A', room: 'A-312', checkIn: '9 Dec 2026', checkOut: '12 Dec 2026', nights: 3, status: 'Ending soon' },
  { id: 'st-6', attendeeName: 'Sneha Kulkarni', attendeeEmail: 'sneha.kulkarni@iisc.ac.in', venue: 'IITH Guest House (Kandi)', room: 'Room 210', checkIn: '10 Dec 2026', checkOut: '14 Dec 2026', nights: 4, status: 'Checked in' },
  { id: 'st-7', attendeeName: 'Aditya Banerjee', attendeeEmail: 'aditya.b@rri.res.in', venue: 'Kandi Residency Hotel', room: 'Room 405', checkIn: '10 Dec 2026', checkOut: '13 Dec 2026', nights: 3, status: 'Assigned' },
  { id: 'st-8', attendeeName: 'Raghav Subramanian', attendeeEmail: 'raghav.s@iitm.ac.in', venue: 'IITH Hostel Block B', room: 'B-114', checkIn: '9 Dec 2026', checkOut: '13 Dec 2026', nights: 4, status: 'Checked in' },
  { id: 'st-9', attendeeName: 'Ishita Dasgupta', attendeeEmail: 'ishita.d@iiserkol.ac.in', venue: 'Kandi Residency Hotel', room: 'Unassigned', checkIn: '10 Dec 2026', checkOut: '13 Dec 2026', nights: 3, status: 'Unmapped' },
  { id: 'st-10', attendeeName: 'Nikhil Chatterjee', attendeeEmail: 'nikhil.c@iitkgp.ac.in', venue: 'IITH Guest House (Kandi)', room: 'Room 115', checkIn: '9 Dec 2026', checkOut: '13 Dec 2026', nights: 4, status: 'Checked in' },
  { id: 'st-11', attendeeName: 'Tanvi Joshi', attendeeEmail: 'tanvi.joshi@bits-pilani.ac.in', venue: 'IITH Hostel Block C', room: 'C-208', checkIn: '11 Dec 2026', checkOut: '14 Dec 2026', nights: 3, status: 'Assigned' },
  { id: 'st-12', attendeeName: 'Vivek Nambiar', attendeeEmail: 'vivek.n@iiserpune.ac.in', venue: 'Kandi Residency Hotel', room: 'Room 302', checkIn: '9 Dec 2026', checkOut: '13 Dec 2026', nights: 4, status: 'Checked in' },
  { id: 'st-13', attendeeName: 'Meghana Deshmukh', attendeeEmail: 'meghana.d@iitb.ac.in', venue: 'IITH Hostel Block C', room: 'C-119', checkIn: '10 Dec 2026', checkOut: '13 Dec 2026', nights: 3, status: 'Assigned' },
  { id: 'st-14', attendeeName: 'Suresh Babu', attendeeEmail: 'suresh.b@nitt.edu', venue: 'IITH Executive Guest Suite', room: 'Suite 201', checkIn: '9 Dec 2026', checkOut: '14 Dec 2026', nights: 5, status: 'Checked in' },
  { id: 'st-15', attendeeName: 'Priya Nair', attendeeEmail: 'priya.nair@gmail.com', venue: 'IITH Hostel Block A', room: 'Unassigned', checkIn: '10 Dec 2026', checkOut: '13 Dec 2026', nights: 3, status: 'Unmapped' },
];

export const INITIAL_DISCORD_MESSAGES: DiscordMessage[] = [
  {
    id: 'dm-1',
    channel: 'check-in-desk',
    author: 'Rohan Verma',
    role: 'Team Lead',
    text: 'Convention Center Foyer has 410/550 delegates checked in. Extra lanyards requested.',
    time: '09:15',
  },
  {
    id: 'dm-1b',
    channel: 'check-in-desk',
    author: 'Organiser Desk',
    role: 'Organiser',
    text: '@Rohan Verma Check Karthik Rao (PH26-0214) — marked present at gate, still needs ID card issued at Desk A.',
    time: '09:20',
  },
  {
    id: 'dm-1c',
    channel: 'check-in-desk',
    author: 'Vikram Menon',
    role: 'Volunteer',
    text: 'Fresh batch of 50 student presenter ID badges just arrived at Registration Counter B.',
    time: '09:28',
  },
  {
    id: 'dm-2',
    channel: 'hall-auditorium-1',
    author: 'Ananya Das',
    role: 'Volunteer',
    text: 'Prof. Ursula Keller mic & slides verified in Auditorium 1 (Main).',
    time: '09:25',
  },
  {
    id: 'dm-2b',
    channel: 'hall-auditorium-1',
    author: 'Organiser Desk',
    role: 'Organiser',
    text: '@Rohan Verma Please confirm backup lapel mic battery in Auditorium 1 before 09:30.',
    time: '09:27',
  },
  {
    id: 'dm-3',
    channel: 'accommodation-desk',
    author: 'Organiser Desk',
    role: 'Organiser',
    text: 'Karthik Rao needs manual room mapping in IITH Hostel Block B before 17:00.',
    time: '10:35',
  },
  {
    id: 'dm-3b',
    channel: 'accommodation-desk',
    author: 'Meera Nair',
    role: 'Volunteer',
    text: 'Guest House Room 204 & 208 keys handed over; 2 delegate check-ins remaining.',
    time: '10:42',
  },
  {
    id: 'dm-4',
    channel: 'general-ops',
    author: 'Ananya Das',
    role: 'Volunteer',
    text: 'Poster boards P01–P60 are numbered and pins placed in Poster Hall.',
    time: '11:05',
  },
];

export const INITIAL_PLATFORM_CONFERENCES: PlatformConference[] = [
  {
    id: 'pc-1',
    name: 'PHOTONICS 2026',
    organiserEmail: 'photonics2026@iith.ac.in',
    dates: '9–13 Dec 2026',
    location: 'IIT Hyderabad, Kandi',
    attendees: 850,
    status: 'Live',
  },
  {
    id: 'pc-2',
    name: 'Quantum Imaging Workshop 2027',
    organiserEmail: 'leela.menon@iitm.ac.in',
    dates: '12–13 Feb 2027',
    location: 'IIT Madras',
    attendees: 180,
    status: 'Auto-approved (.edu/.in)',
  },
  {
    id: 'pc-3',
    name: 'Applied Optics Industry Summit',
    organiserEmail: 'events@optocorp-example.com',
    dates: '20 Mar 2027',
    location: 'Bengaluru',
    attendees: 95,
    status: 'Needs review',
  },
];

export const TRANSPORT_ROUTES: TransportRoute[] = [
  {
    id: 'rgia-cab',
    title: 'RGIA Airport (HYD) → IIT Hyderabad (ORR)',
    subtitle: '~45–60 min via ORR Exit 3 (Muthangi) → NH-65 Kandi',
    badge: 'Fastest',
    tone: 'green',
    accent: '#137333',
    steps: [
      'Take Nehru Outer Ring Road (ORR) from Rajiv Gandhi International Airport (Shamshabad).',
      'Take Exit 3 toward Muthangi / Patancheru and merge onto NH-65 (Mumbai Highway) toward Sangareddy.',
      'Reach IIT Hyderabad Permanent Campus at Kandi (approx. 45–60 min; cab ₹1,300–₹1,800).',
    ],
    mapsUrl: 'https://www.google.com/maps/dir/Rajiv+Gandhi+International+Airport,+Hyderabad/IIT+Hyderabad,+Kandi,+Sangareddy',
  },
  {
    id: 'rgia-bus',
    title: 'RGIA Airport → Pushpak + Patancheru Bus',
    subtitle: 'Pushpak to Gachibowli → Bus 217 → Patancheru → Kandi',
    badge: 'Budget',
    tone: 'teal',
    accent: '#0b3a4b',
    steps: [
      'Board the Pushpak Airport Liner from RGIA to Gachibowli.',
      'Take TSRTC Bus No. 217 from Gachibowli to Patancheru Bus Station.',
      'Board a Sangareddy / Zaheerabad bus (or shared auto) and get down at IITH Kandi Gate.',
    ],
    mapsUrl: 'https://www.google.com/maps/dir/Rajiv+Gandhi+International+Airport,+Hyderabad/IIT+Hyderabad,+Kandi',
  },
  {
    id: 'lingampally',
    title: 'Lingampally Station (LPI) → IITH Kandi',
    subtitle: '~20–25 km · Nearest rail hub + MMTS + IITH Shuttle',
    badge: 'Nearest rail',
    tone: 'blue',
    accent: '#1a73e8',
    steps: [
      'Take an MMTS train or express train to Lingampally Railway Station (BHEL side).',
      'Board an auto/cab or the scheduled IITH Shuttle / Sangareddy-bound bus to Kandi campus.',
    ],
    mapsUrl: 'https://www.google.com/maps/dir/Lingampally+Railway+Station,+Hyderabad/IIT+Hyderabad,+Kandi',
  },
  {
    id: 'secunderabad',
    title: 'Secunderabad Station → IITH Kandi',
    subtitle: 'Bus 219 / 226 to Patancheru or MMTS to Lingampally (~1.5 hrs)',
    badge: 'Rail hub',
    tone: 'amber',
    accent: '#b06000',
    steps: [
      'Take TSRTC Bus 219 or 226 outside Secunderabad Station to Patancheru, then a Sangareddy bus/auto to IITH Kandi.',
      'Or take a direct cab (~1.5 hrs via ORR or NH-65).',
    ],
    mapsUrl: 'https://www.google.com/maps/dir/Secunderabad+Junction/IIT+Hyderabad,+Kandi',
  },
];

export const ATTENDED_CONFERENCES: AttendedConference[] = [
  {
    id: 'obs-2025',
    name: 'Optics & Biophotonics Symposium 2025',
    dates: '14–16 Nov 2025',
    location: 'IIT Madras · Chennai',
    role: 'Presenter',
    certificateStatus: 'Certificate ready',
    presentationType: 'Poster',
    paperTitle: 'Label-Free OCT Speckle Variance Imaging in Microfluidic Tissue Phantoms',
    abstractText:
      'Demonstrates real-time microvascular contrast enhancement using swept-source optical coherence tomography without exogenous contrast agents.',
    certificateFileName: 'OBS2025_Presenter_Certificate.pdf',
    posterFileName: 'OBS2025_Poster_A0.pdf',
  },
  {
    id: 'ilim-2025',
    name: 'International Laser & Imaging Meet 2025',
    dates: '22–24 Jul 2025',
    location: 'IISc Bengaluru',
    role: 'Delegate',
    certificateStatus: 'Certificate ready',
    presentationType: 'Delegate',
    certificateFileName: 'ILIM2025_Participation_Cert.pdf',
  },
  {
    id: 'npc-2024',
    name: 'National Photonics Colloquium 2024',
    dates: '05–06 Dec 2024',
    location: 'NIT Trichy',
    role: 'Presenter',
    certificateStatus: 'Archived',
    presentationType: 'Oral Paper',
    paperTitle: 'Dispersion-Engineered Silicon Nitride Waveguides for Mid-IR Supercontinuum',
    abstractText:
      'Numerical and experimental characterization of anomalous dispersion profiles in Si3N4 strip waveguides pumped at 1550 nm.',
    certificateFileName: 'NPC2024_Certificate.pdf',
  },
];

export const INITIAL_SAVED_CONTACTS: SavedContact[] = [
  {
    id: 'c-ursula',
    name: 'Prof. Ursula Keller',
    phone: '+41 44 633 2146',
    email: 'keller.ultrafast@ethz.ch',
    college: 'ETH Zürich',
    location: 'Zürich, Switzerland',
    role: 'Plenary Speaker',
    conference: 'PHOTONICS 2026',
    linkedin: 'linkedin.com/in/ursula-keller-eth',
    orcid: '0000-0002-1689-8041',
    scholar: 'scholar.google.com/citations?user=ursula-keller',
    notes: 'Ultrafast solid-state lasers plenary · Day 1 Auditorium 1.',
    savedAt: 'Today · 10:35 IST',
  },
  {
    id: 'c-arjun',
    name: 'Dr. Arjun Patel',
    phone: '+91 98201 77412',
    email: 'arjun.patel.lab@gmail.com',
    college: 'IIT Bombay',
    location: 'Mumbai, Maharashtra',
    role: 'Invited Speaker',
    conference: 'Optics & Biophotonics Symposium 2025',
    linkedin: 'linkedin.com/in/arjun-patel-photonics',
    orcid: '0000-0001-9283-4410',
    scholar: 'scholar.google.com/citations?user=arjun-patel',
    notes: 'Collaborating on portable interferometric diagnostics for point-of-care.',
    savedAt: 'Nov 2025',
  },
];

export const NEARBY_SPOTS: NearbySpot[] = [
  {
    id: 'exhibition-tea',
    title: 'Exhibition Area · Tea & Refreshments',
    subtitle: '10:30–11:00 & 16:30–17:00 · Convention Center',
    badge: 'Included',
    tone: 'green',
    accent: '#b06000',
    mapsUrl: 'https://www.google.com/maps/search/IIT+Hyderabad+Convention+Center',
  },
  {
    id: 'iith-dining',
    title: 'Convention Center Lunch & Gala Lawn',
    subtitle: 'Lunch 13:00–14:00 · Conference Dinner 19:30',
    badge: 'Delegate pass',
    tone: 'teal',
    accent: '#0b3a4b',
    mapsUrl: 'https://www.google.com/maps/search/IIT+Hyderabad+Kandi',
  },
  {
    id: 'kandi-cafe',
    title: 'IITH Campus Café & Dining Block',
    subtitle: 'Coffee, snacks & seating · 3 min walk',
    badge: 'Open',
    tone: 'blue',
    accent: '#1a73e8',
    mapsUrl: 'https://www.google.com/maps/search/IIT+Hyderabad+Kandi',
  },
];

export interface CampusVenue {
  id: string;
  name: string;
  building: string;
  status: string;
  tone: 'green' | 'blue' | 'amber' | 'teal' | 'neutral';
  mapsUrl: string;
}

const venueMapsUrl = (query: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${query}, IIT Hyderabad Convention Center, Kandi, Telangana`)}`;

export const CAMPUS_VENUES: CampusVenue[] = [
  { id: 'aud-1', name: 'Auditorium 1 (Main)', building: 'Convention Center · R1 (Plenaries & S01/S07/S13)', status: 'Live', tone: 'green', mapsUrl: venueMapsUrl('Auditorium 1 Convention Center') },
  { id: 'aud-2', name: 'Auditorium 2', building: 'Convention Center · R2 (Tutorials & S02/S08/S14)', status: 'Active', tone: 'blue', mapsUrl: venueMapsUrl('Auditorium 2 Convention Center') },
  { id: 'sem-2', name: 'Seminar Room 2', building: 'Convention Center · R3 (S03/S09/S15)', status: 'Active', tone: 'teal', mapsUrl: venueMapsUrl('Seminar Room 2 Convention Center') },
  { id: 'sem-1', name: 'Seminar Room 1', building: 'Convention Center · R4 (S04/S10/S16)', status: 'Active', tone: 'teal', mapsUrl: venueMapsUrl('Seminar Room 1 Convention Center') },
  { id: 'sem-5', name: 'Seminar Room 5', building: 'Convention Center · R5 (S05/S11/S17)', status: 'Active', tone: 'teal', mapsUrl: venueMapsUrl('Seminar Room 5 Convention Center') },
  { id: 'sem-6', name: 'Seminar Room 6', building: 'Convention Center · R6 (S06/S12/S18)', status: 'Active', tone: 'teal', mapsUrl: venueMapsUrl('Seminar Room 6 Convention Center') },
  { id: 'poster-hall', name: 'Poster Hall & Exhibition Area', building: 'Convention Center · Phases I–IV & Booths', status: 'Open', tone: 'green', mapsUrl: venueMapsUrl('Exhibition Hall Convention Center') },
];

export const CONFERENCES_LIST = [
  {
    id: 'photonics-2026',
    name: 'PHOTONICS 2026',
    category: 'OPTICS & PHOTONICS',
    host: 'IIT Hyderabad, Kandi',
    dates: '9–13 Dec 2026',
    format: 'In person' as const,
    status: 'Ongoing',
  },
  {
    id: 'acms-2027',
    name: 'Applied Computing and Materials Symposium',
    category: 'COMPUTING & MATERIALS',
    host: 'Online',
    dates: '8–9 Apr 2027',
    format: 'Online' as const,
    status: 'Registration Open',
  },
  {
    id: 'quantum-2027',
    name: 'Quantum Imaging Workshop 2027',
    category: 'QUANTUM OPTICS',
    host: 'IIT Madras · Chennai',
    dates: '12–13 Feb 2027',
    format: 'In person' as const,
    status: 'Upcoming',
  },
];

export const DEMO_SCHEDULE_NAME = 'Astrophysics & Astronomical Optics Symposium 2026';

export const DEMO_SCHEDULE_TEXT = `Day 1 · 10 Dec 2026
08:30-09:00 | Delegate Registration & Welcome Coffee | Convention Foyer
09:00-09:30 | Inauguration Ceremony & Welcome Address | Auditorium 1 (Main) | Prof. B. S. Murty | Moderator: Dr. Priya Iyer
09:30-10:30 | Plenary Talk: Imaging the Early Universe with JWST and Next-Gen IR Optics | Auditorium 1 (Main) | Prof. N. R. Tanvir | Chair: Prof. A. K. Bhatnagar
10:30-11:00 | Tea Break & Exhibition Opening | Exhibition Area
11:00-11:30 | Track A: High-Redshift Galaxy Assembly and Reionization Frontiers | Auditorium 1 (Main) | Dr. Kavitha Sundaram | Chair: Prof. R. Srianand
11:30-12:00 | Track A: Exoplanet Atmospheric Spectroscopy from Transit Light Curves | Auditorium 1 (Main) | Dr. Rohan Mehta | Chair: Prof. R. Srianand
12:00-12:30 | Track A: Active Galactic Nuclei Feedback in Massive Clusters | Auditorium 1 (Main) | Dr. Meera Nair | Chair: Prof. R. Srianand
12:30-13:00 | Track A: Fast Radio Bursts as Probes of the Intergalactic Medium | Auditorium 1 (Main) | Dr. Vikram Rao | Chair: Prof. R. Srianand
13:00-13:30 | Track A: Dwarf Galaxy Kinematics and Cold Dark Matter Constraints | Auditorium 1 (Main) | Dr. Sneha Joshi | Chair: Prof. R. Srianand
11:00-11:30 | Track B: Multi-Conjugate Adaptive Optics for Extremely Large Telescopes | Auditorium 2 | Prof. Anil Prabhakar | Chair: Dr. Ravi Pant
11:30-12:00 | Track B: Coronagraphic Wavefront Control for Earth-like Exoplanets | Auditorium 2 | Dr. Ishii Satoshi | Chair: Dr. Ravi Pant
12:00-12:30 | Track B: Large-Aperture Freeform Mirrors and Aspheric Metrology | Auditorium 2 | Dr. Kiran Desai | Chair: Dr. Ravi Pant
12:30-13:00 | Track B: Laser Guide Star Sodium Return Flux Optimization | Auditorium 2 | Prof. Sanjay Verma | Chair: Dr. Ravi Pant
13:00-13:30 | Track B: Segmented Primary Mirror Co-Phasing Using Pyramid Sensors | Auditorium 2 | Dr. Nidhi Shah | Chair: Dr. Ravi Pant
13:30-14:30 | Lunch Break | Dining Lawn
14:30-16:00 | Student Poster Session - Phase I | Poster Hall
P-01 | Speckle Reduction in Full-Field OCT — Asha Raman (IIT Madras)
P-02 | Wavefront Sensing with Low-Flux Pyramid Prisms — Rahul Menon (IISc Bengaluru)
P-03 | Sub-Milliarcsecond Astrometry from Space Interferometers — Divya Rao (IIT Hyderabad)
P-04 | Ly-alpha Emitter Demographics at z=6 — Arjun Sen (TIFR Mumbai)
P-05 | Deformable Mirror Calibration for High-Contrast Imaging — Neha Kapoor (IIA Bengaluru)
16:00-17:00 | Plenary Talk: Optical Interferometry for Black Hole Shadow Studies | Auditorium 1 (Main) | Prof. F. Eisenhauer | Chair: Prof. Subhasish Dutta Gupta
Day 2 · 11 Dec 2026
09:00-10:00 | Plenary Talk: Gravitational-Wave Laser Interferometry & Squeezed Light | Auditorium 1 (Main) | Prof. Sheila Rowan | Chair: Prof. Tarun Souradeep
10:00-10:30 | Tea Break | Exhibition Area
10:30-11:00 | Track A: X-Ray Polarimetry of Magnetars and Pulsar Wind Nebulae | Auditorium 1 (Main) | Dr. Ajay Krishnan | Chair: Prof. Dipankar Bhattacharya
11:00-11:30 | Track A: Kilonova Optical Afterglows from Binary Neutron Star Mergers | Auditorium 1 (Main) | Dr. Harshini Reddy | Chair: Prof. Dipankar Bhattacharya
11:30-12:00 | Track A: Cosmic-Ray Acceleration in Supernova Remnant Shocks | Auditorium 1 (Main) | Dr. Nikhil Chatterjee | Chair: Prof. Dipankar Bhattacharya
12:00-12:30 | Track A: Multi-Messenger Follow-Up of High-Energy Neutrino Alerts | Auditorium 1 (Main) | Dr. Meghana Deshmukh | Chair: Prof. Dipankar Bhattacharya
12:30-13:00 | Track A: Tidal Disruption Events and Black Hole Demographics | Auditorium 1 (Main) | Dr. Arvind Kulkarni | Chair: Prof. Dipankar Bhattacharya
10:30-11:00 | Track B: Low-Noise CMOS and EMCCD Detectors for Faint-Object Imaging | Auditorium 2 | Prof. Daniel Brunner | Chair: Dr. Vishwa Pal
11:00-11:30 | Track B: Volume Phase Holographic Gratings for High-Res Spectroscopy | Auditorium 2 | Dr. Latha Menon | Chair: Dr. Vishwa Pal
11:30-12:00 | Track B: Kinetic Inductance Detectors for Submillimeter Arrays | Auditorium 2 | Dr. Rajesh Sharma | Chair: Dr. Vishwa Pal
12:00-12:30 | Track B: Photonic Lanterns and Integrated Astro-Photonics Spectrographs | Auditorium 2 | Dr. Priya Nair | Chair: Dr. Vishwa Pal
12:30-13:00 | Track B: Cryogenic Optical Benches and Stray-Light Suppression | Auditorium 2 | Dr. Arun Kumar | Chair: Dr. Vishwa Pal
13:00-14:00 | Lunch Break | Dining Lawn
14:00-15:30 | Student Poster Session - Phase II | Poster Hall
P-06 | Squeezed Vacuum Injection in Dual-Recycled Interferometers — K. Balaji (IUCAA Pune)
P-07 | Deep-Depleted CCD Charge-Transfer Inefficiency Modeling — Ritu Verma (IIT Bombay)
P-08 | Optical Counterparts of Unidentified Gamma-Ray Sources — Aditya Bose (PRL Ahmedabad)
P-09 | Cryogenic Black Coatings for Mid-Infrared Baffles — Pooja Joshi (IISER Pune)
P-10 | Real-Time Transient Classification with Graph Neural Nets — Varun Das (RRI Bengaluru)
15:30-16:30 | Panel: Habitable Worlds Observatory & Future Flagship Missions | Auditorium 1 (Main) | Prof. S. Seager | Moderator: Prof. Chennupati Jagadish
16:30-17:30 | Technical Lecture: AI Pipelines for Real-Time Transient Surveys | Auditorium 2 | Dr. Vivek Iyer | Chair: Prof. Meenakshi Rao
Day 3 · 12 Dec 2026
09:00-10:00 | Plenary Talk: Next-Generation Solar Physics & Coronal Spectropolarimetry | Auditorium 1 (Main) | Prof. D. Banerjee | Chair: Prof. Ajoy Ghatak
10:00-10:30 | Tea Break | Exhibition Area
10:30-11:00 | Track A: Asteroseismology of Red Giants with High-Precision Photometry | Auditorium 1 (Main) | Dr. Rekha Iyer | Chair: Prof. K. E. Rangarajan
11:00-11:30 | Track A: Protoplanetary Disk Substructures at Sub-Arcsecond Resolution | Auditorium 1 (Main) | Dr. Siddharth Bose | Chair: Prof. K. E. Rangarajan
11:30-12:00 | Track A: Coronal Mass Ejection Kinematics from Ground Coronagraphs | Auditorium 1 (Main) | Dr. Tanvi Gupta | Chair: Prof. K. E. Rangarajan
12:00-12:30 | Track A: Galactic Archaeology and Chemical Tagging of Halo Stars | Auditorium 1 (Main) | Dr. Karthik Subramanian | Chair: Prof. K. E. Rangarajan
12:30-13:00 | Track A: Magnetic Fields in Molecular Clouds via Dust Polarization | Auditorium 1 (Main) | Dr. Deepa Krishnan | Chair: Prof. K. E. Rangarajan
10:30-11:00 | Track B: Space-Qualified Silicon Carbide Mirrors for UV-Optical Telescopes | Auditorium 2 | Dr. Senthil Murugan | Chair: Dr. R. Kapoor
11:00-11:30 | Track B: Precision Laser Frequency Combs for Spectrograph Calibration | Auditorium 2 | Prof. Elena Rostova | Chair: Dr. R. Kapoor
11:30-12:00 | Track B: Long-Baseline Optical Delay Lines and Vibration Isolation | Auditorium 2 | Dr. Manoj Tiwari | Chair: Dr. R. Kapoor
12:00-12:30 | Track B: Diffraction-Limited Fiber Coupling for Exoplanet Spectroscopy | Auditorium 2 | Dr. Ananya Das | Chair: Dr. R. Kapoor
12:30-13:00 | Track B: End-to-End Stray Light Modeling for Wide-Field Surveys | Auditorium 2 | Dr. Pranav Menon | Chair: Dr. R. Kapoor
13:00-14:00 | Lunch Break | Dining Lawn
14:00-15:30 | Student Poster Session - Phase III | Poster Hall
P-11 | Polarimetric Calibration of Ground-Based Solar Telescopes — Swathi Rao (IIA Bengaluru)
P-12 | Broadband Anti-Reflection Coatings for Cryogenic Silica — Niketan Patel (IIT Delhi)
P-13 | Fabry-Perot Etalon Drift Stability for Radial Velocity — Anjali Nair (IUCAA Pune)
P-14 | Weak-Lensing PSF Modeling with Zernike Polynomials — Harish Kumar (IIT Madras)
P-15 | High-Dynamic-Range Imaging of Circumstellar Debris Disks — Meenakshi Pillai (IISER TVM)
15:30-16:30 | Plenary Talk: Precision Cosmology with Weak Gravitational Lensing Surveys | Auditorium 1 (Main) | Prof. R. Mandelbaum | Chair: Prof. T. Padmanabhan
16:30-17:30 | Closing Ceremony & Best Talk / Poster Awards | Auditorium 1 (Main) | Chief Guest: Prof. Ajoy Ghatak`;
