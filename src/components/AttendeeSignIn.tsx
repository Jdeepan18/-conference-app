import React, { useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { PhotonicsMark } from './Primitives';

export interface AttendeeProfileInput {
  name: string;
  email: string;
  phone: string;
  college: string;
  location: string;
  role: string;
  researchFocus: string;
  googleScholar?: string;
  orcid?: string;
  linkedin?: string;
}

export const USER_PROFILE_KEY = 'astro26_user_profile_v1';

export function loadStoredUserProfile(): AttendeeProfileInput | null {
  try {
    const raw = window.localStorage.getItem(USER_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AttendeeProfileInput>;
    if (!parsed.name || !parsed.email) return null;
    return {
      name: parsed.name,
      email: parsed.email,
      phone: parsed.phone ?? '',
      college: parsed.college ?? '',
      location: parsed.location ?? '',
      role: parsed.role ?? 'PhD Scholar',
      researchFocus: parsed.researchFocus ?? '',
      googleScholar: parsed.googleScholar ?? '',
      orcid: parsed.orcid ?? '',
      linkedin: parsed.linkedin ?? '',
    };
  } catch {
    return null;
  }
}

export function saveStoredUserProfile(profile: AttendeeProfileInput): void {
  try {
    window.localStorage.setItem(USER_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function clearStoredUserProfile(): void {
  try {
    window.localStorage.removeItem(USER_PROFILE_KEY);
  } catch {
    // ignore storage errors
  }
}

interface AttendeeSignInProps {
  onComplete: (profile: AttendeeProfileInput) => void;
}

const ROLE_OPTIONS = [
  'Student',
  'PhD Scholar',
  'Postdoctoral Researcher',
  'Faculty / Professor',
  'Scientist / Researcher',
  'Industry Professional',
  'Independent Researcher',
];

export const AttendeeSignIn: React.FC<AttendeeSignInProps> = ({ onComplete }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [college, setCollege] = useState('');
  const [location, setLocation] = useState('');
  const [role, setRole] = useState('PhD Scholar');
  const [researchFocus, setResearchFocus] = useState('');
  const [googleScholar, setGoogleScholar] = useState('');
  const [orcid, setOrcid] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedCollege = college.trim();
    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!trimmedCollege) {
      setError('Please enter your college, university, or organisation.');
      return;
    }
    setError(null);
    const profile: AttendeeProfileInput = {
      name: trimmedName,
      email: trimmedEmail,
      phone: phone.trim(),
      college: trimmedCollege,
      location: location.trim(),
      role,
      researchFocus: researchFocus.trim(),
      googleScholar: googleScholar.trim(),
      orcid: orcid.trim(),
      linkedin: linkedin.trim(),
    };
    saveStoredUserProfile(profile);
    onComplete(profile);
  };

  return (
    <div
      className="app-shell"
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        background: 'var(--color-bg-page)',
      }}
    >
      <div
        className="surface-card"
        style={{
          width: '100%',
          maxWidth: 440,
          padding: '28px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
          borderRadius: 24,
        }}
      >
        {/* Brand header */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10 }}>
          <span
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'var(--color-bg-brand)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 8px 20px -6px rgba(11, 58, 75, 0.35)',
            }}
          >
            <PhotonicsMark size={26} />
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: 'var(--color-text-brand)', letterSpacing: '0.04em' }}>
              <Sparkles size={13} />
              <span>CONFERENCE APP</span>
            </div>
            <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Sign in &amp; set up profile
            </h1>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-secondary)', lineHeight: 1.45 }}>
              Enter your details to create your attendee profile, QR card, and personal schedule.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Full name *
            <input
              type="text"
              name="name"
              required
              autoComplete="name"
              placeholder="e.g. Dr. Priya Nair"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="ds-input"
              style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Email address *
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="you@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="ds-input"
              style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            College / Institution *
            <input
              type="text"
              name="college"
              required
              autoComplete="organization"
              placeholder="e.g. IIT Madras"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="ds-input"
              style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
            />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              Phone (optional)
              <input
                type="tel"
                name="phone"
                autoComplete="tel"
                placeholder="+91 98..."
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="ds-input"
                style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              City (optional)
              <input
                type="text"
                name="location"
                autoComplete="address-level2"
                placeholder="e.g. Chennai"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="ds-input"
                style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
              />
            </label>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Academic / Professional designation
            <select
              name="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="ds-input"
              style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <span style={{ fontSize: 11.5, fontWeight: 400, color: 'var(--color-text-tertiary)' }}>
              Your everyday title — separate from event roles like Presenter, Chair, or Volunteer inside a conference.
            </span>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Research interests (optional)
            <input
              type="text"
              name="researchFocus"
              placeholder="e.g. Astrophysics, Optics, Machine Learning"
              value={researchFocus}
              onChange={(e) => setResearchFocus(e.target.value)}
              className="ds-input"
              style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
            Google Scholar link (optional)
            <input
              type="url"
              name="googleScholar"
              placeholder="https://scholar.google.com/citations?user=..."
              value={googleScholar}
              onChange={(e) => setGoogleScholar(e.target.value)}
              className="ds-input"
              style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
            />
          </label>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              ORCID ID (optional)
              <input
                type="text"
                name="orcid"
                placeholder="0000-0002-..."
                value={orcid}
                onChange={(e) => setOrcid(e.target.value)}
                className="ds-input"
                style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
              />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12.5, fontWeight: 600, color: 'var(--color-text-primary)' }}>
              LinkedIn URL (optional)
              <input
                type="url"
                name="linkedin"
                placeholder="https://linkedin.com/in/..."
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                className="ds-input"
                style={{ minHeight: 44, padding: '0 12px', fontSize: 14, fontWeight: 400 }}
              />
            </label>
          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: '10px 12px',
                borderRadius: 10,
                fontSize: 13,
                background: 'rgba(220, 38, 38, 0.08)',
                color: '#b91c1c',
                border: '1px solid rgba(220, 38, 38, 0.25)',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="tactile-btn btn-primary"
            style={{ minHeight: 48, borderRadius: 14, fontSize: 15, fontWeight: 700, marginTop: 4 }}
          >
            <span>Get Started</span>
            <ArrowRight size={17} />
          </button>
        </form>

        <p style={{ margin: 0, fontSize: 12, color: 'var(--color-text-tertiary)', textAlign: 'center', lineHeight: 1.4 }}>
          Your details are saved locally on this device so you can start with a clean attendee workspace.
        </p>
      </div>
    </div>
  );
};
