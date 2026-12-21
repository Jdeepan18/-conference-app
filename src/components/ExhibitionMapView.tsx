import React, { useMemo, useState } from 'react';
import { Search, MapPin } from 'lucide-react';
import type { RoleInvite } from '../data/conferenceData';
import { ExhibitionMap } from './ExhibitionMap';

interface Props {
  exhibitors: RoleInvite[];
  map: string | null;
  highlightEmail?: string;
}

/** Attendee view: floor plan when uploaded, otherwise a plain list of booth numbers. */
export const ExhibitionMapView: React.FC<Props> = ({ exhibitors, map, highlightEmail }) => {
  const [q, setQ] = useState('');
  const mine = exhibitors.find((e) => highlightEmail && e.email.toLowerCase() === highlightEmail.toLowerCase());
  const [selectedId, setSelectedId] = useState<string | null>(mine?.id ?? null);

  const sorted = useMemo(
    () => [...exhibitors].sort((a, b) => (a.boothNumber ?? '~').localeCompare(b.boothNumber ?? '~', undefined, { numeric: true })),
    [exhibitors]
  );
  const list = sorted.filter((e) => {
    const t = q.trim().toLowerCase();
    return !t || (e.name ?? '').toLowerCase().includes(t) || (e.boothNumber ?? '').toLowerCase().includes(t);
  });
  const selected = exhibitors.find((e) => e.id === selectedId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Exhibition</h2>

      {mine && (
        <div className="surface-card" style={{ padding: '10px 14px', fontSize: 13 }}>
          <strong>Your booth:</strong> {mine.boothNumber ? `Booth ${mine.boothNumber}` : 'to be allotted'}
        </div>
      )}

      {map ? (
        <ExhibitionMap map={map} exhibitors={exhibitors} selectedId={selectedId} onSelect={setSelectedId} />
      ) : (
        <div className="surface-card" style={{ padding: 14, fontSize: 13, color: 'var(--color-text-secondary)' }}>
          The floor plan isn't available yet. Find booths by number below.
        </div>
      )}

      {selected && (
        <div className="surface-card" style={{ padding: '10px 14px' }}>
          <div style={{ fontWeight: 700 }}>{selected.name ?? selected.email}</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
            {selected.boothNumber ? `Booth ${selected.boothNumber}` : 'Booth to be allotted'}
            {map && !selected.boothPos ? ' · not marked on the map yet' : ''}
          </div>
        </div>
      )}

      <div style={{ position: 'relative' }}>
        <Search size={15} style={{ position: 'absolute', left: 12, top: 14, color: 'var(--color-text-tertiary)' }} />
        <input className="ds-search-input" style={{ width: '100%', minHeight: 44, paddingLeft: 36, fontSize: 14 }} placeholder="Search company or booth" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exhibitors" />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {list.length === 0 && <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No exhibitors match.</div>}
        {list.map((ex) => (
          <button
            key={ex.id}
            type="button"
            className="ds-list-row"
            onClick={() => setSelectedId(ex.id)}
            style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 2px', textAlign: 'left', width: '100%' }}
          >
            <span className="expo-badge">{ex.boothNumber || '—'}</span>
            <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.name ?? ex.email}</span>
            {map && ex.boothPos && <MapPin size={15} color="var(--color-action-primary)" />}
          </button>
        ))}
      </div>
    </div>
  );
};
