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
        <div
          className="surface-card"
          aria-label="Exhibition booth block mini-map"
          style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 700 }}>Booth Mini-Map</div>
            <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>
              {exhibitors.length} booth{exhibitors.length === 1 ? '' : 's'} · tap a block to inspect
            </div>
          </div>

          {sorted.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              No booths assigned yet.
            </div>
          ) : (
            (() => {
              const groups = new Map<string, RoleInvite[]>();
              for (const ex of sorted) {
                const match = (ex.boothNumber ?? '').trim().match(/^([A-Za-z]+)/);
                const rowKey = match ? `Row ${match[1].toUpperCase()}` : 'General Area';
                const bucket = groups.get(rowKey) ?? [];
                bucket.push(ex);
                groups.set(rowKey, bucket);
              }
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {Array.from(groups.entries()).map(([rowLabel, items]) => (
                    <div key={rowLabel} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: 'var(--color-text-tertiary)' }}>
                        {rowLabel}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 8 }}>
                        {items.map((ex) => {
                          const isSelected = ex.id === selectedId;
                          const isMine = ex.id === mine?.id;
                          return (
                            <button
                              key={ex.id}
                              type="button"
                              onClick={() => setSelectedId(ex.id)}
                              aria-label={`${ex.name ?? ex.email}, booth ${ex.boothNumber || 'unassigned'}`}
                              style={{
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 2,
                                minHeight: 58,
                                padding: '6px 4px',
                                borderRadius: 10,
                                border: isSelected
                                  ? '2px solid var(--color-action-primary)'
                                  : isMine
                                    ? '2px solid #0e7490'
                                    : '1px solid var(--color-border-default)',
                                background: isSelected
                                  ? 'var(--color-action-primary-tint)'
                                  : isMine
                                    ? '#ecfeff'
                                    : 'var(--color-bg-page)',
                                color: 'var(--color-text-primary)',
                                cursor: 'pointer',
                              }}
                            >
                              <span style={{ fontSize: 12, fontWeight: 800 }}>
                                {ex.boothNumber || '—'}
                              </span>
                              <span
                                style={{
                                  fontSize: 10,
                                  color: 'var(--color-text-secondary)',
                                  maxWidth: '100%',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {isMine ? 'You' : (ex.name ?? ex.email).split(' ')[0]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <div
                    style={{
                      marginTop: 2,
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: '1px dashed var(--color-border-default)',
                      textAlign: 'center',
                      fontSize: 10,
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      color: 'var(--color-text-tertiary)',
                      textTransform: 'uppercase',
                    }}
                  >
                    ▲ Main Entrance / Aisle ▲
                  </div>
                </div>
              );
            })()
          )}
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
