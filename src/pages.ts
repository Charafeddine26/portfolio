import { parse as parseYaml } from 'yaml'
import { nextBlockId, type Block } from './blocks.ts'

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
  image?: string
  alt?: string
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
  word: string
  folio: string
  format: 1 | 2
  layout: 'sheet' | 'poster'
  fields: Record<string, string>
  blocks: Block[]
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
  if (!text.startsWith('---\n') && !text.startsWith('---\r\n')) {
    throw new Error(`${source} is missing front matter`)
  }
  const openerLen = text.startsWith('---\r\n') ? 5 : 4
  const closeMatch = /\r?\n---(?:\r?\n|$)/.exec(text.slice(openerLen))
  if (!closeMatch || closeMatch.index === undefined) {
    throw new Error(`${source} has unclosed front matter`)
  }
  const headText = text.slice(openerLen, openerLen + closeMatch.index)
  const body = text.slice(openerLen + closeMatch.index + closeMatch[0].length)

  if (/^(?:format:\s*2|blocks:)/m.test(headText)) {
    return parseV2Page(headText, body, source)
  }
  return parseV1Page(headText, body, source)
}

function parseV2Page(headText: string, body: string, source: string): Page {
  const data = (parseYaml(headText) ?? {}) as Record<string, unknown>
  const fields: Record<string, string> = {}
  for (const [k, v] of Object.entries(data)) {
    if (k === 'blocks' || k === 'format' || k === 'layout') continue
    if (v === null || v === undefined) continue
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      fields[k] = String(v)
    }
  }
  const kind = String(data.kind ?? 'reading')
  const ground = String(data.ground ?? 'paper')
  if (!KINDS.has(kind as Kind)) throw new Error(`${source} has a bad kind`)
  if (!GROUNDS.has(ground as Ground)) throw new Error(`${source} has a bad ground`)
  const layout = data.layout === 'poster' || kind === 'cover' || kind === 'opener' ? 'poster' : 'sheet'
  const blocks = Array.isArray(data.blocks) ? (data.blocks as Block[]) : []
  const normalizedBlocks = blocks.map((b) => ensureBlockId(b))
  const { prose, margins, facts, albums, transcript } = extractLegacySignals(normalizedBlocks, body)

  return {
    id: required(fields, 'id', source),
    kind: kind as Kind,
    form: fields.form ?? '',
    section: required(fields, 'section', source) as SectionName,
    label: required(fields, 'label', source),
    ground: ground as Ground,
    ink: fields.ink === 'cream' ? 'cream' : 'ink',
    continues: fields.continues === 'true',
    title: required(fields, 'title', source),
    word: fields.word ?? '',
    folio: '',
    format: 2,
    layout,
    fields,
    blocks: normalizedBlocks,
    prose,
    margins,
    facts,
    albums,
    transcript,
  }
}

function ensureBlockId(block: Block): Block {
  const id = block.id || nextBlockId(block.type)
  if (block.type === 'split') {
    return {
      ...block,
      id,
      left: (block.left ?? []).map((b) => ({ ...b, id: b.id || nextBlockId(b.type) })),
      right: (block.right ?? []).map((b) => ({ ...b, id: b.id || nextBlockId(b.type) })),
    }
  }
  return { ...block, id }
}

function extractLegacySignals(blocks: Block[], fallbackBody: string): {
  prose: string[]
  margins: string[]
  facts: Fact[]
  albums: Album[]
  transcript: string
} {
  const prose: string[] = []
  const margins: string[] = []
  const facts: Fact[] = []
  const albums: Album[] = []
  let transcript = fallbackBody.trim()

  const walk = (list: Block[]): void => {
    for (const block of list) {
      if (block.type === 'prose') {
        prose.push(...block.paragraphs)
        margins.push(...block.margins)
      } else if (block.type === 'facts') {
        facts.push(...block.rows.map((r) => ({ dt: r.key, dd: r.value })))
      } else if (block.type === 'ranked-list') {
        albums.push(
          ...block.items.map((item) => ({
            rank: item.rank,
            artist: item.creator,
            title: item.title,
            year: item.year,
            note: item.note,
            image: item.image,
            alt: item.alt,
          })),
        )
      } else if (block.type === 'transcript') {
        transcript = block.text
      } else if (block.type === 'split') {
        walk(block.left)
        walk(block.right)
      }
    }
  }
  walk(blocks)
  return { prose, margins, facts, albums, transcript }
}

