import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FolderPlus,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { SHEET_PRESETS } from '../blocks.ts'
import { serializeDoc, verifyWrite } from '../content-io.ts'
import { folioOf, neighbourError, parsePage, type Ground, type Page } from '../pages.ts'
import { GROUNDS } from '../schema.ts'
import { api, slugify, type IssueMeta, type IssueState } from './api.ts'
import { BlockComposer } from './components/BlockComposer.tsx'
import { IssueRail } from './components/IssueRail.tsx'
import { LivePreview } from './components/LivePreview.tsx'
import { MediaLibrary } from './components/MediaLibrary.tsx'
import { SheetFurniture } from './components/SheetFurniture.tsx'

export function App() {
  const [issues, setIssues] = useState<IssueMeta[]>([])
  const [activeIssue, setActiveIssue] = useState('vol-iv')
  const [currentIssue, setCurrentIssue] = useState('vol-iv')
  const [issueState, setIssueState] = useState<IssueState>({ docs: [], media: [], usage: {} })
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [draft, setDraft] = useState<Page | null>(null)
  const [undoStack, setUndoStack] = useState<Page[]>([])
  const [redoStack, setRedoStack] = useState<Page[]>([])
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(true)

  const [newSheetOpen, setNewSheetOpen] = useState(false)
  const [newIssueOpen, setNewIssueOpen] = useState(false)
  const [mediaModal, setMediaModal] = useState<{
    open: boolean
    pickerMode?: 'image' | 'audio' | null
    onPick?: (name: string) => void
  }>({ open: false })

  const flashNotice = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice((curr) => (curr === msg ? null : curr)), 3500)
  }

  const loadIssue = useCallback(async (issueSlug: string, keepFile?: string | null) => {
    const data = await api.getState(issueSlug)
    setIssueState(data)
    const targetFile = keepFile && data.docs.some((d) => d.file === keepFile) ? keepFile : data.docs[0]?.file ?? null
    setSelectedFile(targetFile)
    if (targetFile) {
      const doc = data.docs.find((d) => d.file === targetFile)
      if (doc) {
        const draftKey = `press-desk-draft:${issueSlug}:${targetFile}`
        const cached = sessionStorage.getItem(draftKey)
        if (cached) {
          try {
            setDraft(JSON.parse(cached) as Page)
            setDirty(true)
            setUndoStack([])
            setRedoStack([])
            setStatusMsg(null)
            return
          } catch {
            sessionStorage.removeItem(draftKey)
          }
        }
        try {
          setDraft(parsePage(doc.raw, doc.file))
        } catch {
          setDraft(null)
        }
      }
    } else {
      setDraft(null)
    }
    setUndoStack([])
    setRedoStack([])
    setDirty(false)
    setStatusMsg(null)
  }, [])

  useEffect(() => {
    void (async () => {
      try {
        const params = new URLSearchParams(window.location.search)
        const urlIssue = params.get('issue')
        const urlSheet = params.get('sheet')
        const manifest = await api.getIssues()
        setIssues(manifest.issues)
        setActiveIssue(manifest.active)
        const initialIssue =
          urlIssue && manifest.issues.some((i) => i.slug === urlIssue)
            ? urlIssue
            : manifest.active
        setCurrentIssue(initialIssue)
        await loadIssue(initialIssue, urlSheet)
      } catch (err) {
        setStatusMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
      }
    })()
  }, [loadIssue])

  useEffect(() => {
    if (!currentIssue) return
    const params = new URLSearchParams(window.location.search)
    params.set('issue', currentIssue)
    if (selectedFile) params.set('sheet', selectedFile)
    else params.delete('sheet')
    const nextUrl = `${window.location.pathname}?${params.toString()}`
    if (window.location.search !== `?${params.toString()}`) {
      window.history.replaceState(null, '', nextUrl)
    }
  }, [currentIssue, selectedFile])

  useEffect(() => {
    if (!currentIssue || !selectedFile) return
    const draftKey = `press-desk-draft:${currentIssue}:${selectedFile}`
    if (dirty && draft) {
      sessionStorage.setItem(draftKey, JSON.stringify(draft))
    } else {
      sessionStorage.removeItem(draftKey)
    }
  }, [currentIssue, selectedFile, dirty, draft])

  const entries = useMemo(() => {
    return issueState.docs.map((doc, idx) => {
      try {
        const page = parsePage(doc.raw, doc.file)
        page.folio = folioOf(idx)
        return { file: doc.file, page }
      } catch (err) {
        return { file: doc.file, page: null, error: err instanceof Error ? err.message : String(err) }
      }
    })
  }, [issueState.docs])

  const allPages = useMemo(() => {
    return entries.map((e, i) => {
      if (e.file === selectedFile && draft) {
        return { ...draft, folio: folioOf(i) }
      }
      return e.page
    }).filter((p): p is Page => p !== null)
  }, [entries, selectedFile, draft])

  const selectedIndex = useMemo(
    () => entries.findIndex((e) => e.file === selectedFile),
    [entries, selectedFile],
  )

  const liveNeighbourIssue = useMemo(() => neighbourError(allPages), [allPages])

  const updateDraft = useCallback((updater: (prev: Page) => Page) => {
    setDraft((prev) => {
      if (!prev) return prev
      const next = updater(prev)
      setUndoStack((u) => [...u.slice(-39), prev])
      setRedoStack([])
      setDirty(true)
      setStatusMsg(null)
      return next
    })
  }, [])

  const undo = useCallback(() => {
    setUndoStack((stack) => {
      if (stack.length === 0 || !draft) return stack
      const prev = stack[stack.length - 1]!
      setRedoStack((r) => [...r, draft])
      setDraft(prev)
      setDirty(true)
      return stack.slice(0, -1)
    })
  }, [draft])

  const redo = useCallback(() => {
    setRedoStack((stack) => {
      if (stack.length === 0 || !draft) return stack
      const next = stack[stack.length - 1]!
      setUndoStack((u) => [...u, draft])
      setDraft(next)
      setDirty(true)
      return stack.slice(0, -1)
    })
  }, [draft])

  const handleSave = useCallback(async () => {
    if (!selectedFile || !draft || saving) return
    setSaving(true)
    setStatusMsg(null)
    try {
      const check = verifyWrite(draft)
      if (check.problems.length > 0) {
        throw new Error(check.problems.join(' '))
      }
      const nextState = await api.saveDoc(currentIssue, selectedFile, check.raw)
      setIssueState(nextState)
      const saved = nextState.docs.find((d) => d.file === selectedFile)
      if (saved) setDraft(parsePage(saved.raw, saved.file))
      setDirty(false)
      setStatusMsg({ kind: 'ok', text: 'Saved. The issue is valid.' })
    } catch (err) {
      setStatusMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
    } finally {
      setSaving(false)
    }
  }, [selectedFile, draft, saving, currentIssue])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      if (e.key.toLowerCase() === 's') {
        e.preventDefault()
        void handleSave()
      } else if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA') return
        e.preventDefault()
        undo()
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        const tag = (e.target as HTMLElement)?.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA') return
        e.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleSave, undo, redo])

  const selectSheet = (file: string) => {
    if (file === selectedFile) return
    if (dirty && !window.confirm('Discard unsaved changes on this sheet?')) return
    if (selectedFile) sessionStorage.removeItem(`press-desk-draft:${currentIssue}:${selectedFile}`)
    setSelectedFile(file)
    const doc = issueState.docs.find((d) => d.file === file)
    if (doc) {
      try {
        setDraft(parsePage(doc.raw, doc.file))
        setStatusMsg(null)
      } catch (err) {
        setDraft(null)
        setStatusMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
      }
    }
    setUndoStack([])
    setRedoStack([])
    setDirty(false)
  }

  const handleReorder = async (order: string[]) => {
    if (dirty && !window.confirm('Discard unsaved changes before reordering?')) return
    try {
      const next = await api.reorderDocs(currentIssue, order)
      setIssueState(next)
      const keepId = draft?.id
      const matched = next.docs.find((d) => {
        try { return parsePage(d.raw).id === keepId } catch { return false }
      })
      if (matched) {
        setSelectedFile(matched.file)
        setDraft(parsePage(matched.raw, matched.file))
      }
      setDirty(false)
      flashNotice('Issue order updated.')
    } catch (err) {
      setStatusMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
    }
  }

  const handleMove = async (dir: -1 | 1) => {
    if (!selectedFile) return
    if (dirty && !window.confirm('Discard unsaved changes before moving?')) return
    try {
      const next = await api.moveDoc(currentIssue, selectedFile, dir)
      setIssueState(next)
      const keepId = draft?.id
      const matched = next.docs.find((d) => {
        try { return parsePage(d.raw).id === keepId } catch { return false }
      })
      if (matched) {
        setSelectedFile(matched.file)
        setDraft(parsePage(matched.raw, matched.file))
      }
      setDirty(false)
    } catch (err) {
      setStatusMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
    }
  }

  const handleDuplicate = async () => {
    if (!selectedFile) return
    if (dirty && !window.confirm('Discard unsaved changes before duplicating?')) return
    try {
      const next = await api.duplicateDoc(currentIssue, selectedFile)
      setIssueState(next)
      const newDoc = next.docs[selectedIndex + 1]
      if (newDoc) {
        setSelectedFile(newDoc.file)
        setDraft(parsePage(newDoc.raw, newDoc.file))
      }
      setDirty(false)
      flashNotice('Sheet duplicated.')
    } catch (err) {
      setStatusMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
    }
  }

  const handleDelete = async () => {
    if (!selectedFile) return
    if (!window.confirm(`Delete ${selectedFile}? This removes the markdown file.`)) return
    try {
      const next = await api.deleteDoc(currentIssue, selectedFile)
      setIssueState(next)
      const fallback = next.docs[Math.max(0, selectedIndex - 1)]
      setSelectedFile(fallback?.file ?? null)
      setDraft(fallback ? parsePage(fallback.raw, fallback.file) : null)
      setDirty(false)
      flashNotice(`Deleted ${selectedFile}.`)
    } catch (err) {
      setStatusMsg({ kind: 'error', text: err instanceof Error ? err.message : String(err) })
    }
  }

  const handleUploadFile = async (file: File): Promise<string> => {
    const res = await api.uploadMedia(currentIssue, file)
    setIssueState({ docs: res.docs, media: res.media, usage: res.usage })
    flashNotice(`Uploaded ${res.savedName}`)
    return res.savedName
  }

  const handleUploadMultiple = async (files: FileList) => {
    for (const file of Array.from(files)) {
      await handleUploadFile(file)
    }
  }

  const handleDeleteMedia = async (name: string) => {
    try {
      const res = await api.deleteMedia(currentIssue, name)
      setIssueState(res)
      flashNotice(`Deleted ${name}`)
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : String(err))
    }
  }

  const editorCtx = {
    issue: currentIssue,
    onUploadFile: handleUploadFile,
    onOpenPicker: (kind: 'image' | 'audio', onPick: (name: string) => void) => {
      setMediaModal({ open: true, pickerMode: kind, onPick })
    },
  }

  const draftWithFolio = useMemo(() => {
    if (!draft) return null
    return { ...draft, folio: folioOf(Math.max(0, selectedIndex)) }
  }, [draft, selectedIndex])

  return (
    <div className="admin-shell">
      <header className="admin-masthead">
        <div className="masthead-left">
          <a className="admin-mark" href="/" aria-label="Uncut magazine">
            UNCUT<span> / PRESS DESK</span>
          </a>
          <div className="issue-switcher">
            <select
              aria-label="Current issue"
              value={currentIssue}
              onChange={(e) => {
                const next = e.target.value
                if (dirty && !window.confirm('Discard unsaved changes and switch issue?')) return
                setCurrentIssue(next)
                void loadIssue(next)
              }}
            >
              {issues.map((iss) => (
                <option key={iss.slug} value={iss.slug}>
                  {iss.title} ({iss.slug}){iss.slug === activeIssue ? ' · Live' : ''}
                </option>
              ))}
            </select>
            {currentIssue !== activeIssue && (
              <button
                type="button"
                className="button button-paper btn-sm"
                onClick={() => {
                  void api.activateIssue(currentIssue).then((m) => {
                    setActiveIssue(m.active)
                    setIssues(m.issues)
                    flashNotice(`${currentIssue} is now the live issue on /.`)
                  })
                }}
              >
                Set live
              </button>
            )}
            <button
              type="button"
              className="button button-paper btn-sm"
              onClick={() => setNewIssueOpen(true)}
              title="Create new issue"
            >
              <FolderPlus size={14} /> New issue
            </button>
          </div>
        </div>

        <div className="masthead-right">
          <button
            type="button"
            className="button button-paper btn-sm"
            onClick={() => setShowPreview((p) => !p)}
          >
            {showPreview ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{showPreview ? 'Hide preview' : 'Show preview'}</span>
          </button>
          <a className="read-issue" href="/">
            Read the issue <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>

      <main className={`admin-layout ${showPreview ? 'has-preview' : ''}`}>
        <IssueRail
          entries={entries}
          selectedFile={selectedFile}
          mediaCount={issueState.media.length}
          onSelect={selectSheet}
          onNewSheet={() => {
            if (dirty && !window.confirm('Discard unsaved changes?')) return
            setNewSheetOpen(true)
          }}
          onReorder={(order) => void handleReorder(order)}
          onOpenMedia={() => setMediaModal({ open: true, pickerMode: null })}
        />

        <section className="editor-panel" id="editor" aria-labelledby="editor-heading">
          {!draft ? (
            <div className="editor-empty">
              <span className="registration-mark" aria-hidden="true">＋</span>
              <h2>Choose a sheet to begin</h2>
              <p>Select a page from the issue, or make a new sheet. Every block is composable and live-previewed.</p>
            </div>
          ) : (
            <form
              className="sheet-editor"
              onSubmit={(e) => {
                e.preventDefault()
                void handleSave()
              }}
            >
              <div className="editor-heading">
                <div>
                  <p className="admin-kicker">
                    {selectedFile} · Folio {folioOf(Math.max(0, selectedIndex))}
                  </p>
                  <h2 id="editor-heading">{draft.title || 'Untitled sheet'}</h2>
                </div>
                <span
                  className="save-state"
                  data-state={statusMsg?.kind === 'error' || liveNeighbourIssue ? 'error' : dirty ? 'dirty' : 'saved'}
                >
                  {liveNeighbourIssue ? 'Ground conflict' : dirty ? 'Unsaved changes' : 'Saved'}
                </span>
              </div>

              <div className="editor-actions" aria-label="Sheet actions">
                <button className="button button-ink" type="submit" disabled={saving}>
                  <Save size={14} /> {saving ? 'Checking…' : 'Save changes'}
                </button>
                <button type="button" className="button button-paper" disabled={undoStack.length === 0} onClick={undo} title="Undo (Cmd+Z)">
                  <Undo2 size={14} />
                </button>
                <button type="button" className="button button-paper" disabled={redoStack.length === 0} onClick={redo} title="Redo (Cmd+Shift+Z)">
                  <Redo2 size={14} />
                </button>
                <button type="button" className="button button-paper" disabled={selectedIndex <= 0} onClick={() => void handleMove(-1)} title="Move sheet earlier">
                  <ArrowUp size={14} />
                </button>
                <button type="button" className="button button-paper" disabled={selectedIndex >= entries.length - 1} onClick={() => void handleMove(1)} title="Move sheet later">
                  <ArrowDown size={14} />
                </button>
                <button type="button" className="button button-paper" onClick={() => void handleDuplicate()}>
                  <Copy size={14} /> Duplicate
                </button>
                <button type="button" className="button button-danger" onClick={() => void handleDelete()}>
                  <Trash2 size={14} /> Delete
                </button>
              </div>

              {(statusMsg || liveNeighbourIssue) && (
                <p
                  className="editor-message"
                  data-kind={statusMsg?.kind === 'error' || liveNeighbourIssue ? 'error' : 'success'}
                  role="status"
                >
                  {liveNeighbourIssue || statusMsg?.text}
                </p>
              )}

              <SheetFurniture page={draft} onChange={updateDraft} />

              <BlockComposer
                blocks={draft.blocks}
                ctx={editorCtx}
                onChange={(nextBlocks) => updateDraft((prev) => ({ ...prev, blocks: nextBlocks }))}
              />
            </form>
          )}
        </section>

        {showPreview && draftWithFolio && (
          <LivePreview
            issue={currentIssue}
            page={draftWithFolio}
            allPages={allPages}
            pageIndex={Math.max(0, selectedIndex)}
          />
        )}
      </main>

      {newSheetOpen && (
        <NewSheetModal
          docs={entries}
          onClose={() => setNewSheetOpen(false)}
          onCreate={async (title, presetKey, ground, after) => {
            const preset = SHEET_PRESETS.find((p) => p.key === presetKey)!
            const now = new Date()
            const date = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
            const year = String(now.getFullYear())
            const taken = new Set(entries.map((e) => e.page?.id ?? ''))
            const baseId = slugify(title) || 'sheet'
            let id = baseId
            for (let n = 2; taken.has(id); n++) id = `${baseId}-${n}`
            const page: Page = {
              id,
              kind: preset.kind,
              form: preset.form,
              section: preset.section,
              label: title,
              ground,
              ink: ground === 'red' || ground === 'blue' || ground === 'ink' ? 'cream' : 'ink',
              continues: false,
              title,
              word: '',
              folio: '',
              format: 2,
              layout: preset.layout,
              fields: preset.band ? { band: preset.band } : {},
              blocks: preset.createBlocks(title, date, year),
              prose: [],
              margins: [],
              facts: [],
              albums: [],
              transcript: '',
            }
            const raw = serializeDoc(page)
            const next = await api.createDoc(currentIssue, slugify(title) || 'sheet', raw, after || undefined)
            setIssueState(next)
            const created = next.docs.find((d) => {
              try { return parsePage(d.raw).id === id } catch { return false }
            })
            if (created) {
              setSelectedFile(created.file)
              setDraft(parsePage(created.raw, created.file))
            }
            setDirty(false)
            setNewSheetOpen(false)
            flashNotice(`Created ${title}`)
          }}
        />
      )}

      {newIssueOpen && (
        <NewIssueModal
          onClose={() => setNewIssueOpen(false)}
          onCreate={async (title, slug, date) => {
            const manifest = await api.createIssue(slug, title, date)
            setIssues(manifest.issues)
            setCurrentIssue(slug)
            await loadIssue(slug)
            setNewIssueOpen(false)
            flashNotice(`Created issue ${title}`)
          }}
        />
      )}

      {mediaModal.open && (
        <MediaLibrary
          issue={currentIssue}
          media={issueState.media}
          usage={issueState.usage}
          pickerMode={mediaModal.pickerMode}
          onPick={mediaModal.onPick}
          onUploadFiles={handleUploadMultiple}
          onDelete={handleDeleteMedia}
          onClose={() => setMediaModal({ open: false })}
        />
      )}

      {notice && (
        <p className="admin-notice" role="status" aria-live="polite">
          {notice}
        </p>
      )}
    </div>
  )
}

