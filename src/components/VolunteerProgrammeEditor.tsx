import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { CAMPUS_VENUES, type CampusVenue, type ConferenceSession } from '../data/conferenceData';
import {
  CALENDAR_DAY_TITLES,
  CALENDAR_HOURS,
  CALENDAR_HOUR_HEIGHT,
  addMinutes,
  layoutDayTimeline,
  toMinutes,
} from '../utils/calendarLayout';

interface Props {
  sessions: ConferenceSession[];
  setSessions: React.Dispatch<React.SetStateAction<ConferenceSession[]>>;
  venues?: CampusVenue[];
  initialDay?: 0 | 1 | 2 | 3 | 4;
  inline?: boolean;
  onClose?: () => void;
}

const emptyDraft = (day: 0 | 1 | 2 | 3 | 4, start = '10:00', defaultVenue = 'Auditorium 1 (Main)') => ({
  title: '',
  day,
  start,
  end: addMinutes(start, 60),
  venue: defaultVenue,
  speaker: '',
  speakerEmail: '',
  chair: '',
  chairEmail: '',
  track: 'Programme',
  summary: '',
});

/** Calendar & List programme editor matching Organiser Studio's mobile calendar view. */
export const VolunteerProgrammeEditor: React.FC<Props> = ({
  sessions,
  setSessions,
  venues = CAMPUS_VENUES,
  initialDay = 0,
  inline = false,
  onClose,
}) => {
  const [day, setDay] = useState<0 | 1 | 2 | 3 | 4>(initialDay);
  const [view, setView] = useState<'Calendar' | 'List'>('Calendar');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => emptyDraft(initialDay));
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);

  const daySessions = sessions
    .filter((s) => s.day === day)
    .sort((a, b) => a.start.localeCompare(b.start));

  const openQuickAddAt = (targetDay: 0 | 1 | 2 | 3 | 4, startHour: string) => {
    setEditingId(null);
    setDraft(emptyDraft(targetDay, startHour, venues[0]?.name ?? 'Auditorium 1 (Main)'));
    setModalOpen(true);
  };

  const openEditSession = (s: ConferenceSession) => {
    setEditingId(s.id);
    setDraft({
      title: s.title,
      day: s.day,
      start: s.start,
      end: s.end,
      venue: s.venue,
      speaker: s.speaker || '',
      speakerEmail: s.speakerEmail || '',
      chair: s.chair || '',
      chairEmail: s.chairEmail || '',
      track: s.track || 'Programme',
      summary: s.summary || '',
    });
    setModalOpen(true);
  };

  const moveSessionToSlot = (sessionId: string, newDay: 0 | 1 | 2 | 3 | 4, newStart: string) => {
    setSessions((prev) =>
      prev
        .map((s) => {
          if (s.id !== sessionId) return s;
          const dur = Math.max(30, toMinutes(s.end) - toMinutes(s.start));
          return { ...s, day: newDay, start: newStart, end: addMinutes(newStart, dur) };
        })
        .sort((a, b) => a.start.localeCompare(b.start)),
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    if (editingId) {
      setSessions((prev) =>
        prev
          .map((s) =>
            s.id === editingId
              ? {
                  ...s,
                  title: draft.title.trim(),
                  day: draft.day,
                  start: draft.start,
                  end: draft.end,
                  venue: draft.venue.trim() || venues[0]?.name || 'Auditorium 1 (Main)',
                  speaker: draft.speaker.trim() || 'TBA',
                  speakerEmail: draft.speakerEmail.trim() || undefined,
                  chair: draft.chair.trim() || undefined,
                  chairEmail: draft.chairEmail.trim() || undefined,
                  track: draft.track.trim() || 'Programme',
                  summary: draft.summary.trim() || s.summary,
                }
              : s,
          )
          .sort((a, b) => a.start.localeCompare(b.start)),
      );
    } else {
      const item: ConferenceSession = {
        id: `sess-${Date.now()}`,
        indexLabel: `${String(sessions.length + 1).padStart(2, '0')} / ${sessions.length + 1}`,
        day: draft.day,
        start: draft.start,
        end: draft.end,
        title: draft.title.trim(),
        venue: draft.venue.trim() || venues[0]?.name || 'Auditorium 1 (Main)',
        speaker: draft.speaker.trim() || 'TBA',
        speakerEmail: draft.speakerEmail.trim() || undefined,
        chair: draft.chair.trim() || undefined,
        chairEmail: draft.chairEmail.trim() || undefined,
        track: draft.track.trim() || 'Programme',
        category: 'talk',
        accentColor: '#1a73e8',
        summary: draft.summary.trim() || 'Scheduled via Volunteer Calendar editor.',
      };
      setSessions((prev) => [...prev, item].sort((a, b) => a.start.localeCompare(b.start)));
    }
    setDay(draft.day);
    setEditingId(null);
    setModalOpen(false);
  };

  const positioned = layoutDayTimeline(daySessions);
  const totalHeight = CALENDAR_HOURS.length * CALENDAR_HOUR_HEIGHT;
  const maxCols = Math.max(1, ...positioned.map((p) => p.totalCols));
  const canvasMinWidth = maxCols >= 3 ? maxCols * 150 : undefined;

  const content = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {!inline && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 18 }}>Programme calendar</h3>
          {onClose && (
            <button type="button" className="tactile-btn btn-outline" style={{ minHeight: 34, padding: '0 10px', borderRadius: 999 }} onClick={onClose} aria-label="Close">
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Calendar / List toggle + Add button (matches Organiser Studio) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div className="ios-segmented" role="tablist" aria-label="Calendar view" style={{ flex: '0 0 auto' }}>
          {(['Calendar', 'List'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              className={`ios-seg-btn ${view === v ? 'is-active' : ''}`}
              onClick={() => setView(v)}
            >
              {v}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="tactile-btn btn-primary"
          style={{ minHeight: 34, padding: '0 12px', fontSize: 12, borderRadius: 999 }}
          onClick={() => openQuickAddAt(day, '10:00')}
        >
          <Plus size={14} /> Add session
        </button>
      </div>

      {/* Prev / Next Day Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px' }}>
        <button
          type="button"
          aria-label="Previous day"
          disabled={day === 0}
          onClick={() => setDay((d) => Math.max(0, d - 1) as 0 | 1 | 2 | 3 | 4)}
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            border: '1px solid var(--color-border-default)',
            background: 'var(--color-bg-surface)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: day === 0 ? 0.4 : 1,
          }}
        >
          <ChevronLeft size={16} />
        </button>
        <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)' }}>
          {CALENDAR_DAY_TITLES[day]}
        </span>
        <button
          type="button"
          aria-label="Next day"
          disabled={day === 4}
          onClick={() => setDay((d) => Math.min(4, d + 1) as 0 | 1 | 2 | 3 | 4)}
          style={{
            width: 36,
            height: 36,
            borderRadius: 999,
            border: '1px solid var(--color-border-default)',
            background: 'var(--color-bg-surface)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: day === 4 ? 0.4 : 1,
          }}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {view === 'Calendar' ? (
        <div className="surface-card" style={{ padding: 0, overflowX: 'auto', overflowY: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '54px 1fr', minWidth: canvasMinWidth ? canvasMinWidth + 54 : '100%' }}>
            {/* Left Time Axis (tap any hour to add session) */}
            <div>
              {CALENDAR_HOURS.map((hr) => (
                <button
                  key={hr}
                  type="button"
                  onClick={() => openQuickAddAt(day, hr)}
                  title={`Add session at ${hr}`}
                  aria-label={`Add session at ${hr}`}
                  style={{
                    width: '100%',
                    height: CALENDAR_HOUR_HEIGHT,
                    borderRight: '1px solid var(--color-border-default)',
                    borderBottom: '1px solid var(--color-border-default)',
                    padding: '8px 4px',
                    fontSize: 12,
                    fontWeight: 600,
                    color: 'var(--color-action-primary)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'flex-start',
                    gap: 2,
                    background: 'transparent',
                  }}
                >
                  <span>{hr}</span>
                  <span style={{ fontSize: 12, opacity: 0.8 }}>+</span>
                </button>
              ))}
            </div>

            {/* Right Proportional Event Canvas */}
            <div style={{ position: 'relative', height: totalHeight, minWidth: 0 }}>
              {CALENDAR_HOURS.map((hr, idx) => {
                const slotKey = `v-${day}-${hr}`;
                const isOver = dragOverSlot === slotKey;
                return (
                  <div
                    key={hr}
                    onClick={() => openQuickAddAt(day, hr)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverSlot(slotKey);
                    }}
                    onDragLeave={() => setDragOverSlot(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedId) moveSessionToSlot(draggedId, day, hr);
                      setDraggedId(null);
                      setDragOverSlot(null);
                    }}
                    style={{
                      position: 'absolute',
                      top: idx * CALENDAR_HOUR_HEIGHT,
                      left: 0,
                      right: 0,
                      height: CALENDAR_HOUR_HEIGHT,
                      borderBottom: '1px solid var(--color-border-default)',
                      background: isOver ? 'var(--color-action-primary-tint)' : 'transparent',
                      cursor: 'pointer',
                    }}
                  />
                );
              })}

              {positioned.map(({ session: s, top, height, col, totalCols }) => {
                const widthPct = 100 / totalCols;
                const leftPct = col * widthPct;
                return (
                  <div
                    key={s.id}
                    draggable
                    onDragStart={() => setDraggedId(s.id)}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverSlot(null);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditSession(s);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openEditSession(s);
                      }
                    }}
                    style={{
                      position: 'absolute',
                      top,
                      height,
                      left: `calc(${leftPct}% + 4px)`,
                      width: `calc(${widthPct}% - 8px)`,
                      background: 'var(--color-bg-surface)',
                      border: '1px solid var(--color-border-default)',
                      borderLeft: `4px solid ${s.accentColor}`,
                      borderRadius: 12,
                      padding: height < 52 ? '4px 8px' : '8px 10px',
                      boxShadow: '0 4px 12px rgba(15, 27, 38, 0.08), 0 1px 3px rgba(15, 27, 38, 0.05)',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      zIndex: 2,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-action-primary)', lineHeight: 1.15 }}>
                      {s.start}–{s.end}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: 'var(--color-text-primary)',
                        lineHeight: 1.25,
                        display: '-webkit-box',
                        WebkitLineClamp: height > 90 ? 3 : 1,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {s.title}
                    </div>
                    {height >= 72 && (
                      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.venue}{s.speaker ? ` · ${s.speaker}` : ''}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {daySessions.length === 0 && (
            <div className="surface-card" style={{ padding: 14, fontSize: 13, color: 'var(--color-text-tertiary)' }}>
              No sessions scheduled on this day. Tap &ldquo;Add session&rdquo; to create one.
            </div>
          )}
          {daySessions.map((s) => (
            <button
              key={s.id}
              type="button"
              className="schedule-card"
              style={{ width: '100%', textAlign: 'left', borderLeft: `4px solid ${s.accentColor}` }}
              onClick={() => openEditSession(s)}
            >
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-action-primary)' }}>
                {s.start}–{s.end}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--color-text-primary)', marginTop: 2 }}>
                {s.title}
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                {s.venue}{s.speaker ? ` · ${s.speaker}` : ''}
              </div>
            </button>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <form className="modal-panel" onClick={(e) => e.stopPropagation()} onSubmit={handleSave} role="dialog" aria-label={editingId ? 'Edit session' : 'Add session'}>
            <h3 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>
              {editingId ? 'Edit session' : 'Add session'}
            </h3>
            <input
              type="text"
              required
              placeholder="Add session title *"
              aria-label="Session title"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 14 }}
            />
            <select
              aria-label="Day"
              value={draft.day}
              onChange={(e) => setDraft({ ...draft, day: Number(e.target.value) as 0 | 1 | 2 | 3 | 4 })}
              style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
            >
              <option value={0}>Day 0 (9 Dec)</option>
              <option value={1}>Day 1 (10 Dec)</option>
              <option value={2}>Day 2 (11 Dec)</option>
              <option value={3}>Day 3 (12 Dec)</option>
              <option value={4}>Day 4 (13 Dec)</option>
            </select>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="time"
                aria-label="Start time"
                value={draft.start}
                onChange={(e) => setDraft({ ...draft, start: e.target.value })}
                style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, minWidth: 0 }}
              />
              <input
                type="time"
                aria-label="End time"
                value={draft.end}
                onChange={(e) => setDraft({ ...draft, end: e.target.value })}
                style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, minWidth: 0 }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>Venue</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {venues.map((v) => {
                  const selected = draft.venue === v.name;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setDraft({ ...draft, venue: v.name })}
                      style={{
                        padding: '6px 11px',
                        borderRadius: 999,
                        fontSize: 12,
                        fontWeight: selected ? 600 : 500,
                        border: selected ? '1px solid var(--color-action-primary)' : '1px solid var(--color-border-default)',
                        background: selected ? 'var(--color-action-primary)' : 'var(--color-bg-surface)',
                        color: selected ? '#ffffff' : 'var(--color-text-primary)',
                      }}
                    >
                      {v.name}
                    </button>
                  );
                })}
              </div>
            </div>
            <input
              type="text"
              placeholder="Track / Event type"
              aria-label="Track or event type"
              value={draft.track}
              onChange={(e) => setDraft({ ...draft, track: e.target.value })}
              style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13 }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="text"
                placeholder="Presenter name"
                aria-label="Presenter name"
                value={draft.speaker}
                onChange={(e) => setDraft({ ...draft, speaker: e.target.value })}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, minWidth: 0 }}
              />
              <input
                type="email"
                placeholder="Presenter email"
                aria-label="Presenter email"
                value={draft.speakerEmail}
                onChange={(e) => setDraft({ ...draft, speakerEmail: e.target.value })}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, minWidth: 0 }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <input
                type="text"
                placeholder="Session chair name"
                aria-label="Session chair name"
                value={draft.chair}
                onChange={(e) => setDraft({ ...draft, chair: e.target.value })}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, minWidth: 0 }}
              />
              <input
                type="email"
                placeholder="Chair email"
                aria-label="Session chair email"
                value={draft.chairEmail}
                onChange={(e) => setDraft({ ...draft, chairEmail: e.target.value })}
                style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, minWidth: 0 }}
              />
            </div>
            <textarea
              rows={2}
              placeholder="Session details / overview"
              aria-label="Session details"
              value={draft.summary}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-default)', fontSize: 13, resize: 'vertical' }}
            />
            <div style={{ display: 'flex', gap: 10 }}>
              {editingId && (
                <button
                  type="button"
                  className="tactile-btn btn-outline"
                  style={{ color: 'var(--color-danger)' }}
                  onClick={() => {
                    setSessions((prev) => prev.filter((s) => s.id !== editingId));
                    setEditingId(null);
                    setModalOpen(false);
                  }}
                >
                  Delete
                </button>
              )}
              <button type="button" className="tactile-btn btn-outline" style={{ flex: 1 }} onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="tactile-btn btn-primary" style={{ flex: 1 }}>
                {editingId ? 'Update session' : 'Save to calendar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );

  if (inline) {
    return (
      <div style={{ paddingBottom: 12 }} role="region" aria-label="Edit programme">
        {content}
      </div>
    );
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 520, maxHeight: '86%', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Edit programme">
        {content}
      </div>
    </div>
  );
};
