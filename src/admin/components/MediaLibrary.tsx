import { Trash2, Upload, X, Check } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api.ts'

interface MediaLibraryProps {
  issue: string
  media: string[]
  usage: Record<string, string[]>
  pickerMode?: 'image' | 'audio' | null
  onPick?: (name: string) => void
  onUploadFiles: (files: FileList) => Promise<void>
  onDelete: (name: string) => Promise<void>
  onClose: () => void
}

const IS_IMAGE = /\.(jpg|jpeg|png|webp|gif)$/i
const IS_AUDIO = /\.(m4a|mp3|wav|ogg)$/i

export function MediaLibrary({
  issue,
  media,
  usage,
  pickerMode,
  onPick,
  onUploadFiles,
  onDelete,
  onClose,
}: MediaLibraryProps) {
  const [filter, setFilter] = useState<'all' | 'image' | 'audio' | 'unused'>(
    pickerMode === 'image' ? 'image' : pickerMode === 'audio' ? 'audio' : 'all',
  )
  const [dragging, setDragging] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const filtered = media.filter((name) => {
    if (filter === 'image') return IS_IMAGE.test(name)
    if (filter === 'audio') return IS_AUDIO.test(name)
    if (filter === 'unused') return (usage[name]?.length ?? 0) === 0
    return true
  })

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setNotice(null)
    try {
      await onUploadFiles(files)
      setNotice(`Uploaded ${files.length} file${files.length > 1 ? 's' : ''}.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="media-lib-title">
      <div className="modal-card modal-wide">
        <div className="dialog-head">
          <div>
            <p className="admin-kicker">{issue} · Media drawer</p>
            <h2 id="media-lib-title">
              {pickerMode ? `Choose ${pickerMode}` : 'Issue media library'}
            </h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="media-lib-bar">
          <div className="filter-tabs" role="tablist">
            {(['all', 'image', 'audio', 'unused'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                className={filter === tab ? 'is-active' : undefined}
                onClick={() => setFilter(tab)}
              >
                {tab === 'all' ? `All (${media.length})` : tab}
              </button>
            ))}
          </div>
          <label
            className={`button button-ink ${dragging ? 'is-dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              void handleUpload(e.dataTransfer.files)
            }}
          >
            <Upload size={14} /> Upload files
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,image/gif,audio/mp4,audio/mpeg,audio/wav,audio/ogg"
              hidden
              onChange={(e) => {
                void handleUpload(e.target.files)
                e.target.value = ''
              }}
            />
          </label>
        </div>

        {notice && <p className="media-lib-notice">{notice}</p>}

        <div className="media-grid">
          {filtered.length === 0 && (
            <p className="media-empty">No matching media files in this issue.</p>
          )}
          {filtered.map((name) => {
            const usedBy = usage[name] ?? []
            const isImg = IS_IMAGE.test(name)
            return (
              <div key={name} className="media-card">
                <div className="media-thumb">
                  {isImg ? (
                    <img src={api.mediaUrl(issue, name)} alt={name} />
                  ) : (
                    <audio controls src={api.mediaUrl(issue, name)} />
                  )}
                </div>
                <div className="media-meta">
                  <strong title={name}>{name}</strong>
                  <small>
                    {usedBy.length > 0 ? `Used on ${usedBy.length} sheet${usedBy.length > 1 ? 's' : ''}` : 'Unused'}
                  </small>
                </div>
                <div className="media-card-actions">
                  {pickerMode && onPick && (
                    <button
                      type="button"
                      className="button button-ink"
                      onClick={() => {
                        onPick(name)
                        onClose()
                      }}
                    >
                      <Check size={13} /> Select
                    </button>
                  )}
                  <button
                    type="button"
                    className="button button-danger"
                    disabled={usedBy.length > 0}
                    title={usedBy.length > 0 ? `Used by ${usedBy.join(', ')}` : 'Delete file'}
                    onClick={() => void onDelete(name)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