function parseV1Page(headText: string, body: string, source: string): Page {
  const fields: Record<string, string> = {}
  for (const line of headText.split(/\r?\n/)) {
    if (!line.trim()) continue
    const cut = line.indexOf(':')
    if (cut < 0) continue
    fields[line.slice(0, cut).trim()] = line.slice(cut + 1).trim()
  }
  const prose: string[] = []
  const margins: string[] = []
  const facts: Fact[] = []
  const albums: Album[] = []
  let transcript = ''
  if (fields.form === 'work') {
    transcript = body.replace(/^\n/, '').replace(/\n$/, '')
  } else if (fields.form === 'year-list') {
    for (const line of body.split(/\r?\n/)) {
      if (!line.trim()) continue
      const parts = line.split(' | ')
      if (parts.length < 5) throw new Error(`${source} has a bad album line: ${line}`)
      const [rank, artist, title, year, ...rest] = parts
      const note = rest.length >= 2 && /\.(jpg|jpeg|png|webp|gif)$/i.test(rest[rest.length - 1] ?? '')
        ? rest.slice(0, -1).join(' | ')
        : rest.join(' | ')
      const image = rest.length >= 2 && /\.(jpg|jpeg|png|webp|gif)$/i.test(rest[rest.length - 1] ?? '')
        ? rest[rest.length - 1]
        : undefined
      albums.push({
        rank: Number(rank),
        artist: artist ?? '',
        title: title ?? '',
        year: year ?? '',
        note,
        image,
      })
    }
  } else {
    for (const block of body.split(/\n\n+/)) {
      const lines = block.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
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
  const layout: 'sheet' | 'poster' = kind === 'cover' || kind === 'opener' ? 'poster' : 'sheet'

  const page: Page = {
    id: required(fields, 'id', source),
    kind: kind as Kind,
    form: fields.form ?? '',
    section: required(fields, 'section', source) as SectionName,
    label: required(fields, 'label', source),
    ground: ground as Ground,
    ink: fields.ink === 'cream' ? 'cream' : 'ink',
    continues: fields.continues === 'true',
    title: required(fields, 'title', source),
    word: fields.word ?? '',
    folio: '',
    format: 1,
    layout,
    fields,
    blocks: [],
    prose,
    margins,
    facts,
    albums,
    transcript,
  }
  page.blocks = legacyPageToBlocks(page)
  return page
}

export function legacyPageToBlocks(page: Page): Block[] {
  if (page.kind === 'cover') {
    return [
      {
        id: 'cover-poster',
        type: 'poster',
        variant: 'cover',
        word: page.fields.word ?? 'Uncut',
        topLeft: page.fields.volume ?? '',
        topCenter: page.fields.ja ?? '',
        topRight: page.fields.year ?? '',
        bandColor: 'blue',
        bandText: page.fields.band ?? '',
        stamp: page.fields.stamp ?? '',
      },
    ]
  }
  if (page.kind === 'opener') {
    return [
      {
        id: 'opener-poster',
        type: 'poster',
        variant: 'opener',
        word: page.fields.word ?? '',
        topLeft: page.fields.ja ?? '',
        topCenter: page.fields.head ?? '',
        topRight: '{folio}',
        bandColor: 'red',
        bandText: page.fields.band ?? '',
        date: page.fields.date ?? '',
        aside: page.fields.aside ?? '',
      },
    ]
  }
  if (page.kind === 'reading') {
    return [
      {
        id: 'reading-prose',
        type: 'prose',
        heading: page.fields.heading ?? '',
        conthead: page.fields.conthead ?? '',
        paragraphs: [...page.prose],
        margins: [...page.margins],
        dropCap: !page.fields.conthead,
        endMark: page.fields.end === 'true',
      },
    ]
  }
  if (page.form === 'book' || page.form === 'film') {
    return [
      {
        id: 'review-head',
        type: 'header',
        kicker: page.fields.kicker ?? '',
        title: page.title,
      },
      {
        id: 'review-split',
        type: 'split',
        ratio: '1.1:1',
        align: 'start',
        left: [{ id: 'review-prose', type: 'prose', paragraphs: [...page.prose], margins: [] }],
        right: [{ id: 'review-facts', type: 'facts', variant: 'boxed', rows: page.facts.map((f) => ({ key: f.dt, value: f.dd })) }],
      },
    ]
  }
  if (page.form === 'painting') {
    return [
      {
        id: 'painting-split',
        type: 'split',
        ratio: '1:1.15',
        align: 'start',
        left: [
          { id: 'painting-head', type: 'header', kicker: page.fields.kicker ?? '', title: page.title },
          { id: 'painting-prose', type: 'prose', paragraphs: [...page.prose], margins: [] },
        ],
        right: [
          {
            id: 'painting-plate',
            type: 'plate',
            image: page.fields.image ?? '',
            alt: page.fields.alt ?? '',
            plateLabel: page.fields.plate ?? '',
            caption: page.fields.caption ?? '',
            aspect: 'auto',
            fit: 'cover',
          },
        ],
      },
    ]
  }
  if (page.form === 'year') {
    return [
      { id: 'year-head', type: 'header', title: page.title, bar: page.fields.bar ?? '' },
      {
        id: 'year-index',
        type: 'index-nav',
        targetSection: 'year',
        totals: [
          { key: 'Retained', value: page.fields.retained ?? '' },
          { key: 'Returned', value: page.fields.returned ?? '' },
        ],
      },
    ]
  }
  if (page.form === 'year-list') {
    return [
      { id: 'list-head', type: 'header', conthead: '{auto}' },
      {
        id: 'list-items',
        type: 'ranked-list',
        columns: 2,
        mediaAspect: 'square',
        showRank: true,
        items: page.albums.map((a) => ({
          rank: a.rank,
          title: a.title,
          creator: a.artist,
          year: a.year,
          note: a.note,
          image: a.image,
          alt: a.alt,
        })),
      },
    ]
  }
  if (page.form === 'record') {
    return [
      { id: 'record-head', type: 'header', kicker: page.fields.kicker ?? '', title: page.title },
      {
        id: 'record-split',
        type: 'split',
        ratio: '1:1',
        align: 'start',
        left: [
          { id: 'record-prose', type: 'prose', paragraphs: [...page.prose], margins: [] },
          { id: 'record-audio', type: 'audio', audio: page.fields.audio ?? '', track: page.fields.track ?? '', credit: page.fields.credit ?? '' },
        ],
        right: [
          {
            id: 'record-plate',
            type: 'plate',
            image: page.fields.image ?? '',
            alt: page.fields.sleeve ?? '',
            plateLabel: page.fields.plate ?? '',
            caption: page.fields.caption ?? '',
            fallbackSleeve: true,
          },
        ],
      },
    ]
  }
  if (page.form === 'work') {
    const blocks: Block[] = [
      {
        id: 'work-split',
        type: 'split',
        ratio: '1:1.15',
        align: 'end',
        left: [{ id: 'work-head', type: 'header', kicker: page.fields.kicker ?? '', say: page.fields.say ?? '', title: page.title }],
        right: [
          {
            id: 'work-spec',
            type: 'facts',
            variant: 'spec',
            rows: [
              { key: 'What it is', value: page.fields.what ?? '' },
              { key: 'Runs on', value: page.fields.runs ?? '' },
              { key: 'What changed', value: page.fields.changed ?? '' },
              { key: 'Year', value: page.fields.year ?? '' },
            ],
          },
        ],
      },
    ]
    if (page.transcript) {
      const figure = page.fields.figure ?? ''
      const cut = figure.indexOf(' | ')
      blocks.push({
        id: 'work-transcript',
        type: 'transcript',
        text: page.transcript,
        plateLabel: cut < 0 ? figure : figure.slice(0, cut),
        caption: cut < 0 ? '' : figure.slice(cut + 3),
      })
    }
    blocks.push({
      id: 'work-source',
      type: 'source',
      label: 'Source',
      value: page.fields.source ?? '',
    })
    return blocks
  }
  return [
    {
      id: 'colophon-meta',
      type: 'colophon-meta',
      heading: 'Imprint',
      name: page.fields.name ?? '',
      volume: page.fields.volume ?? '',
      date: page.fields.date ?? '',
      stamp: page.fields.stamp ?? '',
      faces: [
        { key: 'Display', value: page.fields.display ?? '' },
        { key: 'Gothic', value: page.fields.gothic ?? '' },
        { key: 'Column', value: page.fields.column ?? '' },
        { key: 'Running head', value: page.fields.running ?? '' },
      ],
      credits: [
        { key: 'Plate 1', value: page.fields.plate ?? '' },
        { key: 'Sound', value: page.fields.sound ?? '' },
        { key: 'Copy', value: page.fields.copy ?? '' },
      ],
    },
  ]
}

function required(fields: Record<string, string>, key: string, source: string): string {
  const value = fields[key]
  if (!value) throw new Error(`${source} is missing ${key}`)
  return value
}
