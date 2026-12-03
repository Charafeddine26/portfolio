export type Ground = 'red' | 'yellow' | 'paper' | 'blue' | 'green' | 'ink'
export type InkName = 'ink' | 'cream'
export type SectionName = 'cover' | 'journal' | 'reviews' | 'year' | 'work' | 'colophon'
export type Kind = 'cover' | 'opener' | 'reading' | 'review' | 'report' | 'plate' | 'colophon'

export interface Fact {
  dt: string
  dd: string
}

export interface Album {
  rank: number
  artist: string
  title: string
  year: string
  note: string
}

export interface Page {
  id: string
  kind: Kind
  form: string
  section: SectionName
  label: string
  ground: Ground
  ink: InkName
  continues: boolean
  title: string
  folio: string
  fields: Record<string, string>
  prose: string[]
  margins: string[]
  facts: Fact[]
  albums: Album[]
  transcript: string
}

export interface Piece {
  pages: number[]
  title: string
}

export interface PieceGroup {
  key: string
  name: string
  bg: string
  fg: string
  pieces: Piece[]
}

const GROUNDS = new Set<Ground>(['red', 'yellow', 'paper', 'blue', 'green', 'ink'])
const KINDS = new Set<Kind>(['cover', 'opener', 'reading', 'review', 'report', 'plate', 'colophon'])

/** Cover is 01. The uncut sheet is 02 and is not a file, so every later page is two ahead of its place in the strip. */
export function folioOf(index: number): string {
  const n = index === 0 ? 1 : index + 2
  return String(n).padStart(2, '0')
}

export function neighbourError(pages: Pick<Page, 'id' | 'ground' | 'continues'>[]): string | null {
  for (let i = 1; i < pages.length; i++) {
    const prev = pages[i - 1]
    const page = pages[i]
    if (!prev || !page) continue
    if (prev.ground !== page.ground) continue
    if (prev.ground === 'paper' && page.ground === 'paper' && page.continues) continue
    return `${prev.id} and ${page.id} share a ${page.ground} ground`
  }
  return null
}

export function groupPieces(pages: Page[]): PieceGroup[] {
  const defs: PieceGroup[] = [
    { key: 'issue', name: 'The issue', bg: '#ffe14a', fg: '#16120c', pieces: [] },
    { key: 'journal', name: 'Journal', bg: '#0c9a4a', fg: '#16120c', pieces: [] },
    { key: 'reviews', name: 'Reviews', bg: '#1a3bff', fg: '#fff6e4', pieces: [] },
    { key: 'year', name: 'Year', bg: '#f3e2c4', fg: '#16120c', pieces: [] },
    { key: 'work', name: 'Work', bg: '#e10600', fg: '#fff6e4', pieces: [] },
  ]
  const byKey = new Map(defs.map((group) => [group.key, group]))
  pages.forEach((page, index) => {
    const key = page.section === 'cover' || page.section === 'colophon' ? 'issue' : page.section
    const group = byKey.get(key)
    if (!group) return
    const last = group.pieces[group.pieces.length - 1]
    if ((page.label === 'Continued' || page.continues) && last) {
      last.pages.push(index)
      return
    }
    group.pieces.push({ pages: [index], title: page.title || page.label })
  })
  return defs
}

export function parsePage(raw: string, source = 'page'): Page {
  const text = raw.replace(/^\uFEFF/, '')
  if (!text.startsWith('---\n')) throw new Error(`${source} is missing front matter`)
  const end = text.indexOf('\n---\n', 4)
  if (end < 0) throw new Error(`${source} has unclosed front matter`)
  const fields: Record<string, string> = {}
  for (const line of text.slice(4, end).split('\n')) {
    if (!line.trim()) continue
    const cut = line.indexOf(':')
    if (cut < 0) continue
    fields[line.slice(0, cut).trim()] = line.slice(cut + 1).trim()
  }
  const body = text.slice(end + 5)
  const prose: string[] = []
  const margins: string[] = []
  const facts: Fact[] = []
  const albums: Album[] = []
  let transcript = ''
  if (fields.form === 'work') {
    transcript = body.replace(/^\n/, '').replace(/\n$/, '')
  } else if (fields.form === 'year-list') {
    for (const line of body.split('\n')) {
      if (!line.trim()) continue
      const parts = line.split(' | ')
      if (parts.length < 5) throw new Error(`${source} has a bad album line: ${line}`)
      const [rank, artist, title, year, ...note] = parts
      albums.push({
        rank: Number(rank),
        artist: artist ?? '',
        title: title ?? '',
        year: year ?? '',
        note: note.join(' | '),
      })
    }
  } else {
    for (const block of body.split(/\n\n+/)) {
      const lines = block.split('\n').map((line) => line.trim()).filter(Boolean)
      if (lines.length === 0) continue
      if (lines.every((line) => line.startsWith('@ '))) {
        margins.push(...lines.map((line) => line.slice(2).trim()))
        continue
      }
      if (lines.every((line) => line.startsWith('| '))) {
        for (const line of lines) {
          const rest = line.slice(2)
          const cut = rest.indexOf(' | ')
          if (cut < 0) throw new Error(`${source} has a bad fact: ${line}`)
          facts.push({ dt: rest.slice(0, cut), dd: rest.slice(cut + 3) })
        }
        continue
      }
      prose.push(lines.join(' '))
    }
  }
  const kind = fields.kind
  const ground = fields.ground
  if (!kind || !KINDS.has(kind as Kind)) throw new Error(`${source} has a bad kind`)
  if (!ground || !GROUNDS.has(ground as Ground)) throw new Error(`${source} has a bad ground`)
  return {
    id: required(fields, 'id', source),
    kind: kind as Kind,
    form: fields.form ?? '',
    section: required(fields, 'section', source) as SectionName,
    label: required(fields, 'label', source),
    ground: ground as Ground,
    ink: (fields.ink === 'cream' ? 'cream' : 'ink'),
    continues: fields.continues === 'true',
    title: required(fields, 'title', source),
    folio: '',
    fields,
    prose,
    margins,
    facts,
    albums,
    transcript,
  }
}

function required(fields: Record<string, string>, key: string, source: string): string {
  const value = fields[key]
  if (!value) throw new Error(`${source} is missing ${key}`)
  return value
}
