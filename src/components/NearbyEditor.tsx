import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { NearbySpot } from '../data/conferenceData';

interface Props {
  spots: NearbySpot[];
  setSpots: React.Dispatch<React.SetStateAction<NearbySpot[]>>;
}

const TONES: NearbySpot['tone'][] = ['green', 'blue', 'amber', 'teal', 'neutral'];
const ACCENT: Record<NearbySpot['tone'], string> = {
  green: '#15703A', blue: '#1D4ED8', amber: '#9A4A06', teal: '#0A6C86', neutral: '#55555B',
};
const field: React.CSSProperties = { minHeight: 40, padding: '0 10px', fontSize: 13, width: '100%' };

/** Edit the "Nearby & refreshments" places attendees see. */
export const NearbyEditor: React.FC<Props> = ({ spots, setSpots }) => {
  const [openId, setOpenId] = useState<string | null>(null);

  const patch = (id: string, change: Partial<NearbySpot>) =>
    setSpots((prev) => prev.map((s) => (s.id === id ? { ...s, ...change } : s)));

  const add = () => {
    const id = `nb-${Date.now()}`;
    setSpots((prev) => [
      ...prev,
      { id, title: 'New place', subtitle: '', badge: 'Open', tone: 'green', accent: ACCENT.green, mapsUrl: '' },
    ]);
    setOpenId(id);
  };

  return (
    <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Nearby &amp; refreshments ({spots.length})</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            Cafés, shops, tea points and other useful places. Attendees see these on the Nearby tab.
          </div>
        </div>
        <button type="button" className="tactile-btn btn-primary" style={{ borderRadius: 999 }} onClick={add}>
          <Plus size={15} /> Add place
        </button>
      </div>

      {spots.length === 0 && <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No places yet.</div>}

      {spots.map((s) => {
        const open = s.id === openId;
        return (
          <div key={s.id} style={{ border: '0.5px solid var(--color-border-default)', borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px' }}>
              <button type="button" onClick={() => setOpenId(open ? null : s.id)} style={{ flex: 1, minWidth: 0, textAlign: 'left' }} aria-expanded={open}>
                <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.subtitle || 'No details yet'}</div>
              </button>
              <button type="button" className="tactile-btn btn-outline" style={{ minHeight: 32, padding: '0 8px', borderRadius: 8 }} aria-label={`Delete ${s.title}`} onClick={() => setSpots((prev) => prev.filter((x) => x.id !== s.id))}>
                <Trash2 size={14} />
              </button>
            </div>
            {open && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 12px 12px' }}>
                <input className="ds-input" style={field} value={s.title} onChange={(e) => patch(s.id, { title: e.target.value })} placeholder="Name" aria-label="Name" />
                <input className="ds-input" style={field} value={s.subtitle} onChange={(e) => patch(s.id, { subtitle: e.target.value })} placeholder="Details, e.g. High tea at 16:30 · 2 min walk" aria-label="Details" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input className="ds-input" style={field} value={s.badge} onChange={(e) => patch(s.id, { badge: e.target.value })} placeholder="Badge, e.g. Open" aria-label="Badge" />
                  <select className="ds-input" style={field} value={s.tone} onChange={(e) => { const tone = e.target.value as NearbySpot['tone']; patch(s.id, { tone, accent: ACCENT[tone] }); }} aria-label="Colour">
                    {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <input className="ds-input" style={field} value={s.mapsUrl ?? ''} onChange={(e) => patch(s.id, { mapsUrl: e.target.value })} placeholder="Google Maps link (optional)" aria-label="Google Maps link" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
