import { ArrowDown, ArrowUp, Hash, Plus, Trash2 } from 'lucide-react'
import type {
  AudioBlock,
  ColophonMetaBlock,
  FactRow,
  FactsBlock,
  HeaderBlock,
  IndexNavBlock,
  LeafBlock,
  PlateBlock,
  PosterBlock,
  ProseBlock,
  RankedItem,
  RankedListBlock,
  SourceBlock,
  TranscriptBlock,
} from '../../blocks.ts'
import type { SectionName } from '../../pages.ts'
import { SECTIONS } from '../../schema.ts'
import { MediaSlot } from '../components/MediaSlot.tsx'

export interface EditorContext {
  issue: string
  onUploadFile: (file: File) => Promise<string>
  onOpenPicker: (kind: 'image' | 'audio', onPick: (name: string) => void) => void
}

interface LeafEditorProps {
  block: LeafBlock
  ctx: EditorContext
  onChange: (next: LeafBlock) => void
}

export function LeafBlockEditor({ block, ctx, onChange }: LeafEditorProps) {
  switch (block.type) {
    case 'header':
      return <HeaderEditor block={block} onChange={onChange} />
    case 'prose':
      return <ProseEditor block={block} onChange={onChange} />
    case 'ranked-list':
      return <RankedListEditor block={block} ctx={ctx} onChange={onChange} />
    case 'facts':
      return <FactsEditor block={block} onChange={onChange} />
    case 'plate':
      return <PlateEditor block={block} ctx={ctx} onChange={onChange} />
    case 'audio':
      return <AudioEditor block={block} ctx={ctx} onChange={onChange} />
    case 'transcript':
      return <TranscriptEditor block={block} onChange={onChange} />
    case 'source':
      return <SourceEditor block={block} onChange={onChange} />
    case 'index-nav':
      return <IndexNavEditor block={block} onChange={onChange} />
    case 'poster':
      return <PosterEditor block={block} onChange={onChange} />
    case 'colophon-meta':
      return <ColophonMetaEditor block={block} onChange={onChange} />
  }
}

function HeaderEditor({ block, onChange }: { block: HeaderBlock; onChange: (b: HeaderBlock) => void }) {
  return (
    <div className="field-grid">
      <label className="control">
        Kicker
        <input value={block.kicker ?? ''} onChange={(e) => onChange({ ...block, kicker: e.target.value })} placeholder="e.g. 9 October 2026 · Book" />
      </label>
      <label className="control">
        Display Title
        <input value={block.title ?? ''} onChange={(e) => onChange({ ...block, title: e.target.value })} />
      </label>
      <label className="control span-2">
        One-line lead (“say”)
        <input value={block.say ?? ''} onChange={(e) => onChange({ ...block, say: e.target.value })} placeholder="Optional large serif sentence above title" />
      </label>
      <label className="control">
        Continued heading
        <input value={block.conthead ?? ''} onChange={(e) => onChange({ ...block, conthead: e.target.value })} placeholder="Use {auto} for ranked list range" />
      </label>
      <label className="control">
        Black banner line
        <input value={block.bar ?? ''} onChange={(e) => onChange({ ...block, bar: e.target.value })} placeholder="e.g. 2024 · 30 records · Six pages follow" />
      </label>
    </div>
  )
}

