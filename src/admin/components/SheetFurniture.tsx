import { ChevronDown, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { Ground, InkName, Page, SectionName } from '../../pages.ts'
import { GROUNDS, INKS, SECTIONS } from '../../schema.ts'

interface SheetFurnitureProps {
  page: Page
  onChange: (updater: (prev: Page) => Page) => void
}

const DEFAULT_INK_FOR_GROUND: Record<Ground, InkName> = {
  red: 'cream',
  blue: 'cream',
  ink: 'cream',
  yellow: 'ink',
  paper: 'ink',
  green: 'ink',
}

export function SheetFurniture({ page, onChange }: SheetFurnitureProps) {
  const [open, setOpen] = useState(true)

  const setField = (key: string, value: string) => {
    onChange((prev) => ({
      ...prev,
      fields: { ...prev.fields, [key]: value },
    }))
  }

  return (
    <fieldset className="field-group furniture-card">
      <legend>
        <button type="button" className="legend-toggle" onClick={() => setOpen((o) => !o)}>
          {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          <span>Sheet furniture</span>
          <small>{page.ground} ground · {page.layout}</small>
        </button>
      </legend>
      {open && (
        <div className="field-grid">
          <label className="control">
            Title
            <input
              value={page.title}
              onChange={(e) => onChange((prev) => ({ ...prev, title: e.target.value }))}
            />
          </label>
          <label className="control">
            Sheet ID (URL anchor)
            <input
              value={page.id}
              onChange={(e) => onChange((prev) => ({ ...prev, id: e.target.value }))}
            />
          </label>
          <label className="control">
            Tab / Edge Label
            <input
              value={page.label}
              onChange={(e) => onChange((prev) => ({ ...prev, label: e.target.value }))}
            />
          </label>
          <label className="control">
            Section
            <select
              value={page.section}
              onChange={(e) => onChange((prev) => ({ ...prev, section: e.target.value as SectionName }))}
            >
              {SECTIONS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </label>

          <div className="control span-2">
            <span>Ground ink (neighbours cannot match)</span>
            <div className="ground-swatches" role="radiogroup" aria-label="Sheet ground">
              {GROUNDS.map((g) => (
                <button
                  key={g.value}
                  type="button"
                  role="radio"
                  aria-checked={page.ground === g.value}
                  className={`ground-chip ${page.ground === g.value ? 'is-active' : ''}`}
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      ground: g.value as Ground,
                      ink: DEFAULT_INK_FOR_GROUND[g.value as Ground],
                    }))
                  }
                >
                  <i style={{ background: g.chip }} aria-hidden="true" />
                  <span>{g.label}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="control">
            Text ink
            <select
              value={page.ink}
              onChange={(e) => onChange((prev) => ({ ...prev, ink: e.target.value as InkName }))}
            >
              {INKS.map((i) => (
                <option key={i.value} value={i.value}>{i.label}</option>
              ))}
            </select>
          </label>
          <label className="control">
            Layout mode
            <select
              value={page.layout}
              onChange={(e) =>
                onChange((prev) => ({ ...prev, layout: e.target.value as 'sheet' | 'poster' }))
              }
            >
              <option value="sheet">Standard sheet (with running head)</option>
              <option value="poster">Poster sheet (full-bleed)</option>
            </select>
          </label>

          <label className="control">
            Japanese running mark
            <input
              value={page.fields.ja ?? ''}
              onChange={(e) => setField('ja', e.target.value)}
            />
          </label>
          <label className="control">
            Running head
            <input
              value={page.fields.head ?? ''}
              onChange={(e) => setField('head', e.target.value)}
            />
          </label>

          {page.layout === 'sheet' && (
            <label className="control span-2">
              Foot word
              <input
                value={page.word}
                placeholder="Giant cropped word standing on the foot of the sheet (optional)"
                onChange={(e) => {
                  const word = e.target.value
                  onChange((prev) => ({
                    ...prev,
                    word,
                    fields: { ...prev.fields, word },
                  }))
                }}
              />
            </label>
          )}

          <label className="control">
            Continuation of previous sheet
            <select
              value={page.continues ? 'true' : ''}
              onChange={(e) => onChange((prev) => ({ ...prev, continues: e.target.value === 'true' }))}
            >
              <option value="">No (starts a new piece)</option>
              <option value="true">Yes (stacks in Contents &amp; allows paper-to-paper)</option>
            </select>
          </label>
          <label className="control">
            Reading side band
            <select
              value={page.fields.band ?? ''}
              onChange={(e) => setField('band', e.target.value)}
            >
              <option value="">None</option>
              <option value="green">Green band</option>
              <option value="blue">Blue band</option>
            </select>
          </label>
        </div>
      )}
    </fieldset>
  )
}
