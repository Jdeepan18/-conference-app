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
  name: 'ASTROPHYSICS 2026',
  dates: '10–12 Dec 2026',
  venue: 'Convention Center, IIT Hyderabad',
  city: 'Kandi, Sangareddy, Hyderabad',
};

/** Last day of the conference, used to tell a normal stay from an extended one. */
export const CONFERENCE_END_DATE = '12 Dec 2026';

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
  upi: 'astrophysics2026.iith@okicici',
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
  role: 'PhD Scholar · Astronomical Optics',
  linkedin: 'linkedin.com/in/asha-raman-astro',
  orcid: '0000-0002-1825-0097',
  scholar: 'scholar.google.com/citations?user=asha-astro',
  researchFocus: 'Adaptive Optics, Exoplanet Spectroscopy & Optical Interferometry',
};

export const ALL_SESSIONS: ConferenceSession[] = [
  // DAY 1 — Day 1 - 10 Dec 2026
  {
    id: 'd1-reg',
    indexLabel: 'D1 · REG',
    day: 1,
    start: '08:30',
    end: '09:00',
    title: 'Delegate Registration & Welcome Coffee',
    venue: 'Convention Foyer',
    track: 'Registration',
    category: 'break',
    accentColor: '#64748b',
    summary: 'Badge & kit collection opens at 08:30 at the Convention Center Foyer.',
  },
  {
    id: 'd1-ina',
    indexLabel: 'D1 · INA',
    day: 1,
    start: '09:00',
    end: '09:30',
    title: 'Inauguration Ceremony & Welcome Address',
    venue: 'Auditorium 1 (Main)',
    track: 'Ceremony',
    speaker: 'Prof. B. S. Murty',
    chair: 'Dr. Priya Iyer',
    category: 'special',
    accentColor: '#9f1239',
    summary: 'Official inauguration of ASTROPHYSICS 2026.',
  },
  {
    id: 'd1-pln1',
    indexLabel: 'D1 · PLN',
    day: 1,
    start: '09:30',
    end: '10:30',
    title: 'Plenary Talk: Imaging the Early Universe with JWST and Next-Gen IR Optics',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary Lecture',
    speaker: 'Prof. N. R. Tanvir',
    speakerEmail: 'nrt.plenary@astro.example',
    isOngoing: true,
    chair: 'Prof. A. K. Bhatnagar',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'Opening plenary on deep-field infrared observations and next-generation space telescope optics.',
  },
  {
    id: 'd1-tb1',
    indexLabel: 'D1 · TB1',
    day: 1,
    start: '10:30',
    end: '11:00',
    title: 'Tea Break & Exhibition Opening',
    venue: 'Exhibition Area',
    track: 'Break',
    category: 'break',
    accentColor: '#b06000',
    summary: 'Morning tea break alongside the opening of the Astronomical Instrumentation Exhibition.',
  },
  {
    id: 'd1-a1',
    indexLabel: 'D1 · A1',
    day: 1,
    start: '11:00',
    end: '11:30',
    title: 'Track A: High-Redshift Galaxy Assembly and Reionization Frontiers',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Astrophysics',
    speaker: 'Dr. Kavitha Sundaram',
    chair: 'Prof. R. Srianand',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Astrophysics technical talk on high-redshift galaxy assembly and reionization frontiers.',
  },
  {
    id: 'd1-a2',
    indexLabel: 'D1 · A2',
    day: 1,
    start: '11:30',
    end: '12:00',
    title: 'Track A: Exoplanet Atmospheric Spectroscopy from Transit Light Curves',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Astrophysics',
    speaker: 'Dr. Rohan Mehta',
    chair: 'Prof. R. Srianand',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Astrophysics technical talk on exoplanet atmospheric spectroscopy from transit light curves.',
  },
  {
    id: 'd1-a3',
    indexLabel: 'D1 · A3',
    day: 1,
    start: '12:00',
    end: '12:30',
    title: 'Track A: Active Galactic Nuclei Feedback in Massive Clusters',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Astrophysics',
    speaker: 'Dr. Meera Nair',
    chair: 'Prof. R. Srianand',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Astrophysics technical talk on active galactic nuclei feedback in massive clusters.',
  },
  {
    id: 'd1-a4',
    indexLabel: 'D1 · A4',
    day: 1,
    start: '12:30',
    end: '13:00',
    title: 'Track A: Fast Radio Bursts as Probes of the Intergalactic Medium',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Astrophysics',
    speaker: 'Dr. Vikram Rao',
    chair: 'Prof. R. Srianand',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Astrophysics technical talk on fast radio bursts as probes of the intergalactic medium.',
  },
  {
    id: 'd1-a5',
    indexLabel: 'D1 · A5',
    day: 1,
    start: '13:00',
    end: '13:30',
    title: 'Track A: Dwarf Galaxy Kinematics and Cold Dark Matter Constraints',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Astrophysics',
    speaker: 'Dr. Sneha Joshi',
    chair: 'Prof. R. Srianand',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Astrophysics technical talk on dwarf galaxy kinematics and cold dark matter constraints.',
  },
  {
    id: 'd1-b1',
    indexLabel: 'D1 · B1',
    day: 1,
    start: '11:00',
    end: '11:30',
    title: 'Track B: Multi-Conjugate Adaptive Optics for Extremely Large Telescopes',
    venue: 'Auditorium 2',
    track: 'Track B · Optics',
    speaker: 'Prof. Anil Prabhakar',
    chair: 'Dr. Ravi Pant',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Optics technical talk on multi-conjugate adaptive optics for extremely large telescopes.',
  },
  {
    id: 'd1-b2',
    indexLabel: 'D1 · B2',
    day: 1,
    start: '11:30',
    end: '12:00',
    title: 'Track B: Coronagraphic Wavefront Control for Earth-like Exoplanets',
    venue: 'Auditorium 2',
    track: 'Track B · Optics',
    speaker: 'Dr. Ishii Satoshi',
    chair: 'Dr. Ravi Pant',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Optics technical talk on coronagraphic wavefront control for earth-like exoplanets.',
  },
  {
    id: 'd1-b3',
    indexLabel: 'D1 · B3',
    day: 1,
    start: '12:00',
    end: '12:30',
    title: 'Track B: Large-Aperture Freeform Mirrors and Aspheric Metrology',
    venue: 'Auditorium 2',
    track: 'Track B · Optics',
    speaker: 'Dr. Kiran Desai',
    chair: 'Dr. Ravi Pant',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Optics technical talk on large-aperture freeform mirrors and aspheric metrology.',
  },
  {
    id: 'd1-b4',
    indexLabel: 'D1 · B4',
    day: 1,
    start: '12:30',
    end: '13:00',
    title: 'Track B: Laser Guide Star Sodium Return Flux Optimization',
    venue: 'Auditorium 2',
    track: 'Track B · Optics',
    speaker: 'Prof. Sanjay Verma',
    chair: 'Dr. Ravi Pant',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Optics technical talk on laser guide star sodium return flux optimization.',
  },
  {
    id: 'd1-b5',
    indexLabel: 'D1 · B5',
    day: 1,
    start: '13:00',
    end: '13:30',
    title: 'Track B: Segmented Primary Mirror Co-Phasing Using Pyramid Sensors',
    venue: 'Auditorium 2',
    track: 'Track B · Optics',
    speaker: 'Dr. Nidhi Shah',
    chair: 'Dr. Ravi Pant',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Optics technical talk on segmented primary mirror co-phasing using pyramid sensors.',
  },
  {
    id: 'd1-lun',
    indexLabel: 'D1 · LUN',
    day: 1,
    start: '13:30',
    end: '14:30',
    title: 'Lunch Break',
    venue: 'Dining Lawn',
    track: 'Break',
    category: 'break',
    accentColor: '#b06000',
    summary: 'Buffet lunch at the Convention Center Dining Lawn.',
  },
  {
    id: 'd1-pos',
    indexLabel: 'D1 · POS',
    day: 1,
    start: '14:30',
    end: '16:00',
    title: 'Student Poster Session - Phase I',
    venue: 'Poster Hall',
    track: 'Posters & Exhibition',
    category: 'poster',
    accentColor: '#64748b',
    summary: 'Student posters P-01 to P-05 covering early universe astrophysics and wavefront sensing.',
  },
  {
    id: 'd1-pln2',
    indexLabel: 'D1 · PLN',
    day: 1,
    start: '16:00',
    end: '17:00',
    title: 'Plenary Talk: Optical Interferometry for Black Hole Shadow Studies',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary Lecture',
    speaker: 'Prof. F. Eisenhauer',
    chair: 'Prof. Subhasish Dutta Gupta',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'Microarcsecond astrometry and interferometric imaging near supermassive black holes.',
  },
  // DAY 2 — Day 2 - 11 Dec 2026
  {
    id: 'd2-pln',
    indexLabel: 'D2 · PLN',
    day: 2,
    start: '09:00',
    end: '10:00',
    title: 'Plenary Talk: Gravitational-Wave Laser Interferometry & Squeezed Light',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary Lecture',
    speaker: 'Prof. Sheila Rowan',
    chair: 'Prof. Tarun Souradeep',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'Quantum-noise reduction, optical coatings, and mirror suspensions for GW observatories.',
  },
  {
    id: 'd2-tb1',
    indexLabel: 'D2 · TB1',
    day: 2,
    start: '10:00',
    end: '10:30',
    title: 'Tea Break',
    venue: 'Exhibition Area',
    track: 'Break',
    category: 'break',
    accentColor: '#b06000',
    summary: 'Morning tea break in the Exhibition Area.',
  },
  {
    id: 'd2-a1',
    indexLabel: 'D2 · A1',
    day: 2,
    start: '10:30',
    end: '11:00',
    title: 'Track A: X-Ray Polarimetry of Magnetars and Pulsar Wind Nebulae',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · High-Energy',
    speaker: 'Dr. Ajay Krishnan',
    chair: 'Prof. Dipankar Bhattacharya',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · High-Energy technical talk on x-ray polarimetry of magnetars and pulsar wind nebulae.',
  },
  {
    id: 'd2-a2',
    indexLabel: 'D2 · A2',
    day: 2,
    start: '11:00',
    end: '11:30',
    title: 'Track A: Kilonova Optical Afterglows from Binary Neutron Star Mergers',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · High-Energy',
    speaker: 'Dr. Harshini Reddy',
    chair: 'Prof. Dipankar Bhattacharya',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · High-Energy technical talk on kilonova optical afterglows from binary neutron star mergers.',
  },
  {
    id: 'd2-a3',
    indexLabel: 'D2 · A3',
    day: 2,
    start: '11:30',
    end: '12:00',
    title: 'Track A: Cosmic-Ray Acceleration in Supernova Remnant Shocks',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · High-Energy',
    speaker: 'Dr. Nikhil Chatterjee',
    chair: 'Prof. Dipankar Bhattacharya',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · High-Energy technical talk on cosmic-ray acceleration in supernova remnant shocks.',
  },
  {
    id: 'd2-a4',
    indexLabel: 'D2 · A4',
    day: 2,
    start: '12:00',
    end: '12:30',
    title: 'Track A: Multi-Messenger Follow-Up of High-Energy Neutrino Alerts',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · High-Energy',
    speaker: 'Dr. Meghana Deshmukh',
    chair: 'Prof. Dipankar Bhattacharya',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · High-Energy technical talk on multi-messenger follow-up of high-energy neutrino alerts.',
  },
  {
    id: 'd2-a5',
    indexLabel: 'D2 · A5',
    day: 2,
    start: '12:30',
    end: '13:00',
    title: 'Track A: Tidal Disruption Events and Black Hole Demographics',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · High-Energy',
    speaker: 'Dr. Arvind Kulkarni',
    chair: 'Prof. Dipankar Bhattacharya',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · High-Energy technical talk on tidal disruption events and black hole demographics.',
  },
  {
    id: 'd2-b1',
    indexLabel: 'D2 · B1',
    day: 2,
    start: '10:30',
    end: '11:00',
    title: 'Track B: Low-Noise CMOS and EMCCD Detectors for Faint-Object Imaging',
    venue: 'Auditorium 2',
    track: 'Track B · Instrumentation',
    speaker: 'Prof. Daniel Brunner',
    chair: 'Dr. Vishwa Pal',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Instrumentation technical talk on low-noise cmos and emccd detectors for faint-object imaging.',
  },
  {
    id: 'd2-b2',
    indexLabel: 'D2 · B2',
    day: 2,
    start: '11:00',
    end: '11:30',
    title: 'Track B: Volume Phase Holographic Gratings for High-Res Spectroscopy',
    venue: 'Auditorium 2',
    track: 'Track B · Instrumentation',
    speaker: 'Dr. Latha Menon',
    chair: 'Dr. Vishwa Pal',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Instrumentation technical talk on volume phase holographic gratings for high-res spectroscopy.',
  },
  {
    id: 'd2-b3',
    indexLabel: 'D2 · B3',
    day: 2,
    start: '11:30',
    end: '12:00',
    title: 'Track B: Kinetic Inductance Detectors for Submillimeter Arrays',
    venue: 'Auditorium 2',
    track: 'Track B · Instrumentation',
    speaker: 'Dr. Rajesh Sharma',
    chair: 'Dr. Vishwa Pal',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Instrumentation technical talk on kinetic inductance detectors for submillimeter arrays.',
  },
  {
    id: 'd2-b4',
    indexLabel: 'D2 · B4',
    day: 2,
    start: '12:00',
    end: '12:30',
    title: 'Track B: Photonic Lanterns and Integrated Astro-Photonics Spectrographs',
    venue: 'Auditorium 2',
    track: 'Track B · Instrumentation',
    speaker: 'Dr. Priya Nair',
    chair: 'Dr. Vishwa Pal',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Instrumentation technical talk on photonic lanterns and integrated astro-photonics spectrographs.',
  },
  {
    id: 'd2-b5',
    indexLabel: 'D2 · B5',
    day: 2,
    start: '12:30',
    end: '13:00',
    title: 'Track B: Cryogenic Optical Benches and Stray-Light Suppression',
    venue: 'Auditorium 2',
    track: 'Track B · Instrumentation',
    speaker: 'Dr. Arun Kumar',
    chair: 'Dr. Vishwa Pal',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Instrumentation technical talk on cryogenic optical benches and stray-light suppression.',
  },
  {
    id: 'd2-lun',
    indexLabel: 'D2 · LUN',
    day: 2,
    start: '13:00',
    end: '14:00',
    title: 'Lunch Break',
    venue: 'Dining Lawn',
    track: 'Break',
    category: 'break',
    accentColor: '#b06000',
    summary: 'Buffet lunch at the Convention Center Dining Lawn.',
  },
  {
    id: 'd2-pos',
    indexLabel: 'D2 · POS',
    day: 2,
    start: '14:00',
    end: '15:30',
    title: 'Student Poster Session - Phase II',
    venue: 'Poster Hall',
    track: 'Posters & Exhibition',
    category: 'poster',
    accentColor: '#64748b',
    summary: 'Student posters P-06 to P-10 covering detectors, transients, and cryogenic optics.',
  },
  {
    id: 'd2-pan',
    indexLabel: 'D2 · PAN',
    day: 2,
    start: '15:30',
    end: '16:30',
    title: 'Panel: Habitable Worlds Observatory & Future Flagship Missions',
    venue: 'Auditorium 1 (Main)',
    track: 'Panel Discussion',
    speaker: 'Prof. S. Seager',
    chair: 'Prof. Chennupati Jagadish',
    category: 'special',
    accentColor: '#9f1239',
    summary: 'Strategic roadmap discussion for UV/optical/IR flagship space observatories.',
  },
  {
    id: 'd2-lec',
    indexLabel: 'D2 · LEC',
    day: 2,
    start: '16:30',
    end: '17:30',
    title: 'Technical Lecture: AI Pipelines for Real-Time Transient Surveys',
    venue: 'Auditorium 2',
    track: 'Technical Lecture',
    speaker: 'Dr. Vivek Iyer',
    chair: 'Prof. Meenakshi Rao',
    category: 'talk',
    accentColor: '#137333',
    summary: 'Machine-learning classification and alert brokering for high-cadence sky surveys.',
  },
  // DAY 3 — Day 3 - 12 Dec 2026
  {
    id: 'd3-pln1',
    indexLabel: 'D3 · PLN',
    day: 3,
    start: '09:00',
    end: '10:00',
    title: 'Plenary Talk: Next-Generation Solar Physics & Coronal Spectropolarimetry',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary Lecture',
    speaker: 'Prof. D. Banerjee',
    chair: 'Prof. Ajoy Ghatak',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'High-resolution solar coronagraphy and magnetic field measurements from ground and space.',
  },
  {
    id: 'd3-tb1',
    indexLabel: 'D3 · TB1',
    day: 3,
    start: '10:00',
    end: '10:30',
    title: 'Tea Break',
    venue: 'Exhibition Area',
    track: 'Break',
    category: 'break',
    accentColor: '#b06000',
    summary: 'Morning tea break in the Exhibition Area.',
  },
  {
    id: 'd3-a1',
    indexLabel: 'D3 · A1',
    day: 3,
    start: '10:30',
    end: '11:00',
    title: 'Track A: Asteroseismology of Red Giants with High-Precision Photometry',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Solar & Galactic',
    speaker: 'Dr. Rekha Iyer',
    chair: 'Prof. K. E. Rangarajan',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Solar & Galactic technical talk on asteroseismology of red giants with high-precision photometry.',
  },
  {
    id: 'd3-a2',
    indexLabel: 'D3 · A2',
    day: 3,
    start: '11:00',
    end: '11:30',
    title: 'Track A: Protoplanetary Disk Substructures at Sub-Arcsecond Resolution',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Solar & Galactic',
    speaker: 'Dr. Siddharth Bose',
    chair: 'Prof. K. E. Rangarajan',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Solar & Galactic technical talk on protoplanetary disk substructures at sub-arcsecond resolution.',
  },
  {
    id: 'd3-a3',
    indexLabel: 'D3 · A3',
    day: 3,
    start: '11:30',
    end: '12:00',
    title: 'Track A: Coronal Mass Ejection Kinematics from Ground Coronagraphs',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Solar & Galactic',
    speaker: 'Dr. Tanvi Gupta',
    chair: 'Prof. K. E. Rangarajan',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Solar & Galactic technical talk on coronal mass ejection kinematics from ground coronagraphs.',
  },
  {
    id: 'd3-a4',
    indexLabel: 'D3 · A4',
    day: 3,
    start: '12:00',
    end: '12:30',
    title: 'Track A: Galactic Archaeology and Chemical Tagging of Halo Stars',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Solar & Galactic',
    speaker: 'Dr. Karthik Subramanian',
    chair: 'Prof. K. E. Rangarajan',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Solar & Galactic technical talk on galactic archaeology and chemical tagging of halo stars.',
  },
  {
    id: 'd3-a5',
    indexLabel: 'D3 · A5',
    day: 3,
    start: '12:30',
    end: '13:00',
    title: 'Track A: Magnetic Fields in Molecular Clouds via Dust Polarization',
    venue: 'Auditorium 1 (Main)',
    track: 'Track A · Solar & Galactic',
    speaker: 'Dr. Deepa Krishnan',
    chair: 'Prof. K. E. Rangarajan',
    category: 'talk',
    accentColor: '#1a73e8',
    summary: 'Track A · Solar & Galactic technical talk on magnetic fields in molecular clouds via dust polarization.',
  },
  {
    id: 'd3-b1',
    indexLabel: 'D3 · B1',
    day: 3,
    start: '10:30',
    end: '11:00',
    title: 'Track B: Space-Qualified Silicon Carbide Mirrors for UV-Optical Telescopes',
    venue: 'Auditorium 2',
    track: 'Track B · Space Optics',
    speaker: 'Dr. Senthil Murugan',
    chair: 'Dr. R. Kapoor',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Space Optics technical talk on space-qualified silicon carbide mirrors for uv-optical telescopes.',
  },
  {
    id: 'd3-b2',
    indexLabel: 'D3 · B2',
    day: 3,
    start: '11:00',
    end: '11:30',
    title: 'Track B: Precision Laser Frequency Combs for Spectrograph Calibration',
    venue: 'Auditorium 2',
    track: 'Track B · Space Optics',
    speaker: 'Prof. Elena Rostova',
    chair: 'Dr. R. Kapoor',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Space Optics technical talk on precision laser frequency combs for spectrograph calibration.',
  },
  {
    id: 'd3-b3',
    indexLabel: 'D3 · B3',
    day: 3,
    start: '11:30',
    end: '12:00',
    title: 'Track B: Long-Baseline Optical Delay Lines and Vibration Isolation',
    venue: 'Auditorium 2',
    track: 'Track B · Space Optics',
    speaker: 'Dr. Manoj Tiwari',
    chair: 'Dr. R. Kapoor',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Space Optics technical talk on long-baseline optical delay lines and vibration isolation.',
  },
  {
    id: 'd3-b4',
    indexLabel: 'D3 · B4',
    day: 3,
    start: '12:00',
    end: '12:30',
    title: 'Track B: Diffraction-Limited Fiber Coupling for Exoplanet Spectroscopy',
    venue: 'Auditorium 2',
    track: 'Track B · Space Optics',
    speaker: 'Dr. Ananya Das',
    chair: 'Dr. R. Kapoor',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Space Optics technical talk on diffraction-limited fiber coupling for exoplanet spectroscopy.',
  },
  {
    id: 'd3-b5',
    indexLabel: 'D3 · B5',
    day: 3,
    start: '12:30',
    end: '13:00',
    title: 'Track B: End-to-End Stray Light Modeling for Wide-Field Surveys',
    venue: 'Auditorium 2',
    track: 'Track B · Space Optics',
    speaker: 'Dr. Pranav Menon',
    chair: 'Dr. R. Kapoor',
    category: 'talk',
    accentColor: '#0e7490',
    summary: 'Track B · Space Optics technical talk on end-to-end stray light modeling for wide-field surveys.',
  },
  {
    id: 'd3-lun',
    indexLabel: 'D3 · LUN',
    day: 3,
    start: '13:00',
    end: '14:00',
    title: 'Lunch Break',
    venue: 'Dining Lawn',
    track: 'Break',
    category: 'break',
    accentColor: '#b06000',
    summary: 'Buffet lunch at the Convention Center Dining Lawn.',
  },
  {
    id: 'd3-pos',
    indexLabel: 'D3 · POS',
    day: 3,
    start: '14:00',
    end: '15:30',
    title: 'Student Poster Session - Phase III',
    venue: 'Poster Hall',
    track: 'Posters & Exhibition',
    category: 'poster',
    accentColor: '#64748b',
    summary: 'Student posters P-11 to P-15 covering solar polarimetry, coatings, and PSF modeling.',
  },
  {
    id: 'd3-pln2',
    indexLabel: 'D3 · PLN',
    day: 3,
    start: '15:30',
    end: '16:30',
    title: 'Plenary Talk: Precision Cosmology with Weak Gravitational Lensing Surveys',
    venue: 'Auditorium 1 (Main)',
    track: 'Plenary Lecture',
    speaker: 'Prof. R. Mandelbaum',
    chair: 'Prof. T. Padmanabhan',
    category: 'keynote',
    accentColor: '#0b3a4b',
    summary: 'Controlling optical PSF systematics to constrain dark energy and structure growth.',
  },
  {
    id: 'd3-end',
    indexLabel: 'D3 · END',
    day: 3,
    start: '16:30',
    end: '17:30',
    title: 'Closing Ceremony & Best Talk / Poster Awards',
    venue: 'Auditorium 1 (Main)',
    track: 'Ceremony',
    speaker: 'Prof. Ajoy Ghatak',
    category: 'special',
    accentColor: '#9f1239',
    summary: 'Award distribution and closing remarks for ASTROPHYSICS 2026.',
  },
];

