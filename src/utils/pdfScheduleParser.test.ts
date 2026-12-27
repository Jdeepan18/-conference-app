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
import { DEMO_SCHEDULE_TEXT } from '../data/conferenceData';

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

  it('parses the generated 3-day demo-schedule.pdf astrophysics & optics text accurately', () => {
    const result = parseScheduleText(DEMO_SCHEDULE_TEXT);

    expect(result.stats.dayCount).toBe(3);
    expect(result.stats.posterCount).toBe(15);
    expect(result.stats.sessionCount).toBe(49);

    for (const day of [1, 2, 3] as const) {
      const daySessions = result.sessions.filter((s) => s.day === day);
      expect(daySessions.length).toBeGreaterThanOrEqual(15);
      expect(daySessions.filter((s) => s.title.startsWith('Track A:')).length).toBe(5);
      expect(daySessions.filter((s) => s.title.startsWith('Track B:')).length).toBe(5);
    }

    expect(result.posters.every((p) => p.presenter !== 'TBA')).toBe(true);
    expect(result.sessions.filter((s) => s.category === 'keynote').length).toBeGreaterThanOrEqual(5);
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

  it('strips slot codes and promotes multi-line Title, Category, Venue, Speaker, and Chair from table PDFs', () => {
    const raw = `
PHOTONICS 2026 · DAY 0 (Pre-conference)
Wednesday, 9 December 2026
REG 08:00 – 09:00 Registration opens (08:00 onwards)
INA 09:00 – 10:00
CEREMONY
Inauguration
Auditorium 1
PLN 10:00 – 11:00
PLENARY LECTURE (NOBEL LAUREATE)
Title: From Nonlinear Optics to High-Intensity Laser Physics
Prof. Donna Strickland
University of Waterloo, Canada
Chair: Prof. B S Murty, Director IIT Hyderabad
TB1 11:00 – 11:30 Tea Break
LUN 13:00 – 14:00 Lunch Break
DIN 19:00 – 20:30 SPECIAL EVENT
Dinner
    `.trim();

    const result = parseScheduleText(raw);
    expect(result.sessions).toHaveLength(6);

    const reg = result.sessions[0];
    expect(reg.title).toBe('Registration opens (08:00 onwards)');
    expect(reg.category).toBe('break');

    const ina = result.sessions[1];
    expect(ina.title).toBe('Inauguration');
    expect(ina.venue).toBe('Auditorium 1');
    expect(ina.category).toBe('special');

    const pln = result.sessions[2];
    expect(pln.title).toBe('From Nonlinear Optics to High-Intensity Laser Physics');
    expect(pln.speaker).toBe('Prof. Donna Strickland');
    expect(pln.chair).toContain('Prof. B S Murty');
    expect(pln.category).toBe('keynote');

    const tb1 = result.sessions[3];
    expect(tb1.title).toBe('Tea Break');
    expect(tb1.category).toBe('break');

    const lun = result.sessions[4];
    expect(lun.title).toBe('Lunch Break');
    expect(lun.category).toBe('break');

    const din = result.sessions[5];
    expect(din.title).toBe('Dinner');
    expect(din.category).toBe('break');
  });
});
