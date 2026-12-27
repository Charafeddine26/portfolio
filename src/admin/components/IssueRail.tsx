import { GripVertical, Plus, AlertTriangle } from 'lucide-react'
import { useState } from 'react'
import { folioOf, type Page } from '../../pages.ts'

export const GROUND_HEX: Record<string, string> = {
  red: '#e10600',
  yellow: '#ffe14a',
  paper: '#f3e2c4',
  blue: '#1a3bff',
  green: '#0c9a4a',
  ink: '#16120c',
}

interface SheetEntry {
  file: string
  page: Page | null
  error?: string
}

interface IssueRailProps {
  entries: SheetEntry[]
  selectedFile: string | null
  mediaCount: number
  onSelect: (file: string) => void
  onNewSheet: () => void
  onReorder: (order: string[]) => void
  onOpenMedia: () => void
}

export function IssueRail({
  entries,
  selectedFile,
  mediaCount,
  onSelect,
  onNewSheet,
  onReorder,
  onOpenMedia,
}: IssueRailProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const handleDrop = (targetIndex: number) => {
    if (dragIndex === null || dragIndex === targetIndex) {
      setDragIndex(null)
      setOverIndex(null)
      return
    }
    const next = [...entries]
    const [moved] = next.splice(dragIndex, 1)
    if (moved) next.splice(targetIndex, 0, moved)
    setDragIndex(null)
    setOverIndex(null)
    onReorder(next.map((e) => e.file))
  }

  return (
    <aside className="issue-rail" aria-labelledby="issue-heading">
      <div className="rail-heading">
        <div>
          <p className="admin-kicker">The current issue</p>
          <h1 id="issue-heading">Press desk</h1>
        </div>
        <button className="button button-ink" type="button" onClick={onNewSheet}>
          <Plus size={14} /> New sheet
        </button>
      </div>
      <p className="issue-count">{entries.length} sheets · drag to reorder</p>
      <ol className="sheet-list" aria-label="Sheets in this issue">
        {entries.map((entry, index) => {
          const prev = index > 0 ? entries[index - 1]?.page : null
          const curr = entry.page
          const groundClash =
            prev &&
            curr &&
            prev.ground === curr.ground &&
            !(prev.ground === 'paper' && curr.continues)

          return (
            <li
              key={entry.file}
              draggable
              onDragStart={(e) => {
                setDragIndex(index)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                e.preventDefault()
                setOverIndex(index)
              }}
              onDragLeave={() => {
                if (overIndex === index) setOverIndex(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                handleDrop(index)
              }}
              onDragEnd={() => {
                setDragIndex(null)
                setOverIndex(null)
              }}
              className={overIndex === index && dragIndex !== index ? 'is-drop-target' : undefined}
            >
              {groundClash && (
                <div className="rail-conflict" role="alert">
                  <AlertTriangle size={12} />
                  <span>Two {curr.ground} grounds touch</span>
                </div>
              )}
              <button
                type="button"
                className="sheet-choice"
                aria-current={entry.file === selectedFile ? 'page' : 'false'}
                onClick={() => onSelect(entry.file)}
              >
                <span className="sheet-drag" aria-hidden="true">
                  <GripVertical size={13} />
                </span>
                <span className="sheet-index">{folioOf(index)}</span>
                <span className="sheet-choice-copy">
                  <strong>
                    {curr?.continues ? '↳ ' : ''}
                    {curr?.title ?? entry.file}
                  </strong>
                  <small>
                    {entry.error
                      ? `Error: ${entry.error}`
                      : `${curr?.section ?? ''} · ${curr?.label ?? ''}`}
                  </small>
                </span>
                <span
                  className="sheet-ground"
                  style={{ backgroundColor: curr ? GROUND_HEX[curr.ground] : 'transparent' }}
                  aria-hidden="true"
                />
              </button>
            </li>
          )
        })}
      </ol>
      <div className="media-tools">
        <div>
          <p className="admin-kicker">Issue media</p>
          <p>{mediaCount} files in drawer</p>
        </div>
        <button type="button" className="button button-paper" onClick={onOpenMedia}>
          Media library
        </button>
      </div>
    </aside>
  )
}