function NewSheetModal({
  docs,
  onClose,
  onCreate,
}: {
  docs: { file: string; page: Page | null }[]
  onClose: () => void
  onCreate: (title: string, presetKey: string, ground: Ground, after: string) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [presetKey, setPresetKey] = useState(SHEET_PRESETS[0]!.key)
  const [ground, setGround] = useState<Ground>(SHEET_PRESETS[0]!.ground)
  const [after, setAfter] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-sheet-title">
      <form
        className="modal-card"
        onSubmit={(e) => {
          e.preventDefault()
          if (!title.trim()) return
          setBusy(true)
          setError(null)
          void onCreate(title.trim(), presetKey, ground, after)
            .catch((err) => setError(err instanceof Error ? err.message : String(err)))
            .finally(() => setBusy(false))
        }}
      >
        <div className="dialog-head">
          <div>
            <p className="admin-kicker">Add to the issue</p>
            <h2 id="new-sheet-title">Set a new sheet</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <label className="control">
          Sheet title
          <input value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
        </label>

        <label className="control">
          Starting preset
          <select
            value={presetKey}
            onChange={(e) => {
              const key = e.target.value
              setPresetKey(key)
              const p = SHEET_PRESETS.find((s) => s.key === key)
              if (p) setGround(p.ground)
            }}
          >
            {SHEET_PRESETS.map((p) => (
              <option key={p.key} value={p.key}>{p.name}</option>
            ))}
          </select>
          <small>{SHEET_PRESETS.find((p) => p.key === presetKey)?.description}</small>
        </label>

        <label className="control">
          Ground
          <select value={ground} onChange={(e) => setGround(e.target.value as Ground)}>
            {GROUNDS.map((g) => (
              <option key={g.value} value={g.value}>{g.label}</option>
            ))}
          </select>
        </label>

        <label className="control">
          Place after
          <select value={after} onChange={(e) => setAfter(e.target.value)}>
            <option value="">At the end of the issue</option>
            {docs.map((d) => (
              <option key={d.file} value={d.file}>
                {d.file} · {d.page?.title ?? d.file}
              </option>
            ))}
          </select>
        </label>

        {error && <p className="slot-error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="button button-paper" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-ink" disabled={busy}>
            <Plus size={14} /> {busy ? 'Checking…' : 'Create sheet'}
          </button>
        </div>
      </form>
    </div>
  )
}

function NewIssueModal({
  onClose,
  onCreate,
}: {
  onClose: () => void
  onCreate: (title: string, slug: string, date: string) => Promise<void>
}) {
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [date, setDate] = useState(new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-issue-title">
      <form
        className="modal-card"
        onSubmit={(e) => {
          e.preventDefault()
          const s = slugify(slug || title)
          if (!s || !title.trim()) return
          setBusy(true)
          setError(null)
          void onCreate(title.trim(), s, date.trim())
            .catch((err) => setError(err instanceof Error ? err.message : String(err)))
            .finally(() => setBusy(false))
        }}
      >
        <div className="dialog-head">
          <div>
            <p className="admin-kicker">Bind a new volume</p>
            <h2 id="new-issue-title">New issue</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <label className="control">
          Issue title
          <input
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              if (!slug) setSlug(slugify(e.target.value))
            }}
            placeholder="Volume V"
            required
            autoFocus
          />
        </label>
        <label className="control">
          Folder slug
          <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="vol-v" required />
        </label>
        <label className="control">
          Issue date
          <input value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        {error && <p className="slot-error">{error}</p>}
        <div className="dialog-actions">
          <button type="button" className="button button-paper" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-ink" disabled={busy}>
            {busy ? 'Creating…' : 'Create issue'}
          </button>
        </div>
      </form>
    </div>
  )
}
