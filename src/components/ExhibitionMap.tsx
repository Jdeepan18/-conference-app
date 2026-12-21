import React from 'react';
import type { RoleInvite } from '../data/conferenceData';
import { MAX_IMAGE_BYTES, assertUploadSize } from '../utils/safe';

interface Props {
  map: string;
  exhibitors: RoleInvite[];
  selectedId?: string | null;
  /** When set, a click on the map reports the position (percent) for that exhibitor. */
  onPlace?: (x: number, y: number) => void;
  onSelect?: (id: string) => void;
}

/** Floor plan with a pin for each exhibitor whose booth has a position. */
export const ExhibitionMap: React.FC<Props> = ({ map, exhibitors, selectedId, onPlace, onSelect }) => {
  const pinned = exhibitors.filter((e) => e.boothPos);
  return (
    <div
      className={`expo-map ${onPlace ? 'is-placing' : ''}`}
      onClick={(e) => {
        if (!onPlace) return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100));
        const y = Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100));
        onPlace(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
      }}
    >
      <img src={map} alt="Exhibition floor plan" draggable={false} />
      {pinned.map((ex) => (
        <button
          key={ex.id}
          type="button"
          className={`expo-pin ${ex.id === selectedId ? 'is-selected' : ''}`}
          style={{ left: `${ex.boothPos!.x}%`, top: `${ex.boothPos!.y}%` }}
          aria-label={`${ex.name ?? ex.email}, booth ${ex.boothNumber ?? ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.(ex.id);
          }}
        >
          <span>{ex.boothNumber || '•'}</span>
        </button>
      ))}
    </div>
  );
};

/** Shrink an uploaded floor plan so it fits comfortably in browser storage. */
export const fileToMapDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    try {
      assertUploadSize(file, MAX_IMAGE_BYTES);
    } catch (e) {
      reject(e);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.onload = () => {
      const src = String(reader.result);
      if (file.type === 'image/svg+xml') {
        resolve(src);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('That file is not a readable image'));
      img.onload = () => {
        const scale = Math.min(1, 1600 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