export const DAY_1_SESSIONS: ConferenceSession[] = ALL_SESSIONS;

export const INITIAL_POSTERS: PosterItem[] = [
  { id: 'p-01', board: 'P-01 (Phase I)', time: 'Thu 10 Dec · 14:30–16:00', title: 'Coronagraphic Speckle Suppression for Exoplanet Imaging', presenter: 'Asha Raman', email: 'asha.raman@astro.example', phone: '+91 98400 10137', college: 'IIT Madras', track: 'Astronomical Optics' },
  { id: 'p-02', board: 'P-02 (Phase I)', time: 'Thu 10 Dec · 14:30–16:00', title: 'Wavefront Sensing with Low-Flux Pyramid Prisms', presenter: 'Rahul Menon', email: 'rahul.menon@astro.example', phone: '+91 98400 10274', college: 'IISc Bengaluru', track: 'Adaptive Optics' },
  { id: 'p-03', board: 'P-03 (Phase I)', time: 'Thu 10 Dec · 14:30–16:00', title: 'Sub-Milliarcsecond Astrometry from Space Interferometers', presenter: 'Divya Rao', email: 'divya.rao@astro.example', phone: '+91 98400 10411', college: 'IIT Hyderabad', track: 'Interferometry' },
  { id: 'p-04', board: 'P-04 (Phase I)', time: 'Thu 10 Dec · 14:30–16:00', title: 'Ly-alpha Emitter Demographics at z=6', presenter: 'Arjun Sen', email: 'arjun.sen@astro.example', phone: '+91 98400 10548', college: 'TIFR Mumbai', track: 'Cosmology' },
  { id: 'p-05', board: 'P-05 (Phase I)', time: 'Thu 10 Dec · 14:30–16:00', title: 'Deformable Mirror Calibration for High-Contrast Imaging', presenter: 'Neha Kapoor', email: 'neha.kapoor@astro.example', phone: '+91 98400 10685', college: 'IIA Bengaluru', track: 'Adaptive Optics' },
  { id: 'p-06', board: 'P-06 (Phase II)', time: 'Fri 11 Dec · 14:00–15:30', title: 'Squeezed Vacuum Injection in Dual-Recycled Interferometers', presenter: 'K. Balaji', email: 'k.balaji@astro.example', phone: '+91 98400 10822', college: 'IUCAA Pune', track: 'Gravitational Waves' },
  { id: 'p-07', board: 'P-07 (Phase II)', time: 'Fri 11 Dec · 14:00–15:30', title: 'Deep-Depleted CCD Charge-Transfer Inefficiency Modeling', presenter: 'Ritu Verma', email: 'ritu.verma@astro.example', phone: '+91 98400 10959', college: 'IIT Bombay', track: 'Detectors' },
  { id: 'p-08', board: 'P-08 (Phase II)', time: 'Fri 11 Dec · 14:00–15:30', title: 'Optical Counterparts of Unidentified Gamma-Ray Sources', presenter: 'Aditya Bose', email: 'aditya.bose@astro.example', phone: '+91 98400 11096', college: 'PRL Ahmedabad', track: 'High-Energy' },
  { id: 'p-09', board: 'P-09 (Phase II)', time: 'Fri 11 Dec · 14:00–15:30', title: 'Cryogenic Black Coatings for Mid-Infrared Baffles', presenter: 'Pooja Joshi', email: 'pooja.joshi@astro.example', phone: '+91 98400 11233', college: 'IISER Pune', track: 'Instrumentation' },
  { id: 'p-10', board: 'P-10 (Phase II)', time: 'Fri 11 Dec · 14:00–15:30', title: 'Real-Time Transient Classification with Graph Neural Nets', presenter: 'Varun Das', email: 'varun.das@astro.example', phone: '+91 98400 11370', college: 'RRI Bengaluru', track: 'High-Energy' },
  { id: 'p-11', board: 'P-11 (Phase III)', time: 'Sat 12 Dec · 14:00–15:30', title: 'Polarimetric Calibration of Ground-Based Solar Telescopes', presenter: 'Swathi Rao', email: 'swathi.rao@astro.example', phone: '+91 98400 11507', college: 'IIA Bengaluru', track: 'Solar Physics' },
  { id: 'p-12', board: 'P-12 (Phase III)', time: 'Sat 12 Dec · 14:00–15:30', title: 'Broadband Anti-Reflection Coatings for Cryogenic Silica', presenter: 'Niketan Patel', email: 'niketan.patel@astro.example', phone: '+91 98400 11644', college: 'IIT Delhi', track: 'Astronomical Optics' },
  { id: 'p-13', board: 'P-13 (Phase III)', time: 'Sat 12 Dec · 14:00–15:30', title: 'Fabry-Perot Etalon Drift Stability for Radial Velocity', presenter: 'Anjali Nair', email: 'anjali.nair@astro.example', phone: '+91 98400 11781', college: 'IUCAA Pune', track: 'Instrumentation' },
  { id: 'p-14', board: 'P-14 (Phase III)', time: 'Sat 12 Dec · 14:00–15:30', title: 'Weak-Lensing PSF Modeling with Zernike Polynomials', presenter: 'Harish Kumar', email: 'harish.kumar@astro.example', phone: '+91 98400 11918', college: 'IIT Madras', track: 'Cosmology' },
  { id: 'p-15', board: 'P-15 (Phase III)', time: 'Sat 12 Dec · 14:00–15:30', title: 'High-Dynamic-Range Imaging of Circumstellar Debris Disks', presenter: 'Meenakshi Pillai', email: 'meenakshi.pillai@astro.example', phone: '+91 98400 12055', college: 'IISER TVM', track: 'Exoplanets' },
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
    role: 'Hall Usher · Prof. N. R. Tanvir Plenary',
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
    email: 'sales@astrooptics.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-01 (Hall A)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=sales@astrooptics.example',
    name: 'AstroOptics Instruments',
    boothNumber: 'E-01',
    boothPos: { x: 16, y: 24 },
  },
  {
    id: 'inv-ex-02',
    email: 'info@skyview-telescopes.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-02 (Hall A)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=info@skyview-telescopes.example',
    name: 'SkyView Telescope Works',
    boothNumber: 'E-02',
    boothPos: { x: 32, y: 24 },
  },
  {
    id: 'inv-ex-03',
    email: 'contact@adaptivewave.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-03 (Hall A)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=contact@adaptivewave.example',
    name: 'AdaptiveWave Systems',
    boothNumber: 'E-03',
    boothPos: { x: 48, y: 24 },
  },
  {
    id: 'inv-ex-04',
    email: 'hello@starguide-labs.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-04 (Hall A)',
    status: 'Invited',
    inviteLink: '?invite=exhibitor&email=hello@starguide-labs.example',
    name: 'StarGuide Sensor Labs',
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
    email: 'team@cosmodetect.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-06 (Hall B)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=team@cosmodetect.example',
    name: 'CosmoDetect Arrays',
    boothNumber: 'E-06',
    boothPos: { x: 16, y: 52 },
  },
  {
    id: 'inv-ex-07',
    email: 'events@nebulaspec.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-07 (Hall B)',
    status: 'Invited',
    inviteLink: '?invite=exhibitor&email=events@nebulaspec.example',
    name: 'NebulaSpec Imaging',
    boothNumber: 'E-07',
    boothPos: { x: 32, y: 52 },
  },
  {
    id: 'inv-ex-08',
    email: 'support@cryomirrors.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-08 (Hall B)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=support@cryomirrors.example',
    name: 'CryoMirror Solutions',
    boothNumber: 'E-08',
    boothPos: { x: 48, y: 52 },
  },
  {
    id: 'inv-ex-09',
    email: 'expo@interferotech.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-09 (Hall B)',
    status: 'Accepted',
    inviteLink: '?invite=exhibitor&email=expo@interferotech.example',
    name: 'InterferoTech Optics',
    boothNumber: 'E-09',
    boothPos: { x: 64, y: 52 },
  },
  {
    id: 'inv-ex-10',
    email: 'india@submm-arrays.example',
    role: 'exhibitor',
    boothOrChannel: 'Booth E-10 (Hall B)',
    status: 'Invited',
    inviteLink: '?invite=exhibitor&email=india@submm-arrays.example',
    name: 'Submm Array Optics',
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
  { id: 'att-2', passId: 'AP26-0012', name: 'Prof. N. R. Tanvir', email: 'nrt.plenary@astro.example', college: 'University of Leicester', tier: 'Plenary Speaker', checkedIn: true, idCardIssued: true },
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
  { id: 'st-2', attendeeName: 'Prof. N. R. Tanvir', attendeeEmail: 'nrt.plenary@astro.example', venue: 'IITH Executive Guest Suite', room: 'Suite 102', checkIn: '10 Dec 2026', checkOut: '13 Dec 2026', nights: 3, status: 'Checked in' },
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
    text: 'Prof. N. R. Tanvir mic & slides verified in Auditorium 1 (Main).',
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
    name: 'ASTROPHYSICS 2026',
    organiserEmail: 'astrophysics2026@iith.ac.in',
    dates: '10–12 Dec 2026',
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
    name: 'Astronomical Optics & Instrumentation Symposium 2025',
    dates: '14–16 Nov 2025',
    location: 'IIT Madras · Chennai',
    role: 'Presenter',
    certificateStatus: 'Certificate ready',
    presentationType: 'Poster',
    paperTitle: 'Adaptive Optics PSF Modeling for Wide-Field Exoplanet Surveys',
    abstractText:
      'Demonstrates real-time wavefront reconstruction and PSF calibration improving contrast ratios in ground-based imaging.',
    certificateFileName: 'AOIS2025_Presenter_Certificate.pdf',
    posterFileName: 'AOIS2025_Poster_A0.pdf',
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
    name: 'National Astrophysics & Optics Colloquium 2024',
    dates: '05–06 Dec 2024',
    location: 'NIT Trichy',
    role: 'Presenter',
    certificateStatus: 'Archived',
    presentationType: 'Oral Paper',
    paperTitle: 'Wavefront Sensing with Low-Flux Pyramid Prisms for Ground Telescopes',
    abstractText:
      'Numerical and experimental characterization of pyramid wavefront sensor sensitivity under faint natural guide star flux.',
    certificateFileName: 'NAOC2024_Certificate.pdf',
  },
];

