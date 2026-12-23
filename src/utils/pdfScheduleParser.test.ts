import { describe, expect, it, vi } from 'vitest';

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: vi.fn(),
}));

import {
  learnChairRole,
  learnVenueAlias,
  normalizeScheduleLines,
  parseScheduleText,
} from './pdfScheduleParser';

describe('parseScheduleText', () => {
  it('extracts days, speakers, moderators/chairs/introducers, normalized venues, and separates posters', () => {
    const raw = `
Day 1 · 10 Dec 2026
9:00 AM - 10:00 AM | Opening Keynote: Silicon Photonics | Auditorium 1 (Main) | Prof. Rao | Moderator: Dr. Iyer
10:30-11:30 | Ultrafast Fiber Lasers | Aud 1 | Dr. Mehta | Introduced by Prof. Nair
11:30-12:30 | Quantum Circuits | Seminar Room 2
Speaker: Dr. Sen
Convener: Prof. Verma
14:00-15:30 | Student Poster Session | Poster Hall
P-01 | Speckle Reduction in Full-Field OCT — Asha Raman (IIT Madras)
Board #2 | Tunable Fiber Bragg Gratings - Rohan Das, IISc Bengaluru
Day 2 · 11 Dec 2026
2:00 PM to 3:00 PM | Closing Ceremony & Awards | Auditorium-1
    `.trim();

    const result = parseScheduleText(raw);

    expect(result.stats.sessionCount).toBe(5);
    expect(result.stats.dayCount).toBe(2);
    expect(result.stats.posterCount).toBe(2);
    expect(result.stats.chairsDetected).toBe(3);
    expect(result.stats.speakersDetected).toBe(3);

    // Day assignments
    expect(result.sessions[0].day).toBe(1);
    expect(result.sessions[4].day).toBe(2);

    // 12h -> 24h time normalization
    expect(result.sessions[0].start).toBe('09:00');
    expect(result.sessions[0].end).toBe('10:00');
    expect(result.sessions[4].start).toBe('14:00');
    expect(result.sessions[4].end).toBe('15:00');

    // Chairs / Moderators / Introducers / Conveners
    expect(result.sessions[0].chair).toBe('Dr. Iyer');
    expect(result.sessions[1].chair).toBe('Prof. Nair');
    expect(result.sessions[2].chair).toBe('Prof. Verma');
    expect(result.sessions[2].speaker).toBe('Dr. Sen');

    // Venue clustering: "Auditorium 1 (Main)", "Aud 1", and "Auditorium-1" collapse into one canonical venue
    expect(result.venues.length).toBe(3);
    expect(result.sessions[0].venue).toBe(result.sessions[1].venue);
    expect(result.sessions[1].venue).toBe(result.sessions[4].venue);

    // Poster session stays on timeline; individual posters are separated
    expect(result.sessions[3].category).toBe('poster');
    expect(result.posters).toHaveLength(2);
    expect(result.posters[0].board).toBe('P-01');
    expect(result.posters[0].presenter).toBe('Asha Raman');
    expect(result.posters[0].college).toBe('IIT Madras');
    expect(result.posters[1].presenter).toBe('Rohan Das');
    expect(result.posters[1].college).toBe('IISc Bengaluru');
  });

  it('auto-numbers sequential dates when explicit Day N labels are absent', () => {
    const raw = `
Thu, 10 Dec 2026
09:30-10:30 Plenary Talk @ Main Hall by Prof. Keller
Fri, 11 Dec 2026
10:00-11:00 Panel Discussion @ Seminar Room 1 | Moderator: Dr. Bose
    `.trim();

    const result = parseScheduleText(raw);
    expect(result.sessions).toHaveLength(2);
    expect(result.sessions[0].day).toBe(0);
    expect(result.sessions[1].day).toBe(1);
    expect(result.sessions[0].category).toBe('keynote');
    expect(result.sessions[1].chair).toBe('Dr. Bose');
  });

  it('normalizeScheduleLines outputs structured pipe lines preserving day headers, chairs, and posters', () => {
    const raw = `
Day 1 · 10 Dec 2026
09:00-10:00 | Keynote | Hall A | Prof. Rao | Chair: Dr. Iyer
14:00-15:00 | Poster Session | Foyer
P-01 | Optical Tweezers — Meera Nair (IITB)
    `.trim();

    const text = normalizeScheduleLines(raw);
    expect(text).toContain('Day 1 · 10 Dec 2026');
    expect(text).toContain('Chair: Dr. Iyer');
    expect(text).toContain('P-01 | Optical Tweezers | Meera Nair | IITB');
  });

  it('parses the generated demo-schedule.pdf extracted text accurately', () => {
    const raw = `PHOTONICS & OPTICS SYMPOSIUM 2026
Demo Programme Schedule - 5 Venues, 2 Days
Day 1 - 10 Dec 2026
08:30-09:00 | Delegate Registration & Coffee | Convention Foyer
09:00 AM - 10:00 AM | Opening Keynote: Integrated Silicon Photonics | Auditorium 1 (Main) | Prof. K. Rao | Moderator: Dr. Priya Iyer
10:15-11:15 | Ultrafast Fiber Lasers | Aud 1 | Dr. Rohan Mehta | Introduced by Prof. Meera Nair
10:15-11:15 | Quantum Key Distribution Networks | Seminar Room 2
Speaker: Prof. Anil Prabhakar
Session Chair: Dr. Kavitha Sundaram
11:15-11:45 | Tea Break | Exhibition Area
11:45-13:00 | Nanophotonics & Metasurfaces | Lecture Hall 3 | Dr. Ishii Satoshi | Convener: Prof. Ravi Pant
14:00-15:30 | Student Poster Session | Poster Hall
P-01 | Speckle Reduction in Full-Field OCT - Asha Raman (IIT Madras)
P-02 | Label-Free Raman Microspectroscopy - Dr. Kavitha Sundaram (IISc Bengaluru)
P-03 | Portable Smartphone Fluorescence Reader - Harshini Reddy (IIT Hyderabad)
Board #4 | Photoacoustic Microvascular Imaging - Nikhil Chatterjee, IIT Kharagpur
Paper ID: 42 | Adaptive Optics Two-Photon Microscopy - Meghana Deshmukh (IIT Bombay)
Day 2 - 11 Dec 2026
09:30 AM - 10:30 AM | Plenary Talk: Semiconductor Nanostructures | Auditorium-1
Speaker: Prof. Chennupati Jagadish
Chair: Prof. B. S. Murty
11:00-12:00 | AI for Photonics & Neuromorphic Computing | Seminar Room 2 | Prof. Daniel Brunner | Host: Dr. Vishwa Pal
14:00-15:00 | Industry-Academia Panel Discussion | Auditorium 2 | Prof. Donna Strickland | Facilitator: Dr. Senthil Murugan
16:00-17:00 | Closing Ceremony & Award Distribution | Auditorium 1 (Main) | Chief Guest: Prof. Ajoy Ghatak`;
    const result = parseScheduleText(raw);

    expect(result.stats.dayCount).toBe(2);
    expect(result.stats.posterCount).toBe(5);
    expect(result.stats.sessionCount).toBe(11);
    expect(result.posters.every((p) => p.presenter !== 'TBA')).toBe(true);
  });

  it('parses the messy multi-column unstructured demo PDF and filters noise', () => {
    const raw = `DRAFT PROGRAMME - SUBJECT TO CHANGE
National Optics & Photonics Meet 2026
https://www.optics-meet-demo.org
Thursday, December 10, 2026
9:30am - 10:30am Keynote on Quantum Optics by Prof. Elena Rostova at Main Auditorium
Introduced by Dr. Arun Kumar
TRACK A - Main Aud.
10.30 - 11.45 AM Ultrafast Lasers
Speaker: Dr. Sanjay Verma
Chair: Prof. Latha Menon
TRACK B - Sem. Rm 2
10.30 - 11.45 AM Silicon Photonics
Speaker: Dr. Kiran Desai
Moderator: Prof. R. Kapoor
12:00 - 1:00 PM Lunch Break @ Dining Lawn
2 PM to 3:30 PM Panel: Women in Photonics at Seminar Room 2 (Facilitator: Dr. Nidhi Shah)
4:00 - 5:30 PM Poster Presentation Session - Exhibition Hall
- [P12] Silicon Waveguide Sensors by Priya Nair, IISc
- 14. Tunable Micro-Ring Resonators - Vikram Rao (IIT Delhi)
- [P15] Fiber Laser Cooling - Sneha Joshi (TIFR)
Page 1 of 2
Friday, December 11, 2026
10:00am - 11:00am Biophotonics & Medical Imaging by Prof. Vivek Iyer @ Rm 201
Programme Anchor: Dr. Meenakshi Rao
11:30 - 12:30 PM Quantum Sensing Workshop at Room 201
Speaker: Dr. Ajay Krishnan
2:00 PM onwards Valedictory & Closing Ceremony @ Main Auditorium
Chief Guest: Prof. S. Chandrasekhar
Page 2 of 2`;
    const result = parseScheduleText(raw);

    expect(result.stats.dayCount).toBe(2);
    expect(result.stats.sessionCount).toBe(9);
    expect(result.stats.posterCount).toBe(3);

    // Fuzzy venue clustering: "Main Aud." -> "Main Auditorium", "Sem. Rm 2" -> "Seminar Room 2", "Rm 201" -> "Room 201"
    expect(result.venues).toContain('Main Auditorium');
    expect(result.venues).toContain('Seminar Room 2');
    expect(result.venues).toContain('Room 201');
    expect(result.venues).not.toContain('Main Aud.');
    expect(result.venues).not.toContain('Sem. Rm 2');
    expect(result.venues).not.toContain('Rm 201');

    // Time normalization for messy formats
    expect(result.sessions.find((s) => s.title.includes('Ultrafast'))?.start).toBe('10:30');
    expect(result.sessions.find((s) => s.title.includes('Ultrafast'))?.end).toBe('11:45');
    expect(result.sessions.find((s) => s.title.includes('Lunch'))?.start).toBe('12:00');
    expect(result.sessions.find((s) => s.title.includes('Lunch'))?.end).toBe('13:00');
    expect(result.sessions.find((s) => s.title.includes('Women in Photonics'))?.start).toBe('14:00');
    expect(result.sessions.find((s) => s.title.includes('Poster'))?.start).toBe('16:00');
    expect(result.sessions.find((s) => s.title.includes('Valedictory'))?.start).toBe('14:00');

    // Chairs/roles from messy phrasing
    expect(result.sessions.find((s) => s.title.includes('Quantum Optics'))?.chair).toBe('Dr. Arun Kumar');
    expect(result.sessions.find((s) => s.title.includes('Women in Photonics'))?.chair).toBe('Dr. Nidhi Shah');
    expect(result.sessions.find((s) => s.title.includes('Biophotonics'))?.chair).toBe('Dr. Meenakshi Rao');
    expect(result.sessions.find((s) => s.title.includes('Valedictory'))?.chair).toBe('Prof. S. Chandrasekhar');

    // Posters extracted cleanly from bullets & numbered lines
    expect(result.posters[0].presenter).toBe('Priya Nair');
    expect(result.posters[1].presenter).toBe('Vikram Rao');
    expect(result.posters[2].presenter).toBe('Sneha Joshi');
  });

  it('learns custom venue aliases and chair role phrases for future uploads', () => {
    window.localStorage.clear();
    learnVenueAlias('Big Dome', 'Main Auditorium');
    learnChairRole('stage steward');

    const raw = '10:00-11:00 | Future Optics | Big Dome | Prof. X | Stage Steward: Dr. Y';
    const result = parseScheduleText(raw);
    expect(result.sessions[0].venue).toBe('Main Auditorium');
    expect(result.sessions[0].chair).toBe('Dr. Y');
  });
});
