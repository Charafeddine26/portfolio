import { neighbourError, parsePage, type Page } from './pages.ts'

/** One sheet of the issue as the editor holds it: a file name and its exact text. */
export interface RawDoc {
  file: string
  raw: string
}

/** Files are ordered by name, so the number is the position in the issue. */
export const FILE_NAME = /^\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Write a parsed sheet back to the text the site reads. */
export function serializeDoc(page: Page): string {
  const head = Object.entries(page.fields)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')
  return `---\n${head}\n---\n${bodyText(page)}`
}

function bodyText(page: Page): string {
  if (page.form === 'work') {
    const text = page.transcript.replace(/^\n+/, '').replace(/\s+$/, '')
    return text ? `\n${text}\n` : ''
  }
  if (page.form === 'year-list') {
    const rows = page.albums.map((album) => `${album.rank} | ${album.artist} | ${album.title} | ${album.year} | ${album.note}`)
    return rows.length ? `\n${rows.join('\n')}\n` : ''
  }
  const blocks: string[] = []
  const prose = page.prose.map(oneLine).filter(Boolean)
  if (prose.length) blocks.push(prose.join('\n'))
  const margins = page.margins.map(oneLine).filter(Boolean)
  if (margins.length) blocks.push(margins.map((line) => `@ ${line}`).join('\n'))
  const facts = page.facts.map((fact) => ({ dt: oneLine(fact.dt), dd: oneLine(fact.dd) })).filter((fact) => fact.dt || fact.dd)
  if (facts.length) blocks.push(facts.map((fact) => `| ${fact.dt} | ${fact.dd}`).join('\n'))
  return blocks.length ? `\n${blocks.join('\n\n')}\n` : ''
}

/** The file format is line based: one paragraph, one fact, one field to a line. */
function oneLine(value: string): string {
  return value.replace(/\s*\n\s*/g, ' ').trim()
}

/** Bring a sheet to the state it would be in after being written and read back. */
export function normalizeDoc(page: Page): Page {
  const next = structuredClone(page)
  for (const [key, value] of Object.entries(next.fields)) next.fields[key] = oneLine(value)
  next.prose = next.prose.map(oneLine).filter(Boolean)
  next.margins = next.margins.map(oneLine).filter(Boolean)
  next.facts = next.facts.map((fact) => ({ dt: oneLine(fact.dt), dd: oneLine(fact.dd) })).filter((fact) => fact.dt || fact.dd)
  next.albums = next.albums.map((album) => ({
    rank: Number.isFinite(album.rank) ? Math.trunc(album.rank) : 0,
    artist: oneLine(album.artist),
    title: oneLine(album.title),
    year: oneLine(album.year),
    note: oneLine(album.note),
  }))
  next.transcript = next.transcript.replace(/^\n+/, '').replace(/\s+$/, '')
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
  return { raw, problems: diffDoc(clean, read) }
}

function diffDoc(written: Page, read: Page): string[] {
  const problems: string[] = []
  const keys = new Set([...Object.keys(written.fields), ...Object.keys(read.fields)])
  for (const key of keys) {
    const before = written.fields[key] ?? ''
    const after = read.fields[key] ?? ''
    if (before !== after) problems.push(`The line “${key}:” would come back different.`)
  }
  for (const text of written.prose) {
    if (read.prose.includes(text)) continue
    if (text.startsWith('@ ')) {
      problems.push('A paragraph cannot start with “@ ” — the line would be read as a margin note. Reword it, or move it into the margin notes.')
    } else if (text.startsWith('| ')) {
      problems.push('A paragraph cannot start with “| ” — the line would be read as a fact line. Reword it.')
    } else {
      problems.push(`The paragraph starting “${clip(text)}” would not survive the file.`)
    }
  }
  for (const text of read.prose) {
    if (!written.prose.includes(text)) problems.push(`The paragraph starting “${clip(text)}” would appear without being written.`)
  }
  if (written.margins.join('\n') !== read.margins.join('\n')) problems.push('The margin notes would come back different.')
  if (factsKey(written) !== factsKey(read)) problems.push('The fact lines would come back different.')
  if (albumsKey(written) !== albumsKey(read)) problems.push('The list rows would come back different.')
  if (written.transcript !== read.transcript) problems.push('The transcript would come back different.')
  return problems
}

function factsKey(page: Page): string {
  return page.facts.map((fact) => JSON.stringify([fact.dt, fact.dd])).join('\n')
}

function albumsKey(page: Page): string {
  return page.albums
    .map((album) => JSON.stringify([album.rank, album.artist, album.title, album.year, album.note]))
    .join('\n')
}

function clip(text: string): string {
  return text.length > 40 ? `${text.slice(0, 40)}…` : text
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
