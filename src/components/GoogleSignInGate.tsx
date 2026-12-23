import React, { useEffect, useRef, useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { APP_ENV } from '../config/env';
import {
  AuthSession,
  decodeGoogleJwt,
  loadGoogleIdentityScript,
  saveStoredAuth,
} from '../services/auth';
import {
  getConferenceBackend,
  getSupabaseGoogleSignInUrl,
} from '../services/conferenceApi';
import { PhotonicsMark } from './Primitives';

interface GoogleSignInGateProps {
  requiredRole: 'organiser' | 'admin';
  authSession: AuthSession | null;
  onAuthenticated: (session: AuthSession) => void;
  onSignOut: () => void;
  onBackToAttendee: () => void;
  children: React.ReactNode;
}

export const GoogleSignInGate: React.FC<GoogleSignInGateProps> = ({
  requiredRole,
  authSession,
  onAuthenticated,
  onSignOut,
  onBackToAttendee,
  children,
}) => {
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const backend = getConferenceBackend();
  const isSupabase = backend?.kind === 'supabase';
  const gateActive = Boolean(
    backend && (isSupabase || APP_ENV.isGoogleAuthConfigured)
  );

  const isAuthorized = (session: AuthSession | null): boolean => {
    if (!session) return false;
    if (requiredRole === 'admin') return session.role === 'admin';
    return session.role === 'admin' || session.role === 'organiser';
  };

  // Capture Supabase OAuth redirect token (#access_token=...) if returning from Google Sign-In.
  useEffect(() => {
    if (!isSupabase || !backend) return;
    const hash = window.location.hash || '';
    if (!hash.includes('access_token=')) return;
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const accessToken = params.get('access_token');
    const expiresIn = Number(params.get('expires_in') || 3600);
    if (!accessToken) return;

    setChecking(true);
    setError(null);
    const targetRoute = window.sessionStorage.getItem('ph26_post_auth_route') || `#/${requiredRole}`;
    window.sessionStorage.removeItem('ph26_post_auth_route');
    window.location.hash = targetRoute;

    backend
      .whoAmI(accessToken)
      .then((who) => {
        const nextSession: AuthSession = {
          idToken: accessToken,
          email: who.email,
          name: who.name || who.email.split('@')[0],
          role: who.role,
          expiresAt: Date.now() + expiresIn * 1000,
        };
        saveStoredAuth(nextSession);
        onAuthenticated(nextSession);
        const allowed =
          requiredRole === 'admin'
            ? nextSession.role === 'admin'
            : nextSession.role === 'admin' || nextSession.role === 'organiser';
        if (!allowed) {
          setError(
            `Signed in as ${nextSession.email} (${nextSession.role}), but this account does not have ${requiredRole} access for this conference.`
          );
        }
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Sign-in verification failed.');
      })
      .finally(() => setChecking(false));
  }, [isSupabase, backend, requiredRole, onAuthenticated]);

  useEffect(() => {
    if (!gateActive || isSupabase || isAuthorized(authSession)) return;
    let cancelled = false;

    loadGoogleIdentityScript()
      .then(() => {
        if (cancelled || !window.google?.accounts?.id || !buttonRef.current) return;
        window.google.accounts.id.initialize({
          client_id: APP_ENV.googleClientId,
          callback: async (response) => {
            setError(null);
            setChecking(true);
            try {
              const decoded = decodeGoogleJwt(response.credential);
              if (!decoded) {
                throw new Error('Could not read Google account details.');
              }
              const who = await backend!.whoAmI(response.credential);
              const nextSession: AuthSession = {
                idToken: response.credential,
                email: who.email,
                name: who.name || decoded.name,
                picture: decoded.picture,
                role: who.role,
                expiresAt: decoded.exp,
              };
              saveStoredAuth(nextSession);
              onAuthenticated(nextSession);
              const allowed =
                requiredRole === 'admin'
                  ? nextSession.role === 'admin'
                  : nextSession.role === 'admin' || nextSession.role === 'organiser';
              if (!allowed) {
                setError(
                  `Signed in as ${nextSession.email} (${nextSession.role}), but this account is not listed in the Sheet's Config tab for ${requiredRole} access.`
                );
              }
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Sign-in verification failed.');
            } finally {
              setChecking(false);
            }
          },
        });
        buttonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          text: 'signin_with',
          width: 280,
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load Google Sign-In.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [gateActive, authSession, backend, requiredRole, onAuthenticated]);

  // If no live Google Sheets + OAuth config is set, allow local demo mode cleanly.
  if (!gateActive || isAuthorized(authSession)) {
    return <>{children}</>;
  }

  return (
    <div
      className="app-shell"
      style={{ justifyContent: 'center', alignItems: 'center', padding: 20 }}
    >
      <div
        className="surface-card"
        style={{
          width: '100%',
          maxWidth: 440,
          padding: 28,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 16,
        }}
      >
        <span
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            background: 'var(--color-bg-brand)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <PhotonicsMark size={24} />
        </span>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, color: 'var(--color-text-brand)', fontSize: 12, fontWeight: 700 }}>
            {requiredRole === 'admin' ? <ShieldCheck size={14} /> : <Lock size={14} />}
            <span>{requiredRole === 'admin' ? 'Admin Console' : 'Organiser Studio'}</span>
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--color-text-primary)' }}>
            Sign in with Google
          </h1>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', margin: 0, lineHeight: 1.5 }}>
            {isSupabase
              ? `Sign in with Google. Only approved ${requiredRole === 'admin' ? 'platform admins' : 'organisers'} can open this portal.`
              : `Only approved ${requiredRole === 'admin' ? 'admin' : 'organiser'} email addresses listed in the conference Google Sheet can open this portal.`}
          </p>
        </div>

        {isSupabase ? (
          <button
            type="button"
            className="ds-btn ds-btn-primary"
            disabled={checking}
            onClick={() => {
              window.sessionStorage.setItem('ph26_post_auth_route', `#/${requiredRole}`);
              const redirectTo = `${window.location.origin}${window.location.pathname}`;
              window.location.href = getSupabaseGoogleSignInUrl(redirectTo);
            }}
            style={{ minHeight: 46, padding: '0 24px', borderRadius: 999, fontSize: 14, fontWeight: 700 }}
          >
            {checking ? 'Verifying…' : 'Continue with Google'}
          </button>
        ) : (
          <div ref={buttonRef} style={{ minHeight: 44, display: 'flex', justifyContent: 'center' }} />
        )}

        {checking && (
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
            {isSupabase ? 'Verifying access with Supabase…' : 'Verifying access with Google Sheet…'}
          </div>
        )}

        {error && (
          <div
            role="alert"
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: 10,
              fontSize: 13,
              background: 'var(--color-bg-danger-subtle, rgba(220,38,38,0.08))',
              color: 'var(--color-text-danger, #b91c1c)',
              border: '1px solid var(--color-border-danger, rgba(220,38,38,0.25))',
              textAlign: 'left',
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, width: '100%', justifyContent: 'center', flexWrap: 'wrap' }}>
          {authSession && (
            <button
              type="button"
              className="ds-btn ds-btn-tertiary"
              onClick={onSignOut}
              style={{ minHeight: 40, borderRadius: 12, fontSize: 13 }}
            >
              <LogOut size={14} /> Sign out ({authSession.email})
            </button>
          )}
          <button
            type="button"
            className="ds-btn ds-btn-secondary"
            onClick={onBackToAttendee}
            style={{ minHeight: 40, borderRadius: 12, fontSize: 13 }}
          >
            Open Attendee App
          </button>
        </div>
      </div>
    </div>
  );
};
