import { ImagePlus, Music, X, FolderOpen } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api.ts'

interface MediaSlotProps {
  issue: string
  kind: 'image' | 'audio'
  value?: string
  compact?: boolean
  onChange: (filename: string) => void
  onUploadFile: (file: File) => Promise<string>
  onOpenPicker: (kind: 'image' | 'audio', onPick: (name: string) => void) => void
}

export function MediaSlot({
  issue,
  kind,
  value,
  compact = false,
  onChange,
  onUploadFile,
  onOpenPicker,
}: MediaSlotProps) {
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const accept = kind === 'image'
    ? 'image/jpeg,image/png,image/webp,image/gif'
    : 'audio/mp4,audio/mpeg,audio/wav,audio/ogg'

  const handleFiles = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    setError(null)
    setUploading(true)
    try {
      const saved = await onUploadFile(file)
      onChange(saved)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setUploading(false)
    }
  }

  if (compact) {
    return (
      <div
        className={`media-slot-compact ${dragging ? 'is-dragging' : ''} ${value ? 'has-value' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          void handleFiles(e.dataTransfer.files)
        }}
        title={value ? `${value} — drop image to replace` : 'Drop cover image or click to upload'}
      >
        {value ? (
          <>
            <img src={api.mediaUrl(issue, value)} alt="" />
            <div className="compact-actions">
              <label className="compact-btn" title="Upload replacement">
                <ImagePlus size={12} />
                <input
                  type="file"
                  accept={accept}
                  hidden
                  onChange={(e) => {
                    void handleFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
              <button
                type="button"
                className="compact-btn"
                title="Pick from library"
                onClick={() => onOpenPicker(kind, onChange)}
              >
                <FolderOpen size={12} />
              </button>
              <button
                type="button"
                className="compact-btn is-clear"
                title="Revert to drawn sleeve"
                onClick={() => onChange('')}
              >
                <X size={12} />
              </button>
            </div>
          </>
        ) : (
          <div className="compact-empty">
            <label className="compact-upload">
              <ImagePlus size={16} />
              <span>{uploading ? '…' : 'Cover'}</span>
              <input
                type="file"
                accept={accept}
                hidden
                onChange={(e) => {
                  void handleFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
            <button
              type="button"
              className="compact-pick"
              onClick={() => onOpenPicker(kind, onChange)}
              title="Choose from media library"
            >
              Library
            </button>
          </div>
        )}
        {error && <span className="slot-error">{error}</span>}
      </div>
    )
  }

  return (
    <div
      className={`media-slot-full ${dragging ? 'is-dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        void handleFiles(e.dataTransfer.files)
      }}
    >
      <div className="media-slot-controls">
        <label className="button button-paper">
          {kind === 'image' ? <ImagePlus size={14} /> : <Music size={14} />}
          <span>{uploading ? 'Uploading…' : value ? 'Replace file' : `Upload ${kind}`}</span>
          <input
            type="file"
            accept={accept}
            hidden
            onChange={(e) => {
              void handleFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </label>
        <button
          type="button"
          className="button button-paper"
          onClick={() => onOpenPicker(kind, onChange)}
        >
          <FolderOpen size={14} />
          <span>Choose from library</span>
        </button>
        {value && (
          <button type="button" className="button button-danger" onClick={() => onChange('')}>
            <X size={14} /> Clear
          </button>
        )}
      </div>

      {value ? (
        <div className="media-slot-preview">
          {kind === 'image' ? (
            <img src={api.mediaUrl(issue, value)} alt="" />
          ) : (
            <audio controls src={api.mediaUrl(issue, value)} />
          )}
          <span className="media-filename">{value}</span>
        </div>
      ) : (
        <p className="media-drop-hint">Drag &amp; drop a file here, or upload / pick from library.</p>
      )}
      {error && <p className="slot-error">{error}</p>}
    </div>
  )
}
