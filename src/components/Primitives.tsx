import React from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coffee,
  Info,
  LayoutGrid,
  MessageSquare,
  Mic,
  Presentation,
  Radio,
  RefreshCw,
  Search,
  WifiOff,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';

export type PillTone = 'green' | 'blue' | 'amber' | 'teal' | 'indigo' | 'violet' | 'danger' | 'live' | 'neutral';

export const StatusPill: React.FC<{ tone?: PillTone; children: React.ReactNode }> = ({
  tone = 'neutral',
  children,
}) => <span className={`status-pill tone-${tone}`}>{children}</span>;

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'destructive';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
}

/** Standard Design System Button (48px primary/destructive, 44px secondary/tertiary). */
export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  loading = false,
  fullWidth = false,
  disabled,
  className = '',
  style,
  children,
  ...rest
}) => (
  <button
    type={rest.type ?? 'button'}
    disabled={disabled || loading}
    className={`ds-btn ds-btn-${variant} ${className}`.trim()}
    style={{ width: fullWidth ? '100%' : undefined, ...style }}
    aria-busy={loading || undefined}
    {...rest}
  >
    {loading ? <span className="ds-btn-spinner" aria-label="Loading" /> : children}
  </button>
);

interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  helperText?: string;
  errorText?: string;
  onClear?: () => void;
}