function ProseEditor({ block, onChange }: { block: ProseBlock; onChange: (b: ProseBlock) => void }) {
  const updateParagraph = (idx: number, val: string) => {
    const next = [...block.paragraphs]
    next[idx] = val
    onChange({ ...block, paragraphs: next })
  }
  const addParagraph = () => onChange({ ...block, paragraphs: [...block.paragraphs, ''] })
  const removeParagraph = (idx: number) =>
    onChange({ ...block, paragraphs: block.paragraphs.filter((_, i) => i !== idx) })

  const addMargin = (token: string) => onChange({ ...block, margins: [...block.margins, token] })
  const updateMargin = (idx: number, val: string) => {
    const next = [...block.margins]
    next[idx] = val
    onChange({ ...block, margins: next })
  }
  const removeMargin = (idx: number) =>
    onChange({ ...block, margins: block.margins.filter((_, i) => i !== idx) })

  return (
    <div className="block-stack-fields">
      <div className="field-grid">
        <label className="control">
          Column heading
          <input value={block.heading ?? ''} onChange={(e) => onChange({ ...block, heading: e.target.value })} />
        </label>
        <label className="control">
          Continued heading
          <input value={block.conthead ?? ''} onChange={(e) => onChange({ ...block, conthead: e.target.value })} />
        </label>
      </div>

      <div className="toggle-row">
        <label className="check-control">
          <input type="checkbox" checked={block.dropCap !== false} onChange={(e) => onChange({ ...block, dropCap: e.target.checked })} />
          <span>Drop cap on first paragraph</span>
        </label>
        <label className="check-control">
          <input type="checkbox" checked={Boolean(block.endMark)} onChange={(e) => onChange({ ...block, endMark: e.target.checked })} />
          <span>Red square end mark</span>
        </label>
      </div>

      <div className="sublist">
        <div className="sublist-head">
          <span className="admin-kicker">Paragraphs ({block.paragraphs.length})</span>
          <button type="button" className="button button-paper btn-sm" onClick={addParagraph}>
            <Plus size={13} /> Add paragraph
          </button>
        </div>
        {block.paragraphs.map((p, idx) => (
          <div key={idx} className="para-row">
            <textarea
              rows={3}
              value={p}
              onChange={(e) => updateParagraph(idx, e.target.value)}
              placeholder={`Paragraph ${idx + 1}…`}
            />
            {block.paragraphs.length > 1 && (
              <button type="button" className="icon-btn-sm is-danger" onClick={() => removeParagraph(idx)} title="Remove paragraph">
                <Trash2 size={13} />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="sublist">
        <div className="sublist-head">
          <span className="admin-kicker">Marginalia ({block.margins.length})</span>
          <div className="chip-actions">
            {['date', 'from', 'next', 'ends'].map((tok) => (
              <button key={tok} type="button" className="chip-btn" onClick={() => addMargin(tok)}>
                + {tok}
              </button>
            ))}
            <button type="button" className="chip-btn" onClick={() => addMargin('')}>
              + custom
            </button>
          </div>
        </div>
        {block.margins.map((m, idx) => (
          <div key={idx} className="kv-row">
            <input
              value={m}
              onChange={(e) => updateMargin(idx, e.target.value)}
              placeholder="date, from, next, ends, or custom margin note"
            />
            <button type="button" className="icon-btn-sm is-danger" onClick={() => removeMargin(idx)} title="Remove note">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

function RankedListEditor({
  block,
  ctx,
  onChange,
}: {
  block: RankedListBlock
  ctx: EditorContext
  onChange: (b: RankedListBlock) => void
}) {
  const updateItem = (idx: number, patch: Partial<RankedItem>) => {
    const next = block.items.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    onChange({ ...block, items: next })
  }

  const moveItem = (idx: number, dir: -1 | 1) => {
    const to = idx + dir
    if (to < 0 || to >= block.items.length) return
    const next = [...block.items]
    const [item] = next.splice(idx, 1)
    if (item) next.splice(to, 0, item)
    onChange({ ...block, items: next })
  }

  const removeItem = (idx: number) => {
    onChange({ ...block, items: block.items.filter((_, i) => i !== idx) })
  }

  const addItem = () => {
    const lastRank = block.items[block.items.length - 1]?.rank ?? 0
    onChange({
      ...block,
      items: [
        ...block.items,
        {
          rank: lastRank > 1 ? lastRank - 1 : block.items.length + 1,
          title: '',
          creator: '',
          year: String(new Date().getFullYear()),
          note: '',
        },
      ],
    })
  }

  const autoNumber = (descending: boolean) => {
    const start = descending ? block.items.length : 1
    const next = block.items.map((item, i) => ({
      ...item,
      rank: descending ? start - i : start + i,
    }))
    onChange({ ...block, items: next })
  }

  return (
    <div className="block-stack-fields">
      <div className="field-grid grid-3">
        <label className="control">
          Columns
          <select
            value={String(block.columns ?? 2)}
            onChange={(e) => onChange({ ...block, columns: Number(e.target.value) as 1 | 2 })}
          >
            <option value="2">2 columns</option>
            <option value="1">1 column</option>
          </select>
        </label>
        <label className="control">
          Square / Cover aspect
          <select
            value={block.mediaAspect ?? 'square'}
            onChange={(e) => onChange({ ...block, mediaAspect: e.target.value as 'square' | 'poster' | 'wide' })}
          >
            <option value="square">Square (1:1 · Albums)</option>
            <option value="poster">Poster (2:3 · Films/Books)</option>
            <option value="wide">Wide (16:10 · Stills)</option>
          </select>
        </label>
        <label className="control">
          Show rank numbers
          <select
            value={block.showRank === false ? 'no' : 'yes'}
            onChange={(e) => onChange({ ...block, showRank: e.target.value === 'yes' })}
          >
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
      </div>

      <div className="sublist-head">
        <span className="admin-kicker">Entries ({block.items.length}) · drop images onto squares</span>
        <div className="chip-actions">
          <button type="button" className="chip-btn" onClick={() => autoNumber(false)} title="Number 1 to N">
            <Hash size={11} /> 1→N
          </button>
          <button type="button" className="chip-btn" onClick={() => autoNumber(true)} title="Number N down to 1">
            <Hash size={11} /> N→1
          </button>
          <button type="button" className="button button-paper btn-sm" onClick={addItem}>
            <Plus size={13} /> Add entry
          </button>
        </div>
      </div>

      <div className="ranked-items-list">
        {block.items.map((item, idx) => (
          <div key={idx} className="ranked-item-card">
            <div className="ranked-item-media">
              <MediaSlot
                issue={ctx.issue}
                kind="image"
                compact
                value={item.image}
                onChange={(filename) => updateItem(idx, { image: filename || undefined })}
                onUploadFile={ctx.onUploadFile}
                onOpenPicker={ctx.onOpenPicker}
              />
            </div>

            <div className="ranked-item-fields">
              <div className="ranked-item-top">
                <input
                  type="number"
                  className="rank-input"
                  value={item.rank}
                  onChange={(e) => updateItem(idx, { rank: Number(e.target.value) })}
                  aria-label="Rank"
                />
                <input
                  value={item.title}
                  onChange={(e) => updateItem(idx, { title: e.target.value })}
                  placeholder="Title (Album / Film / Book)"
                />
                <input
                  className="year-input"
                  value={item.year}
                  onChange={(e) => updateItem(idx, { year: e.target.value })}
                  placeholder="Year"
                />
              </div>
              <input
                value={item.creator}
                onChange={(e) => updateItem(idx, { creator: e.target.value })}
                placeholder="Artist / Director / Author"
              />
              <textarea
                rows={2}
                value={item.note}
                onChange={(e) => updateItem(idx, { note: e.target.value })}
                placeholder="Short note…"
              />
            </div>

            <div className="ranked-item-actions">
              <button type="button" className="icon-btn-sm" disabled={idx === 0} onClick={() => moveItem(idx, -1)} title="Move up">
                <ArrowUp size={13} />
              </button>
              <button type="button" className="icon-btn-sm" disabled={idx === block.items.length - 1} onClick={() => moveItem(idx, 1)} title="Move down">
                <ArrowDown size={13} />
              </button>
              <button type="button" className="icon-btn-sm is-danger" onClick={() => removeItem(idx)} title="Delete entry">
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function FactsEditor({ block, onChange }: { block: FactsBlock; onChange: (b: FactsBlock) => void }) {
  return (
    <div className="block-stack-fields">
      <label className="control">
        Table style
        <select
          value={block.variant}
          onChange={(e) => onChange({ ...block, variant: e.target.value as FactsBlock['variant'] })}
        >
          <option value="boxed">Boxed fact sheet (Reviews)</option>
          <option value="spec">Ruled spec table (Work / Reports)</option>
          <option value="credits">Credits list (Colophon)</option>
        </select>
      </label>
      <RowsEditor
        label="Rows"
        rows={block.rows}
        onChange={(rows) => onChange({ ...block, rows })}
      />
    </div>
  )
}

function RowsEditor({ label, rows, onChange }: { label: string; rows: FactRow[]; onChange: (rows: FactRow[]) => void }) {
  const update = (idx: number, patch: Partial<FactRow>) =>
    onChange(rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  const add = () => onChange([...rows, { key: '', value: '' }])
  const remove = (idx: number) => onChange(rows.filter((_, i) => i !== idx))
  const move = (idx: number, dir: -1 | 1) => {
    const to = idx + dir
    if (to < 0 || to >= rows.length) return
    const next = [...rows]
    const [row] = next.splice(idx, 1)
    if (row) next.splice(to, 0, row)
    onChange(next)
  }

  return (
    <div className="sublist">
      <div className="sublist-head">
        <span className="admin-kicker">{label} ({rows.length})</span>
        <button type="button" className="button button-paper btn-sm" onClick={add}>
          <Plus size={13} /> Add row
        </button>
      </div>
      {rows.map((row, idx) => (
        <div key={idx} className="kv-row-2">
          <input value={row.key} onChange={(e) => update(idx, { key: e.target.value })} placeholder="Label" />
          <input value={row.value} onChange={(e) => update(idx, { value: e.target.value })} placeholder="Value" />
          <button type="button" className="icon-btn-sm" disabled={idx === 0} onClick={() => move(idx, -1)}>
            <ArrowUp size={12} />
          </button>
          <button type="button" className="icon-btn-sm" disabled={idx === rows.length - 1} onClick={() => move(idx, 1)}>
            <ArrowDown size={12} />
          </button>
          <button type="button" className="icon-btn-sm is-danger" onClick={() => remove(idx)}>
            <Trash2 size={12} />
          </button>
        </div>
      ))}
    </div>
  )
}

function PlateEditor({
  block,
  ctx,
  onChange,
}: {
  block: PlateBlock
  ctx: EditorContext
  onChange: (b: PlateBlock) => void
}) {
  return (
    <div className="block-stack-fields">
      <MediaSlot
        issue={ctx.issue}
        kind="image"
        value={block.image}
        onChange={(filename) => onChange({ ...block, image: filename })}
        onUploadFile={ctx.onUploadFile}
        onOpenPicker={ctx.onOpenPicker}
      />
      <div className="field-grid">
        <label className="control">
          Plate label
          <input value={block.plateLabel ?? ''} onChange={(e) => onChange({ ...block, plateLabel: e.target.value })} placeholder="e.g. Plate 1" />
        </label>
        <label className="control">
          Caption
          <input value={block.caption ?? ''} onChange={(e) => onChange({ ...block, caption: e.target.value })} />
        </label>
        <label className="control span-2">
          Alt text (accessibility)
          <input value={block.alt ?? ''} onChange={(e) => onChange({ ...block, alt: e.target.value })} />
        </label>
        <label className="control">
          Aspect ratio
          <select
            value={block.aspect ?? 'auto'}
            onChange={(e) => onChange({ ...block, aspect: e.target.value as PlateBlock['aspect'] })}
          >
            <option value="auto">Natural / Auto</option>
            <option value="square">Square (1:1)</option>
            <option value="landscape">Landscape (16:10)</option>
            <option value="portrait">Portrait (3:4)</option>
          </select>
        </label>
        <label className="control">
          Crop / Fit
          <select
            value={block.fit ?? 'cover'}
            onChange={(e) => onChange({ ...block, fit: e.target.value as 'cover' | 'contain' })}
          >
            <option value="cover">Hard crop (cover)</option>
            <option value="contain">Fit whole image (contain)</option>
          </select>
        </label>
      </div>
      <label className="check-control">
        <input
          type="checkbox"
          checked={Boolean(block.fallbackSleeve)}
          onChange={(e) => onChange({ ...block, fallbackSleeve: e.target.checked })}
        />
        <span>Draw geometric record sleeve when no image is chosen</span>
      </label>
    </div>
  )
}

function AudioEditor({
  block,
  ctx,
  onChange,
}: {
  block: AudioBlock
  ctx: EditorContext
  onChange: (b: AudioBlock) => void
}) {
  return (
    <div className="block-stack-fields">
      <MediaSlot
        issue={ctx.issue}
        kind="audio"
        value={block.audio}
        onChange={(filename) => onChange({ ...block, audio: filename })}
        onUploadFile={ctx.onUploadFile}
        onOpenPicker={ctx.onOpenPicker}
      />
      <div className="field-grid">
        <label className="control">
          Track title
          <input value={block.track ?? ''} onChange={(e) => onChange({ ...block, track: e.target.value })} />
        </label>
        <label className="control">
          Credit &amp; duration
          <input value={block.credit ?? ''} onChange={(e) => onChange({ ...block, credit: e.target.value })} placeholder="Recorded by · 0:11" />
        </label>
      </div>
    </div>
  )
}

function TranscriptEditor({ block, onChange }: { block: TranscriptBlock; onChange: (b: TranscriptBlock) => void }) {
  return (
    <div className="block-stack-fields">
      <label className="control">
        Transcript / Terminal figure
        <textarea
          className="mono-textarea"
          rows={8}
          value={block.text}
          onChange={(e) => onChange({ ...block, text: e.target.value })}
        />
      </label>
      <div className="field-grid">
        <label className="control">
          Figure label
          <input value={block.plateLabel ?? ''} onChange={(e) => onChange({ ...block, plateLabel: e.target.value })} placeholder="Figure 1" />
        </label>
        <label className="control">
          Caption
          <input value={block.caption ?? ''} onChange={(e) => onChange({ ...block, caption: e.target.value })} />
        </label>
      </div>
    </div>
  )
}

function SourceEditor({ block, onChange }: { block: SourceBlock; onChange: (b: SourceBlock) => void }) {
  return (
    <div className="field-grid">
      <label className="control">
        Label
        <input value={block.label} onChange={(e) => onChange({ ...block, label: e.target.value })} />
      </label>
      <label className="control">
        Source text
        <input value={block.value} onChange={(e) => onChange({ ...block, value: e.target.value })} placeholder="GitHub · repo" />
      </label>
      <label className="control span-2">
        Optional link URL
        <input type="url" value={block.url ?? ''} onChange={(e) => onChange({ ...block, url: e.target.value })} placeholder="https://github.com/..." />
      </label>
    </div>
  )
}

function IndexNavEditor({ block, onChange }: { block: IndexNavBlock; onChange: (b: IndexNavBlock) => void }) {
  return (
    <div className="block-stack-fields">
      <label className="control">
        Collect ranked items from section
        <select
          value={block.targetSection}
          onChange={(e) => onChange({ ...block, targetSection: e.target.value as SectionName })}
        >
          {SECTIONS.map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </select>
      </label>
      <RowsEditor label="Totals counters" rows={block.totals} onChange={(totals) => onChange({ ...block, totals })} />
    </div>
  )
}

function PosterEditor({ block, onChange }: { block: PosterBlock; onChange: (b: PosterBlock) => void }) {
  return (
    <div className="field-grid">
      <label className="control">
        Poster kind
        <select
          value={block.variant}
          onChange={(e) => onChange({ ...block, variant: e.target.value as 'cover' | 'opener' })}
        >
          <option value="cover">Issue cover</option>
          <option value="opener">Section opener</option>
        </select>
      </label>
      <label className="control">
        Cropped giant word
        <input value={block.word} onChange={(e) => onChange({ ...block, word: e.target.value })} />
      </label>
      <label className="control">
        Top bar · Left
        <input value={block.topLeft ?? ''} onChange={(e) => onChange({ ...block, topLeft: e.target.value })} />
      </label>
      <label className="control">
        Top bar · Center
        <input value={block.topCenter ?? ''} onChange={(e) => onChange({ ...block, topCenter: e.target.value })} />
      </label>
      <label className="control">
        Top bar · Right
        <input value={block.topRight ?? ''} onChange={(e) => onChange({ ...block, topRight: e.target.value })} />
      </label>
      <label className="control">
        Side band color
        <select
          value={block.bandColor ?? 'red'}
          onChange={(e) => onChange({ ...block, bandColor: e.target.value as PosterBlock['bandColor'] })}
        >
          <option value="blue">Blue</option>
          <option value="red">Red</option>
        </select>
      </label>
      <label className="control">
        Side band text
        <input value={block.bandText ?? ''} onChange={(e) => onChange({ ...block, bandText: e.target.value })} />
      </label>
      {block.variant === 'cover' ? (
        <>
        <label className="control">
          Stamp (split lines with “ | ”)
          <input value={block.stamp ?? ''} onChange={(e) => onChange({ ...block, stamp: e.target.value })} />
        </label>
        <label className="control">
          Diagonal band (cover only, replaces the stamp)
          <input value={block.notice ?? ''} onChange={(e) => onChange({ ...block, notice: e.target.value })} />
        </label>
        </>
      ) : (
        <>
          <label className="control">
            Plate date
            <input value={block.date ?? ''} onChange={(e) => onChange({ ...block, date: e.target.value })} />
          </label>
          <label className="control span-2">
            Plate aside
            <input value={block.aside ?? ''} onChange={(e) => onChange({ ...block, aside: e.target.value })} />
          </label>
        </>
      )}
    </div>
  )
}

function ColophonMetaEditor({ block, onChange }: { block: ColophonMetaBlock; onChange: (b: ColophonMetaBlock) => void }) {
  return (
    <div className="block-stack-fields">
      <div className="field-grid">
        <label className="control">
          Heading
          <input value={block.heading ?? ''} onChange={(e) => onChange({ ...block, heading: e.target.value })} />
        </label>
        <label className="control">
          Issue name
          <input value={block.name ?? ''} onChange={(e) => onChange({ ...block, name: e.target.value })} />
        </label>
        <label className="control">
          Volume
          <input value={block.volume ?? ''} onChange={(e) => onChange({ ...block, volume: e.target.value })} />
        </label>
        <label className="control">
          Date
          <input value={block.date ?? ''} onChange={(e) => onChange({ ...block, date: e.target.value })} />
        </label>
        <label className="control span-2">
          Stamp (split lines with “ | ”)
          <input value={block.stamp ?? ''} onChange={(e) => onChange({ ...block, stamp: e.target.value })} />
        </label>
      </div>
      <RowsEditor label="Typefaces" rows={block.faces} onChange={(faces) => onChange({ ...block, faces })} />
      <RowsEditor label="Credits" rows={block.credits} onChange={(credits) => onChange({ ...block, credits })} />
    </div>
  )
}
