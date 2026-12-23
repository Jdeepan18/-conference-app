import React, { useState } from 'react';
import { Upload, MapPin, Trash2, Download } from 'lucide-react';
import type { RoleInvite } from '../data/conferenceData';
import { mergeExhibitors, readTableFile, rowsToExhibitors } from '../utils/exhibitorImport';
import { ExhibitionMap, fileToMapDataUrl } from './ExhibitionMap';
import { FileDropZone } from './FileDropZone';
import { StatusPill } from './Primitives';

interface Props {
  roleInvites: RoleInvite[];
  setRoleInvites: React.Dispatch<React.SetStateAction<RoleInvite[]>>;
  exhibitionMap: string | null;
  setExhibitionMap: (v: string | null) => void;
}

const TEMPLATE = 'Company,Email,Booth,Phone\nOptoLab,hello@optolab.com,E-14,+91 90000 00001\nPhotonix Instruments,sales@photonix.in,E-15,\n';

export const ExhibitionManager: React.FC<Props> = ({ roleInvites, setRoleInvites, exhibitionMap, setExhibitionMap }) => {
  const exhibitors = roleInvites.filter((i) => i.role === 'exhibitor');
  const [message, setMessage] = useState<string | null>(null);
  const [placingId, setPlacingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: '', email: '', booth: '' });

  const patch = (id: string, change: Partial<RoleInvite>) =>
    setRoleInvites((prev) => prev.map((i) => (i.id === id ? { ...i, ...change } : i)));

  const onSheet = async (file?: File) => {
    if (!file) return;
    try {
      const { items, skipped } = rowsToExhibitors(await readTableFile(file));
      if (!items.length) {
        setMessage('No exhibitors found. Each row needs a valid email. Use the template for the layout.');
        return;
      }
      const result = mergeExhibitors(roleInvites, items);
      setRoleInvites(result.next);
      setMessage(`${result.added} added, ${result.updated} updated${skipped ? `, ${skipped} skipped (no valid email)` : ''}.`);
    } catch (e) {
      setMessage(e instanceof Error && e.message.startsWith('That file') ? e.message : 'Could not read that file. Use .xlsx or .csv.');
    }
  };

  const onMapFile = async (file?: File) => {
    if (!file) return;
    try {
      const url = await fileToMapDataUrl(file);
      try {
        // Browsers keep about 5 MB per site. Make sure the map really fits before we claim it is saved.
        window.localStorage.setItem('ph26_expo_map_probe', url);
        window.localStorage.removeItem('ph26_expo_map_probe');
      } catch {
        setMessage('That map is too large to store on this device. Try a smaller image (under about 2 MB).');
        return;
      }
      setExhibitionMap(url);
      setMessage('Map uploaded. Choose "Place on map" for a booth, then click its spot.');
    } catch (e) {
      setMessage((e as Error).message);
    }
  };

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'exhibitors-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const placed = exhibitors.filter((e) => e.boothPos).length;

  return (
    <>
      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 22, margin: 0 }}>Exhibition &amp; booths</h2>

      <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Upload exhibitors</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            One row per exhibitor: company, email, booth number. They sign in with that same email and see the same app as everyone.
          </div>
        </div>
        <FileDropZone
          accept=".xlsx,.xls,.csv,text/csv"
          label="Drag & drop exhibitors Excel / CSV"
          hint="or click to browse"
          compact
          onFile={(file) => void onSheet(file)}
        />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="tactile-btn btn-outline" style={{ borderRadius: 999 }} onClick={downloadTemplate}>
            <Download size={15} /> Template
          </button>
        </div>
        {message && <div role="status" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{message}</div>}
      </div>

      <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Exhibition map</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
              {exhibitionMap
                ? `${placed} of ${exhibitors.length} booths placed. Attendees see this map.`
                : 'No map yet. Attendees will see booth numbers until you upload one.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <label className="tactile-btn btn-outline" style={{ borderRadius: 999, cursor: 'pointer' }}>
              <Upload size={15} /> {exhibitionMap ? 'Replace map' : 'Upload map'}
              <input type="file" accept="image/*" hidden onChange={(e) => { void onMapFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {exhibitionMap && (
              <button type="button" className="tactile-btn btn-outline" style={{ borderRadius: 999 }} onClick={() => { setExhibitionMap(null); setPlacingId(null); }}>
                Remove
              </button>
            )}
          </div>
        </div>
        <FileDropZone
          accept="image/*"
          label={exhibitionMap ? 'Drag & drop to replace floor plan map' : 'Drag & drop floor plan map image'}
          hint="PNG, JPG, or SVG (under ~2 MB)"
          compact
          onFile={(file) => void onMapFile(file)}
        />
        {exhibitionMap && (
          <>
            {placingId && (
              <div role="status" style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-action-primary)' }}>
                Click the map where {exhibitors.find((e) => e.id === placingId)?.name ?? 'this booth'} is located.
              </div>
            )}
            <ExhibitionMap
              map={exhibitionMap}
              exhibitors={exhibitors}
              selectedId={placingId}
              onPlace={placingId ? (x, y) => { patch(placingId, { boothPos: { x, y } }); setPlacingId(null); } : undefined}
              onSelect={(id) => setPlacingId(id)}
            />
          </>
        )}
      </div>

      <div className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Booth allotment ({exhibitors.length})</div>
        {exhibitors.length === 0 && <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No exhibitors yet. Upload a sheet or add one below.</div>}
        {exhibitors.map((ex) => (
          <div key={ex.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) 110px auto auto', gap: 10, alignItems: 'center', paddingBottom: 10, borderBottom: '0.5px solid var(--color-border-default)' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.name ?? ex.email}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.email}</div>
            </div>
            <input
              className="ds-input"
              style={{ minHeight: 38, padding: '0 10px', fontSize: 13 }}
              placeholder="Booth no."
              aria-label={`Booth number for ${ex.name ?? ex.email}`}
              value={ex.boothNumber ?? ''}
              onChange={(e) => patch(ex.id, { boothNumber: e.target.value, boothOrChannel: e.target.value ? `Booth ${e.target.value}` : 'Booth to be allotted' })}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <StatusPill tone={ex.status === 'Accepted' ? 'green' : 'blue'}>{ex.status}</StatusPill>
              {exhibitionMap && (
                <button
                  type="button"
                  className={`tactile-btn ${ex.id === placingId ? 'btn-primary' : 'btn-outline'}`}
                  style={{ minHeight: 34, padding: '0 10px', fontSize: 12, borderRadius: 999 }}
                  onClick={() => setPlacingId(ex.id === placingId ? null : ex.id)}
                >
                  <MapPin size={13} /> {ex.boothPos ? 'Move' : 'Place on map'}
                </button>
              )}
            </div>
            <button
              type="button"
              className="tactile-btn btn-outline"
              style={{ minHeight: 34, padding: '0 10px', borderRadius: 10 }}
              aria-label={`Remove ${ex.name ?? ex.email}`}
              onClick={() => setRoleInvites((prev) => prev.filter((i) => i.id !== ex.id))}
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}

        <form
          style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1.4fr) 110px auto', gap: 8 }}
          onSubmit={(e) => {
            e.preventDefault();
            const { items } = rowsToExhibitors([[draft.name, draft.email, draft.booth]]);
            if (!items.length) {
              setMessage('Enter a valid email.');
              return;
            }
            const result = mergeExhibitors(roleInvites, items);
            setRoleInvites(result.next);
            setDraft({ name: '', email: '', booth: '' });
            setMessage(result.added ? 'Exhibitor added.' : 'Exhibitor updated.');
          }}
        >
          <input className="ds-input" style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} placeholder="Company" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Company" />
          <input className="ds-input" style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} type="email" placeholder="Email *" value={draft.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} aria-label="Email" />
          <input className="ds-input" style={{ minHeight: 40, padding: '0 10px', fontSize: 13 }} placeholder="Booth" value={draft.booth} onChange={(e) => setDraft({ ...draft, booth: e.target.value })} aria-label="Booth" />
          <button type="submit" className="tactile-btn btn-primary" style={{ minHeight: 40, borderRadius: 999 }}>Add</button>
        </form>
      </div>
    </>
  );
};
