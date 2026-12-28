import { stringify as stringifyYaml } from 'yaml'
import type { Block, LeafBlock } from './blocks.ts'
import { neighbourError, parsePage, type Page } from './pages.ts'

/** One sheet of the issue as the editor holds it: a file name and its exact text. */
export interface RawDoc {
  file: string
  raw: string
}

/** Files are ordered by name, so the number is the position in the issue. */
export const FILE_NAME = /^\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Write a parsed sheet back to the text the site reads (v2 YAML blocks format). */
export function serializeDoc(page: Page): string {
  const clean = normalizeDoc(page)
  const frontmatter: Record<string, unknown> = {
    format: 2,
    id: clean.id,
    kind: clean.kind,
  }
  if (clean.form) frontmatter.form = clean.form
  frontmatter.section = clean.section
  frontmatter.label = clean.label
  frontmatter.ground = clean.ground
  frontmatter.ink = clean.ink
  if (clean.continues) frontmatter.continues = true
  frontmatter.layout = clean.layout
  frontmatter.title = clean.title
  if (clean.word) frontmatter.word = clean.word

  const envelopeKeys = new Set([
    'format', 'id', 'kind', 'form', 'section', 'label',
    'ground', 'ink', 'continues', 'layout', 'title', 'word', 'blocks',
  ])
  for (const [key, value] of Object.entries(clean.fields)) {
    if (envelopeKeys.has(key) || !value) continue
    frontmatter[key] = value
  }
  frontmatter.blocks = clean.blocks

  const yamlText = stringifyYaml(frontmatter, {
    lineWidth: 0,
    defaultStringType: 'PLAIN',
    defaultKeyType: 'PLAIN',
  }).trimEnd()

  return `---\n${yamlText}\n---\n`
}

function oneLine(value: string): string {
  return value.replace(/\s*\n\s*/g, ' ').trim()
}

function multiParagraph(value: string): string {
  return value
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n')
}

function normalizeLeaf(block: LeafBlock): LeafBlock {
  switch (block.type) {
    case 'header':
      return {
        id: block.id,
        type: 'header',
        ...(block.kicker ? { kicker: oneLine(block.kicker) } : {}),
        ...(block.say ? { say: oneLine(block.say) } : {}),
        ...(block.title ? { title: oneLine(block.title) } : {}),
        ...(block.conthead ? { conthead: oneLine(block.conthead) } : {}),
        ...(block.bar ? { bar: oneLine(block.bar) } : {}),
      }
    case 'prose':
      return {
        id: block.id,
        type: 'prose',
        ...(block.heading ? { heading: oneLine(block.heading) } : {}),
        ...(block.conthead ? { conthead: oneLine(block.conthead) } : {}),
        paragraphs: block.paragraphs.map(oneLine).filter(Boolean),
        margins: block.margins.map(oneLine).filter(Boolean),
        ...(typeof block.dropCap === 'boolean' ? { dropCap: block.dropCap } : {}),
        ...(block.endMark ? { endMark: true } : {}),
      }
    case 'ranked-list':
      return {
        id: block.id,
        type: 'ranked-list',
        columns: block.columns ?? 2,
        mediaAspect: block.mediaAspect ?? 'square',
        showRank: block.showRank !== false,
        items: block.items.map((item) => ({
          rank: Number.isFinite(item.rank) ? Math.trunc(item.rank) : 0,
          title: oneLine(item.title),
          creator: oneLine(item.creator),
          year: oneLine(item.year),
          note: multiParagraph(item.note),
          ...(item.image ? { image: oneLine(item.image) } : {}),
          ...(item.alt ? { alt: oneLine(item.alt) } : {}),
          ...(item.palette ? { palette: oneLine(item.palette) } : {}),
        })),
      }
    case 'facts':
      return {
        id: block.id,
        type: 'facts',
        variant: block.variant,
        rows: block.rows
          .map((row) => ({ key: oneLine(row.key), value: oneLine(row.value) }))
          .filter((row) => row.key || row.value),
      }
    case 'plate':
      return {
        id: block.id,
        type: 'plate',
        ...(block.image ? { image: oneLine(block.image) } : {}),
        ...(block.alt ? { alt: oneLine(block.alt) } : {}),
        ...(block.plateLabel ? { plateLabel: oneLine(block.plateLabel) } : {}),
        ...(block.caption ? { caption: oneLine(block.caption) } : {}),
        ...(block.aspect && block.aspect !== 'auto' ? { aspect: block.aspect } : {}),
        ...(block.fit && block.fit !== 'cover' ? { fit: block.fit } : {}),
        ...(block.fallbackSleeve ? { fallbackSleeve: true } : {}),
        ...(block.sleevePalette ? { sleevePalette: oneLine(block.sleevePalette) } : {}),
      }
    case 'audio':
      return {
        id: block.id,
        type: 'audio',
        ...(block.audio ? { audio: oneLine(block.audio) } : {}),
        ...(block.track ? { track: oneLine(block.track) } : {}),
        ...(block.credit ? { credit: oneLine(block.credit) } : {}),
      }
    case 'transcript':
      return {
        id: block.id,
        type: 'transcript',
        text: block.text.replace(/^\n+/, '').replace(/\s+$/, ''),
        ...(block.plateLabel ? { plateLabel: oneLine(block.plateLabel) } : {}),
        ...(block.caption ? { caption: oneLine(block.caption) } : {}),
      }
    case 'source':
      return {
        id: block.id,
        type: 'source',
        label: oneLine(block.label),
        value: oneLine(block.value),
        ...(block.url ? { url: oneLine(block.url) } : {}),
      }
    case 'index-nav':
      return {
        id: block.id,
        type: 'index-nav',
        targetSection: block.targetSection,
        totals: block.totals.map((t) => ({ key: oneLine(t.key), value: oneLine(t.value) })),
      }
    case 'poster':
      return {
        id: block.id,
        type: 'poster',
        variant: block.variant,
        word: oneLine(block.word),
        ...(block.topLeft ? { topLeft: oneLine(block.topLeft) } : {}),
        ...(block.topCenter ? { topCenter: oneLine(block.topCenter) } : {}),
        ...(block.topRight ? { topRight: oneLine(block.topRight) } : {}),
        ...(block.bandColor ? { bandColor: block.bandColor } : {}),
        ...(block.bandText ? { bandText: oneLine(block.bandText) } : {}),
        ...(block.stamp ? { stamp: oneLine(block.stamp) } : {}),
        ...(block.notice ? { notice: oneLine(block.notice) } : {}),
        ...(block.date ? { date: oneLine(block.date) } : {}),
        ...(block.aside ? { aside: oneLine(block.aside) } : {}),
      }
    case 'colophon-meta':
      return {
        id: block.id,
        type: 'colophon-meta',
        ...(block.heading ? { heading: oneLine(block.heading) } : {}),
        ...(block.name ? { name: oneLine(block.name) } : {}),
        ...(block.volume ? { volume: oneLine(block.volume) } : {}),
        ...(block.date ? { date: oneLine(block.date) } : {}),
        ...(block.stamp ? { stamp: oneLine(block.stamp) } : {}),
        faces: block.faces.map((f) => ({ key: oneLine(f.key), value: oneLine(f.value) })).filter((f) => f.key || f.value),
        credits: block.credits.map((c) => ({ key: oneLine(c.key), value: oneLine(c.value) })).filter((c) => c.key || c.value),
      }
  }
}