export const INITIAL_SAVED_CONTACTS: SavedContact[] = [
  {
    id: 'c-tanvir',
    name: 'Prof. N. R. Tanvir',
    phone: '+44 116 252 3574',
    email: 'nrt.plenary@astro.example',
    college: 'University of Leicester',
    location: 'Leicester, UK',
    role: 'Plenary Speaker',
    conference: 'ASTROPHYSICS 2026',
    linkedin: 'linkedin.com/in/nrt-astrophysics',
    orcid: '0000-0002-1689-8041',
    scholar: 'scholar.google.com/citations?user=nrt-astro',
    notes: 'JWST & Early Universe infrared optics plenary · Day 1 Auditorium 1.',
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
    conference: 'ASTROPHYSICS 2026',
    linkedin: 'linkedin.com/in/arjun-patel-astro',
    orcid: '0000-0001-9283-4410',
    scholar: 'scholar.google.com/citations?user=arjun-patel',
    notes: 'Collaborating on adaptive optics wavefront control and exoplanet spectroscopy.',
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
    id: 'astrophysics-2026',
    name: 'ASTROPHYSICS 2026',
    category: 'ASTROPHYSICS & OPTICS',
    host: 'IIT Hyderabad, Kandi',
    dates: '10–12 Dec 2026',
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
P-01 | Coronagraphic Speckle Suppression for Exoplanet Imaging — Asha Raman (IIT Madras)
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
