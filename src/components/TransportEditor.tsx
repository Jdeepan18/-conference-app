import React, { useState } from 'react';
import { Plus, Trash2, ChevronUp, ChevronDown } from 'lucide-react';
import type { TransportRoute } from '../data/conferenceData';

interface Props {
  routes: TransportRoute[];
  setRoutes: React.Dispatch<React.SetStateAction<TransportRoute[]>>;
}

const TONES: TransportRoute['tone'][] = ['green', 'blue', 'amber', 'teal', 'neutral'];
const ACCENT: Record<TransportRoute['tone'], string> = {
  green: '#15703A', blue: '#1D4ED8', amber: '#9A4A06', teal: '#0A6C86', neutral: '#55555B',
};

const field: React.CSSProperties = { minHeight: 40, padding: '0 10px', fontSize: 13, width: '100%' };

/** Edit the "How to reach" routes attendees see: title, summary, steps, Maps link. */
export const TransportEditor: React.FC<Props> = ({ routes, setRoutes }) => {
  const [openId, setOpenId] = useState<string | null>(null);

  const patch = (id: string, change: Partial<TransportRoute>) =>
    setRoutes((prev) => prev.map((r) => (r.id === id ? { ...r, ...change } : r)));

  const move = (id: string, dir: -1 | 1) =>
    setRoutes((prev) => {
      const i = prev.findIndex((r) => r.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const add = () => {
    const id = `tr-${Date.now()}`;
    setRoutes((prev) => [
      ...prev,
      { id, title: 'New route', subtitle: 'From → To', badge: 'New', tone: 'teal', accent: ACCENT.teal, steps: ['Step 1'], mapsUrl: '' },
    ]);
    setOpenId(id);
  };

  return (
    <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>How to reach ({routes.length} routes)</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            These appear on the attendee Transport tab. Open a route to edit its steps and Maps link.
          </div>
        </div>
        <button type="button" className="tactile-btn btn-primary" style={{ borderRadius: 999 }} onClick={add}>
          <Plus size={15} /> Add route
        </button>
      </div>

      {routes.map((r, idx) => {
        const open = r.id === openId;
        return (
          <div key={r.id} style={{ border: '0.5px solid var(--color-border-default)', borderRadius: 14, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px' }}>
              <button type="button" onClick={() => setOpenId(open ? null : r.id)} style={{ flex: 1, minWidth: 0, textAlign: 'left' }} aria-expanded={open}>
                <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.title}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.subtitle}</div>
              </button>
              <button type="button" className="tactile-btn btn-outline" style={{ minHeight: 32, padding: '0 8px', borderRadius: 8 }} aria-label="Move up" disabled={idx === 0} onClick={() => move(r.id, -1)}><ChevronUp size={14} /></button>
              <button type="button" className="tactile-btn btn-outline" style={{ minHeight: 32, padding: '0 8px', borderRadius: 8 }} aria-label="Move down" disabled={idx === routes.length - 1} onClick={() => move(r.id, 1)}><ChevronDown size={14} /></button>
              <button type="button" className="tactile-btn btn-outline" style={{ minHeight: 32, padding: '0 8px', borderRadius: 8 }} aria-label={`Delete ${r.title}`} onClick={() => setRoutes((prev) => prev.filter((x) => x.id !== r.id))}><Trash2 size={14} /></button>
            </div>
            {open && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 12px 12px' }}>
                <input className="ds-input" style={field} value={r.title} onChange={(e) => patch(r.id, { title: e.target.value })} placeholder="Route title" aria-label="Route title" />
                <input className="ds-input" style={field} value={r.subtitle} onChange={(e) => patch(r.id, { subtitle: e.target.value })} placeholder="Short summary, e.g. Airport → Campus" aria-label="Summary" />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <input className="ds-input" style={field} value={r.badge} onChange={(e) => patch(r.id, { badge: e.target.value })} placeholder="Badge, e.g. Cheapest" aria-label="Badge" />
                  <select className="ds-input" style={field} value={r.tone} onChange={(e) => { const tone = e.target.value as TransportRoute['tone']; patch(r.id, { tone, accent: ACCENT[tone] }); }} aria-label="Colour">
                    {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <textarea
                  className="ds-input"
                  style={{ ...field, minHeight: 120, padding: 10, lineHeight: 1.5, fontFamily: 'inherit' }}
                  value={r.steps.join('\n')}
                  onChange={(e) => patch(r.id, { steps: e.target.value.split('\n') })}
                  placeholder="One step per line"
                  aria-label="Steps, one per line"
                />
                <input className="ds-input" style={field} value={r.mapsUrl} onChange={(e) => patch(r.id, { mapsUrl: e.target.value })} placeholder="Google Maps link (optional)" aria-label="Maps link" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