function normalizeBlock(block: Block): Block {
  if (block.type === 'split') {
    return {
      id: block.id,
      type: 'split',
      ratio: block.ratio,
      align: block.align,
      left: block.left.map(normalizeLeaf),
      right: block.right.map(normalizeLeaf),
    }
  }
  return normalizeLeaf(block)
}

/** Bring a sheet to the state it would be in after being written and read back. */
export function normalizeDoc(page: Page): Page {
  const next = structuredClone(page)
  next.format = 2
  next.id = oneLine(next.id)
  next.label = oneLine(next.label)
  next.title = oneLine(next.title)
  next.word = oneLine(next.word ?? '')
  next.form = oneLine(next.form)
  for (const [key, value] of Object.entries(next.fields)) next.fields[key] = oneLine(value)
  next.fields.id = next.id
  next.fields.kind = next.kind
  if (next.form) next.fields.form = next.form
  next.fields.section = next.section
  next.fields.label = next.label
  next.fields.ground = next.ground
  next.fields.ink = next.ink
  next.fields.title = next.title
  if (next.word) next.fields.word = next.word
  else delete next.fields.word
  if (next.continues) next.fields.continues = 'true'
  else delete next.fields.continues
  next.blocks = next.blocks.map(normalizeBlock)
  return next
}

export interface WriteCheck {
  /** The text that would be written to disk. */
  raw: string
  /** Why the text would not read back the way it was written. Empty means safe to save. */
  problems: string[]
}

/**
 * Prepare a sheet for the file. The editor only writes what it can read back:
 * if reading the text back would change it, the save is held with an explanation.
 */
export function verifyWrite(page: Page): WriteCheck {
  const clean = normalizeDoc(page)
  const raw = serializeDoc(clean)
  let read: Page
  try {
    read = parsePage(raw, 'this sheet')
  } catch (error) {
    return { raw, problems: [message(error)] }
  }
  const problems: string[] = []
  if (read.id !== clean.id) problems.push('The sheet id would come back different.')
  if (read.title !== clean.title) problems.push('The sheet title would come back different.')
  if (read.word !== clean.word) problems.push('The sheet word would come back different.')
  if (JSON.stringify(read.blocks) !== JSON.stringify(clean.blocks)) {
    problems.push('One or more blocks would not round-trip cleanly.')
  }
  return { raw, problems }
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export interface Validation {
  /** Per file: null when it reads, otherwise why it does not. */
  files: Record<string, string | null>
  /** A problem that only exists between sheets, such as two loud grounds touching. */
  issue: string | null
}

/** Read every sheet the way the site does, on its own and as one issue. */
export function validateDocs(docs: RawDoc[]): Validation {
  const files: Record<string, string | null> = {}
  const pages: Page[] = []
  let allRead = true
  for (const doc of docs) {
    if (!FILE_NAME.test(doc.file)) {
      files[doc.file] = `“${doc.file}” is not a sheet name the issue can read.`
      allRead = false
      continue
    }
    try {
      pages.push(parsePage(doc.raw, doc.file))
      files[doc.file] = null
    } catch (error) {
      files[doc.file] = message(error)
      allRead = false
    }
  }
  let issue: string | null = null
  if (allRead) {
    issue = neighbourError(pages)
    if (!issue) issue = duplicateId(pages)
  }
  return { files, issue }
}

function duplicateId(pages: Page[]): string | null {
  const seen = new Map<string, Page>()
  for (const page of pages) {
    const first = seen.get(page.id)
    if (first) return `“${page.id}” is the id of both this sheet and “${first.id}”. Ids have to be one sheet each.`
    seen.set(page.id, page)
  }
  return null
}
