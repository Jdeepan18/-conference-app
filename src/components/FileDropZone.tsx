import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

interface FileDropZoneProps {
  accept: string;
  label: string;
  hint?: string;
  onFile: (file: File) => void;
  compact?: boolean;
}

/**
 * Bulletproof drag-and-drop + click-to-browse file picker.
 * Uses a drag depth counter so hovering over child icons/text never flickers or cancels drop.
 */
export const FileDropZone: React.FC<FileDropZoneProps> = ({
  accept,
  label,
  hint = 'or click to browse',
  onFile,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  const pickDroppedFile = (dt: DataTransfer): File | undefined => {
    if (dt.files && dt.files.length > 0) return dt.files[0];
    if (dt.items && dt.items.length > 0) {
      for (const item of Array.from(dt.items)) {
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) return f;
        }
      }
    }
    return undefined;
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={label}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepth.current += 1;
        setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'copy';
        if (!dragging) setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        dragDepth.current = 0;
        setDragging(false);
        const file = pickDroppedFile(e.dataTransfer);
        if (file) onFile(file);
      }}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 2 : 4,
        padding: compact ? '10px 12px' : '18px 14px',
        borderRadius: 14,
        border: `2px dashed ${dragging ? 'var(--color-action-primary)' : 'var(--color-border-default)'}`,
        background: dragging ? 'var(--color-action-primary-tint)' : 'var(--color-bg-page)',
        cursor: 'pointer',
        textAlign: 'center',
        transition: 'border-color 140ms ease, background 140ms ease',
        userSelect: 'none',
      }}
    >
      <Upload
        size={compact ? 15 : 18}
        style={{ pointerEvents: 'none' }}
        color={dragging ? 'var(--color-action-primary)' : 'var(--color-text-secondary)'}
      />
      <div
        style={{
          pointerEvents: 'none',
          fontSize: compact ? 12 : 13,
          fontWeight: 700,
          color: 'var(--color-text-primary)',
        }}
      >
        {dragging ? 'Drop file here' : label}
      </div>
      {hint && (
        <div
          style={{
            pointerEvents: 'none',
            fontSize: 11,
            color: 'var(--color-text-secondary)',
          }}
        >
          {hint}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.target.value = '';
        }}
      />
    </div>
  );
};