/** Standard 48px Input with label above, clear button, and icon+text error below. */
export const Input: React.FC<InputProps> = ({
  label,
  helperText,
  errorText,
  onClear,
  id,
  value,
  className = '',
  ...rest
}) => {
  const inputId = id ?? `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const hasValue = typeof value === 'string' ? value.length > 0 : Boolean(value);
  return (
    <div className="ds-field">
      <label className="ds-field-label" htmlFor={inputId}>
        {label}
      </label>
      <div className="ds-input-wrap">
        <input
          id={inputId}
          value={value}
          aria-invalid={Boolean(errorText) || undefined}
          className={`ds-input ${onClear && hasValue ? 'has-clear' : ''} ${errorText ? 'is-error' : ''} ${className}`.trim()}
          {...rest}
        />
        {onClear && hasValue && !rest.disabled && (
          <button
            type="button"
            className="ds-input-clear"
            onClick={onClear}
            aria-label={`Clear ${label}`}
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        )}
      </div>
      {errorText ? (
        <span className="ds-field-error" role="alert">
          <AlertCircle size={14} strokeWidth={1.75} aria-hidden="true" />
          {errorText}
        </span>
      ) : helperText ? (
        <span className="ds-field-helper">{helperText}</span>
      ) : null}
    </div>
  );
};

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
}

/** Standard 44px Search field with clear action. */
export const SearchField: React.FC<SearchFieldProps> = ({
  value,
  onChange,
  placeholder = 'Search…',
  ariaLabel = 'Search',
}) => (
  <div className="ds-search-wrap">
    <Search size={18} strokeWidth={1.75} className="ds-search-icon" aria-hidden="true" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="ds-search-input"
    />
    {value && (
      <button
        type="button"
        className="ds-input-clear"
        onClick={() => onChange('')}
        aria-label="Clear search"
      >
        <X size={18} strokeWidth={1.75} />
      </button>
    )}
  </div>
);

export type StatusType =
  | 'Live'
  | 'Upcoming'
  | 'Changed'
  | 'Cancelled'
  | 'Full'
  | 'Available'
  | 'Synced'
  | 'Pending sync'
  | 'Offline'
  | 'Verified'
  | 'Needs review';

const STATUS_CONFIG: Record<StatusType, { tone: PillTone; Icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }> = {
  Live: { tone: 'live', Icon: Radio },
  Upcoming: { tone: 'blue', Icon: Clock },
  Changed: { tone: 'amber', Icon: AlertTriangle },
  Cancelled: { tone: 'danger', Icon: XCircle },
  Full: { tone: 'danger', Icon: AlertCircle },
  Available: { tone: 'green', Icon: CheckCircle2 },
  Synced: { tone: 'green', Icon: CheckCircle2 },
  'Pending sync': { tone: 'amber', Icon: RefreshCw },
  Offline: { tone: 'amber', Icon: WifiOff },
  Verified: { tone: 'green', Icon: CheckCircle2 },
  'Needs review': { tone: 'amber', Icon: AlertTriangle },
};

/** Status indicator — always icon + label + tint background (never colour alone). */
export const StatusIndicator: React.FC<{ status: StatusType; label?: string }> = ({ status, label }) => {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.Icon;
  return (
    <span className={`ds-status-indicator tone-${cfg.tone}`}>
      <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
      <span>{label ?? status}</span>
    </span>
  );
};

export type StandardSessionCategory =
  | 'Plenary'
  | 'Invited talk'
  | 'Oral'
  | 'Poster'
  | 'Workshop'
  | 'Social/break';

const CATEGORY_CONFIG: Record<
  StandardSessionCategory,
  { tone: PillTone; Icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }
> = {
  Plenary: { tone: 'indigo', Icon: Mic },
  'Invited talk': { tone: 'teal', Icon: Presentation },
  Oral: { tone: 'blue', Icon: MessageSquare },
  Poster: { tone: 'violet', Icon: LayoutGrid },
  Workshop: { tone: 'amber', Icon: Wrench },
  'Social/break': { tone: 'green', Icon: Coffee },
};

/** Session category badge — always icon + label. */
export const SessionCategoryBadge: React.FC<{ category: StandardSessionCategory }> = ({ category }) => {
  const cfg = CATEGORY_CONFIG[category];
  const Icon = cfg.Icon;
  return (
    <span className={`ds-status-indicator tone-${cfg.tone}`}>
      <Icon size={14} strokeWidth={1.75} aria-hidden="true" />
      <span>{category}</span>
    </span>
  );
};

/** Avatar (32 / 40 / 56 / 96) with initials fallback — never a blank circle. */
export const Avatar: React.FC<{ name: string; size?: 32 | 40 | 56 | 96; src?: string }> = ({
  name,
  size = 40,
  src,
}) => {
  const initials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '?';
  const fontSize = size >= 96 ? '1.75rem' : size >= 56 ? '1.125rem' : size >= 40 ? '0.875rem' : '0.75rem';
  return (
    <span
      className="ds-avatar"
      style={{ width: size, height: size, fontSize }}
      aria-label={name}
    >
      {src ? <img src={src} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
    </span>
  );
};

/** Illustration-free Empty State: Lucide icon, one-line reason, optional single action. */
export const EmptyState: React.FC<{
  icon: React.ReactNode;
  reason: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon, reason, actionLabel, onAction }) => (
  <div className="ds-empty-state">
    <div style={{ color: 'var(--color-text-tertiary)' }} aria-hidden="true">
      {icon}
    </div>
    <p style={{ margin: 0, fontSize: 'var(--text-subhead)', color: 'var(--color-text-secondary)' }}>{reason}</p>
    {actionLabel && onAction && (
      <Button variant="secondary" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </div>
);

/** Layout Skeleton placeholder. */
export const SkeletonBlock: React.FC<{ height?: number; width?: string | number }> = ({
  height = 20,
  width = '100%',
}) => <div className="ds-skeleton" style={{ height, width }} aria-hidden="true" />;

/** Persistent Offline Banner. */
export const OfflineBanner: React.FC<{ lastUpdated: string; onRetry?: () => void }> = ({ lastUpdated, onRetry }) => (
  <div className="ds-offline-banner" role="status">
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <WifiOff size={16} strokeWidth={1.75} aria-hidden="true" />
      <span>Offline – showing saved data, last updated {lastUpdated}</span>
    </span>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        style={{
          minHeight: 44,
          padding: '0 14px',
          borderRadius: 999,
          background: 'var(--color-bg-surface)',
          color: 'var(--color-text-primary)',
          fontWeight: 600,
          fontSize: 'var(--text-caption)',
        }}
      >
        Retry
      </button>
    )}
  </div>
);

/** Persistent Demo Data Label. */
export const DemoBadge: React.FC<{ label?: string }> = ({ label = 'Demo data' }) => (
  <span className="ds-demo-badge">
    <Info size={14} strokeWidth={1.75} aria-hidden="true" />
    <span>{label}</span>
  </span>
);

export const PhotonicsMark: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true">
    <path d="M14 4L22 22H6L14 4Z" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
    <path d="M5 14H10" stroke="#A5F3FC" strokeWidth="2" strokeLinecap="round" />
    <path d="M18 12L24 10" stroke="#A5F3FC" strokeWidth="2" strokeLinecap="round" />
    <path d="M19 16L24 18" stroke="#A5F3FC" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const QrPattern: React.FC<{ size?: number; value?: string }> = ({ size = 136, value }) => {
  const real = React.useMemo(() => {
    if (!value) return null;
    try {
      const qr = QRCode.create(value, { errorCorrectionLevel: 'M' });
      const n = qr.modules.size as number;
      const data = qr.modules.data as Uint8Array;
      let d = '';
      for (let y = 0; y < n; y += 1) {
        for (let x = 0; x < n; x += 1) {
          if (data[y * n + x]) d += `M${x + 2} ${y + 2}h1v1h-1z`;
        }
      }
      return { n: n + 4, d };
    } catch {
      return null;
    }
  }, [value]);

  if (real) {
    return (
      <svg width={size} height={size} viewBox={`0 0 ${real.n} ${real.n}`} shapeRendering="crispEdges" aria-label={`QR code ${value}`}>
        <rect width={real.n} height={real.n} fill="#FFFFFF" />
        <path fill="#0B3A4B" d={real.d} />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 29 29" fill="none" aria-label="Attendee QR Pass">
    <rect width="29" height="29" fill="#FFFFFF" />
    <path
      fill="#0B3A4B"
      d="M2 2h7v7H2V2zm1 1v5h5V3H3zm1 1h3v3H4V4zm16-2h7v7h-7V2zm1 1v5h5V3h-5zm1 1h3v3h-3V4zM2 20h7v7H2v-7zm1 1v5h5v-5H3zm1 1h3v3H4v-3zm7-19h2v2h-2V3zm3 0h2v2h-2V3zm-2 3h2v3h-2V6zm3 1h2v2h-2V7zm-5 3h3v2h-3v-2zm4 1h2v2h-2v-2zm3 0h2v3h-2v-3zM4 11h2v2H4v-2zm3 0h3v2H7v-2zm-4 3h2v3H3v-3zm4 1h2v2H7v-2zm3-2h3v3h-3v-3zm4 2h3v2h-3v-2zm4-1h2v3h-2v-3zm3 1h2v2h-2v-2zm-8 4h2v2h-2v-2zm3 1h3v2h-3v-2zm4-1h2v3h-2v-3zm3 2h2v2h-2v-2zm-9 3h2v2h-2v-2zm4 0h3v3h-3v-3zm4 1h2v2h-2v-2zm-8 2h2v2h-2v-2zm7 0h3v2h-3v-2z"
    />
  </svg>
);
};
