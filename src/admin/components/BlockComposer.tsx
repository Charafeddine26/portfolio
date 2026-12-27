import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  BLOCK_CATALOG,
  createEmptyBlock,
  nextBlockId,
  type Block,
  type LeafBlock,
  type SplitBlock,
} from '../../blocks.ts'
import { LeafBlockEditor, type EditorContext } from '../editors/BlockEditors.tsx'

interface BlockComposerProps {
  blocks: Block[]
  ctx: EditorContext
  onChange: (next: Block[]) => void
}

function labelFor(type: Block['type']): string {
  return BLOCK_CATALOG.find((item) => item.type === type)?.label ?? type
}

function cloneBlock<T extends Block>(block: T): T {
  const copy = structuredClone(block)
  copy.id = nextBlockId(copy.type)
  if (copy.type === 'split') {
    copy.left = copy.left.map((b) => ({ ...b, id: nextBlockId(b.type) }))
    copy.right = copy.right.map((b) => ({ ...b, id: nextBlockId(b.type) }))
  }
  return copy
}

export function BlockComposer({ blocks, ctx, onChange }: BlockComposerProps) {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [paletteOpen, setPaletteOpen] = useState(false)

  const toggle = (id: string) => setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }))

  const move = (idx: number, dir: -1 | 1) => {
    const to = idx + dir
    if (to < 0 || to >= blocks.length) return
    const next = [...blocks]
    const [blk] = next.splice(idx, 1)
    if (blk) next.splice(to, 0, blk)
    onChange(next)
  }

  const updateAt = (idx: number, nextBlock: Block) => {
    onChange(blocks.map((b, i) => (i === idx ? nextBlock : b)))
  }

  const duplicateAt = (idx: number) => {
    const target = blocks[idx]
    if (!target) return
    const next = [...blocks]
    next.splice(idx + 1, 0, cloneBlock(target))
    onChange(next)
  }

  const removeAt = (idx: number) => {
    onChange(blocks.filter((_, i) => i !== idx))
  }

  const addBlock = (type: Block['type']) => {
    onChange([...blocks, createEmptyBlock(type)])
    setPaletteOpen(false)
  }

  return (
    <div className="block-composer">
      <div className="composer-head">
        <h3>Page blocks ({blocks.length})</h3>
        <button
          type="button"
          className="button button-ink btn-sm"
          onClick={() => setPaletteOpen((o) => !o)}
        >
          <Plus size={14} /> Add block
        </button>
      </div>

      {paletteOpen && (
        <div className="block-palette" role="region" aria-label="Add block">
          <div className="palette-grid">
            {BLOCK_CATALOG.map((item) => (
              <button
                key={item.type}
                type="button"
                className="palette-item"
                onClick={() => addBlock(item.type)}
              >
                <span className="palette-cat">{item.category}</span>
                <strong>{item.label}</strong>
                <small>{item.summary}</small>
              </button>
            ))}
          </div>
        </div>
      )}

      {blocks.length === 0 && (
        <div className="composer-empty">
          <p>This sheet has no blocks yet. Add a block above to compose it.</p>
        </div>
      )}

      <div className="blocks-list">
        {blocks.map((block, idx) => {
          const isCollapsed = Boolean(collapsed[block.id])
          return (
            <section key={block.id} className="block-card">
              <header className="block-card-head">
                <button
                  type="button"
                  className="block-collapse-btn"
                  onClick={() => toggle(block.id)}
                  aria-expanded={!isCollapsed}
                >
                  {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
                  <strong>{labelFor(block.type)}</strong>
                </button>
                <div className="block-card-actions">
                  <button type="button" className="icon-btn-sm" disabled={idx === 0} onClick={() => move(idx, -1)} title="Move block up">
                    <ArrowUp size={13} />
                  </button>
                  <button type="button" className="icon-btn-sm" disabled={idx === blocks.length - 1} onClick={() => move(idx, 1)} title="Move block down">
                    <ArrowDown size={13} />
                  </button>
                  <button type="button" className="icon-btn-sm" onClick={() => duplicateAt(idx)} title="Duplicate block">
                    <Copy size={13} />
                  </button>
                  <button type="button" className="icon-btn-sm is-danger" onClick={() => removeAt(idx)} title="Delete block">
                    <Trash2 size={13} />
                  </button>
                </div>
              </header>

              {!isCollapsed && (
                <div className="block-card-body">
                  {block.type === 'split' ? (
                    <SplitEditor
                      block={block}
                      ctx={ctx}
                      onChange={(nextSplit) => updateAt(idx, nextSplit)}
                    />
                  ) : (
                    <LeafBlockEditor
                      block={block}
                      ctx={ctx}
                      onChange={(nextLeaf) => updateAt(idx, nextLeaf)}
                    />
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}

function SplitEditor({
  block,
  ctx,
  onChange,
}: {
  block: SplitBlock
  ctx: EditorContext
  onChange: (next: SplitBlock) => void
}) {
  const leafChoices = BLOCK_CATALOG.filter((item) => item.type !== 'split' && item.type !== 'poster')

  const updateCol = (side: 'left' | 'right', nextList: LeafBlock[]) => {
    onChange({ ...block, [side]: nextList })
  }

  const addToCol = (side: 'left' | 'right', type: Block['type']) => {
    if (!type) return
    const created = createEmptyBlock(type)
    if (created.type === 'split') return
    updateCol(side, [...block[side], created])
  }

  const renderCol = (side: 'left' | 'right', title: string) => {
    const items = block[side]
    return (
      <div className="split-editor-col">
        <div className="split-col-head">
          <span className="admin-kicker">{title} ({items.length})</span>
          <select
            className="add-col-select"
            value=""
            onChange={(e) => {
              addToCol(side, e.target.value as Block['type'])
              e.target.value = ''
            }}
          >
            <option value="">+ Add block…</option>
            {leafChoices.map((c) => (
              <option key={c.type} value={c.type}>{c.label}</option>
            ))}
          </select>
        </div>

        {items.map((leaf, i) => (
          <div key={leaf.id} className="split-leaf-card">
            <div className="split-leaf-head">
              <strong>{labelFor(leaf.type)}</strong>
              <div className="block-card-actions">
                <button
                  type="button"
                  className="icon-btn-sm"
                  disabled={i === 0}
                  onClick={() => {
                    const next = [...items]
                    const [m] = next.splice(i, 1)
                    if (m) next.splice(i - 1, 0, m)
                    updateCol(side, next)
                  }}
                >
                  <ArrowUp size={12} />
                </button>
                <button
                  type="button"
                  className="icon-btn-sm"
                  disabled={i === items.length - 1}
                  onClick={() => {
                    const next = [...items]
                    const [m] = next.splice(i, 1)
                    if (m) next.splice(i + 1, 0, m)
                    updateCol(side, next)
                  }}
                >
                  <ArrowDown size={12} />
                </button>
                <button
                  type="button"
                  className="icon-btn-sm is-danger"
                  onClick={() => updateCol(side, items.filter((_, idx) => idx !== i))}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
            <LeafBlockEditor
              block={leaf}
              ctx={ctx}
              onChange={(nextLeaf) => updateCol(side, items.map((l, idx) => (idx === i ? nextLeaf : l)))}
            />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="block-stack-fields">
      <div className="field-grid">
        <label className="control">
          Column ratio
          <select
            value={block.ratio}
            onChange={(e) => onChange({ ...block, ratio: e.target.value as SplitBlock['ratio'] })}
          >
            <option value="1:1">Equal (1 : 1)</option>
            <option value="1.1:1">Slightly wider left (1.1 : 1)</option>
            <option value="1:1.15">Slightly wider right (1 : 1.15)</option>
            <option value="1.4:1">Wide left (1.4 : 1)</option>
          </select>
        </label>
        <label className="control">
          Vertical alignment
          <select
            value={block.align}
            onChange={(e) => onChange({ ...block, align: e.target.value as SplitBlock['align'] })}
          >
            <option value="start">Top (start)</option>
            <option value="center">Center</option>
            <option value="end">Bottom (end)</option>
          </select>
        </label>
      </div>
      <div className="split-editor-grid">
        {renderCol('left', 'Left column')}
        {renderCol('right', 'Right column')}
      </div>
    </div>
  )
}
