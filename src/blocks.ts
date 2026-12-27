import type { Ground, InkName, Kind, SectionName } from './pages.ts'

export type BlockId = string

export interface FactRow {
  key: string
  value: string
}

export interface RankedItem {
  rank: number
  title: string
  creator: string
  year: string
  note: string
  image?: string
  alt?: string
  palette?: string
}

export interface HeaderBlock {
  id: BlockId
  type: 'header'
  kicker?: string
  say?: string
  title?: string
  conthead?: string
  bar?: string
}

export interface ProseBlock {
  id: BlockId
  type: 'prose'
  heading?: string
  conthead?: string
  paragraphs: string[]
  margins: string[]
  dropCap?: boolean
  endMark?: boolean
}

export interface RankedListBlock {
  id: BlockId
  type: 'ranked-list'
  columns?: 1 | 2
  mediaAspect?: 'square' | 'poster' | 'wide'
  showRank?: boolean
  items: RankedItem[]
}

export interface FactsBlock {
  id: BlockId
  type: 'facts'
  variant: 'boxed' | 'spec' | 'credits'
  rows: FactRow[]
}

export interface PlateBlock {
  id: BlockId
  type: 'plate'
  image?: string
  alt?: string
  plateLabel?: string
  caption?: string
  aspect?: 'auto' | 'square' | 'landscape' | 'portrait'
  fit?: 'cover' | 'contain'
  fallbackSleeve?: boolean
  sleevePalette?: string
}

export interface AudioBlock {
  id: BlockId
  type: 'audio'
  audio?: string
  track?: string
  credit?: string
}

export interface TranscriptBlock {
  id: BlockId
  type: 'transcript'
  text: string
  plateLabel?: string
  caption?: string
}

export interface SourceBlock {
  id: BlockId
  type: 'source'
  label: string
  value: string
  url?: string
}

export interface IndexNavBlock {
  id: BlockId
  type: 'index-nav'
  targetSection: SectionName
  totals: FactRow[]
}

export interface PosterBlock {
  id: BlockId
  type: 'poster'
  variant: 'cover' | 'opener'
  word: string
  topLeft?: string
  topCenter?: string
  topRight?: string
  bandColor?: 'blue' | 'red' | 'green' | 'yellow'
  bandText?: string
  stamp?: string
  /** Cover only: a diagonal band across the sheet. It replaces the stamp. */
  notice?: string
  date?: string
  aside?: string
}

export interface ColophonMetaBlock {
  id: BlockId
  type: 'colophon-meta'
  heading?: string
  name?: string
  volume?: string
  date?: string
  stamp?: string
  faces: FactRow[]
  credits: FactRow[]
}

export type LeafBlock =
  | HeaderBlock
  | ProseBlock
  | RankedListBlock
  | FactsBlock
  | PlateBlock
  | AudioBlock
  | TranscriptBlock
  | SourceBlock
  | IndexNavBlock
  | PosterBlock
  | ColophonMetaBlock

export interface SplitBlock {
  id: BlockId
  type: 'split'
  ratio: '1:1' | '1.1:1' | '1:1.15' | '1.4:1'
  align: 'start' | 'end' | 'center'
  left: LeafBlock[]
  right: LeafBlock[]
}

export type Block = LeafBlock | SplitBlock

export interface SheetPreset {
  key: string
  name: string
  description: string
  kind: Kind
  form: string
  section: SectionName
  ground: Ground
  ink: InkName
  layout: 'sheet' | 'poster'
  band?: string
  createBlocks: (title: string, date: string, year: string) => Block[]
}

let blockCounter = 0
export function nextBlockId(prefix = 'blk'): string {
  blockCounter += 1
  return `${prefix}-${Date.now().toString(36)}-${blockCounter.toString(36)}`
}

export function createEmptyBlock(type: Block['type']): Block {
  const id = nextBlockId(type)
  switch (type) {
    case 'header':
      return { id, type: 'header', kicker: '', title: 'New heading' }
    case 'prose':
      return { id, type: 'prose', paragraphs: ['Write a paragraph here.'], margins: [], dropCap: false, endMark: false }
    case 'ranked-list':
      return {
        id,
        type: 'ranked-list',
        columns: 2,
        mediaAspect: 'square',
        showRank: true,
        items: [{ rank: 1, title: 'Untitled item', creator: 'Artist or creator', year: String(new Date().getFullYear()), note: '' }],
      }
    case 'facts':
      return { id, type: 'facts', variant: 'boxed', rows: [{ key: 'Label', value: 'Detail' }] }
    case 'plate':
      return { id, type: 'plate', image: '', alt: '', plateLabel: 'Plate 1', caption: '', aspect: 'auto', fit: 'cover' }
    case 'audio':
      return { id, type: 'audio', audio: '', track: 'Track title', credit: 'Recorded by · 0:00' }
    case 'transcript':
      return { id, type: 'transcript', text: '$ command\noutput', plateLabel: 'Figure 1', caption: '' }
    case 'source':
      return { id, type: 'source', label: 'Source', value: 'GitHub · repo', url: '' }
    case 'index-nav':
      return { id, type: 'index-nav', targetSection: 'year', totals: [{ key: 'Retained', value: '0' }, { key: 'Returned', value: '0' }] }
    case 'poster':
      return { id, type: 'poster', variant: 'opener', word: 'Word', topLeft: '', topCenter: '', topRight: '{folio}', bandColor: 'red', bandText: 'Uncut', date: '', aside: '' }
    case 'colophon-meta':
      return {
        id,
        type: 'colophon-meta',
        heading: 'Imprint',
        name: 'Uncut',
        volume: 'Volume IV',
        date: '',
        stamp: 'Reading | room | Uncut',
        faces: [{ key: 'Display', value: 'Bodoni' }],
        credits: [{ key: 'Copy', value: '' }],
      }
    case 'split':
      return {
        id,
        type: 'split',
        ratio: '1:1',
        align: 'start',
        left: [{ id: nextBlockId('prose'), type: 'prose', paragraphs: ['Left column text.'], margins: [] }],
        right: [{ id: nextBlockId('facts'), type: 'facts', variant: 'boxed', rows: [{ key: 'Note', value: 'Detail' }] }],
      }
  }
}

export const BLOCK_CATALOG: { type: Block['type']; label: string; category: 'Editorial' | 'Media' | 'Lists & Tables' | 'Layout'; summary: string }[] = [
  { type: 'header', label: 'Header / Kicker', category: 'Editorial', summary: 'Kicker, display title, say-line, or dark rule banner' },
  { type: 'prose', label: 'Prose & Marginalia', category: 'Editorial', summary: 'Reading column with optional drop cap, margin notes, and end mark' },
  { type: 'plate', label: 'Picture Plate', category: 'Media', summary: 'Framed image, screenshot, or drawn sleeve with caption' },
  { type: 'audio', label: 'Audio Stamp', category: 'Media', summary: 'Play/Stop library stamp with ink progress rule' },
  { type: 'ranked-list', label: 'Ranked List Grid', category: 'Lists & Tables', summary: 'Numbered grid with uploadable cover squares & notes' },
  { type: 'facts', label: 'Facts / Spec Table', category: 'Lists & Tables', summary: 'Editable key-value rows (boxed review or ruled spec)' },
  { type: 'index-nav', label: 'Section Index', category: 'Lists & Tables', summary: 'Two-column dot-leader jump list from ranked items' },
  { type: 'transcript', label: 'Transcript / Code', category: 'Editorial', summary: 'Left-ruled monospace figure on paper' },
  { type: 'source', label: 'Source Line', category: 'Editorial', summary: 'Folio source line with dot leaders and optional link' },
  { type: 'split', label: '2-Column Split', category: 'Layout', summary: 'Place any blocks side by side with adjustable ratio' },
  { type: 'poster', label: 'Poster Chrome', category: 'Layout', summary: 'Cropped giant serif word, vertical band, and stamp' },
  { type: 'colophon-meta', label: 'Imprint & Swatches', category: 'Layout', summary: 'Six-ink swatch bar, typefaces, and issue credits' },
]

export const SHEET_PRESETS: SheetPreset[] = [
  {
    key: 'reading',
    name: 'Reading sheet',
    description: 'Single-column prose with marginalia and optional end mark.',
    kind: 'reading',
    form: '',
    section: 'journal',
    ground: 'paper',
    ink: 'ink',
    layout: 'sheet',
    band: 'green',
    createBlocks: (title) => [
      { id: nextBlockId('prose'), type: 'prose', heading: title, paragraphs: ['Begin writing here.'], margins: ['date'], dropCap: true, endMark: false },
    ],
  },
  {
    key: 'opener',
    name: 'Section opener',
    description: 'Full-bleed poster with giant cropped word and title plate.',
    kind: 'opener',
    form: '',
    section: 'journal',
    ground: 'blue',
    ink: 'cream',
    layout: 'poster',
    createBlocks: (title, date) => [
      {
        id: nextBlockId('poster'),
        type: 'poster',
        variant: 'opener',
        word: (title.split(/\s+/)[0] || 'Word').replace(/[^a-zA-Z0-9-]/g, ''),
        topLeft: '日記',
        topCenter: 'Journal',
        topRight: '{folio}',
        bandColor: 'red',
        bandText: 'Uncut',
        date,
        aside: 'A short line under the title.',
      },
    ],
  },
  {
    key: 'book',
    name: 'Book review',
    description: 'Header + side-by-side prose and boxed fact sheet.',
    kind: 'review',
    form: 'book',
    section: 'reviews',
    ground: 'yellow',
    ink: 'ink',
    layout: 'sheet',
    createBlocks: (title, date, year) => [
      { id: nextBlockId('header'), type: 'header', kicker: `${date} · Book`, title },
      {
        id: nextBlockId('split'),
        type: 'split',
        ratio: '1.1:1',
        align: 'start',
        left: [{ id: nextBlockId('prose'), type: 'prose', paragraphs: ['Write your review here.'], margins: [] }],
        right: [{ id: nextBlockId('facts'), type: 'facts', variant: 'boxed', rows: [{ key: 'Author', value: '' }, { key: 'Book', value: title }, { key: 'Year', value: year }] }],
      },
    ],
  },
  {
    key: 'film',
    name: 'Film review',
    description: 'Blue-ground review with prose and yellow fact box.',
    kind: 'review',
    form: 'film',
    section: 'reviews',
    ground: 'blue',
    ink: 'cream',
    layout: 'sheet',
    createBlocks: (title, date, year) => [
      { id: nextBlockId('header'), type: 'header', kicker: `${date} · Film`, title },
      {
        id: nextBlockId('split'),
        type: 'split',
        ratio: '1.1:1',
        align: 'start',
        left: [{ id: nextBlockId('prose'), type: 'prose', paragraphs: ['Write your film notes here.'], margins: [] }],
        right: [{ id: nextBlockId('facts'), type: 'facts', variant: 'boxed', rows: [{ key: 'Film', value: title }, { key: 'Director', value: '' }, { key: 'Year', value: year }] }],
      },
    ],
  },
  {
    key: 'painting',
    name: 'Picture plate',
    description: 'Commentary paired with a framed, captioned image plate.',
    kind: 'plate',
    form: 'painting',
    section: 'reviews',
    ground: 'ink',
    ink: 'cream',
    layout: 'sheet',
    createBlocks: (title, date) => [
      {
        id: nextBlockId('split'),
        type: 'split',
        ratio: '1:1.15',
        align: 'start',
        left: [
          { id: nextBlockId('header'), type: 'header', kicker: `${date} · Plate`, title },
          { id: nextBlockId('prose'), type: 'prose', paragraphs: ['Notes on the image.'], margins: [] },
        ],
        right: [{ id: nextBlockId('plate'), type: 'plate', image: '', alt: '', plateLabel: 'Plate 1', caption: '', aspect: 'auto', fit: 'cover' }],
      },
    ],
  },
  {
    key: 'year-list',
    name: 'Ranked list (Albums / Films)',
    description: 'Two-column grid of ranked entries with uploadable cover squares.',
    kind: 'report',
    form: 'year-list',
    section: 'year',
    ground: 'yellow',
    ink: 'ink',
    layout: 'sheet',
    createBlocks: (title, _date, year) => [
      { id: nextBlockId('header'), type: 'header', conthead: `${title} · Continued` },
      {
        id: nextBlockId('ranked-list'),
        type: 'ranked-list',
        columns: 2,
        mediaAspect: 'square',
        showRank: true,
        items: [
          { rank: 1, title: 'First entry', creator: 'Artist', year, note: 'Why it stayed.' },
          { rank: 2, title: 'Second entry', creator: 'Artist', year, note: 'Why it stayed.' },
        ],
      },
    ],
  },
  {
    key: 'year',
    name: 'Year index',
    description: 'Two-column dot-leader index of ranked entries + totals.',
    kind: 'report',
    form: 'year',
    section: 'year',
    ground: 'paper',
    ink: 'ink',
    layout: 'sheet',
    createBlocks: (title, _date, year) => [
      { id: nextBlockId('header'), type: 'header', title, bar: `Year ended 31 December ${year}` },
      { id: nextBlockId('index-nav'), type: 'index-nav', targetSection: 'year', totals: [{ key: 'Retained', value: '0' }, { key: 'Returned', value: '0' }] },
    ],
  },
  {
    key: 'record',
    name: 'Record plate',
    description: 'Prose + audio play stamp paired with a cover or drawn sleeve.',
    kind: 'plate',
    form: 'record',
    section: 'year',
    ground: 'red',
    ink: 'cream',
    layout: 'sheet',
    createBlocks: (title) => [
      { id: nextBlockId('header'), type: 'header', kicker: 'The record · Field recording', title },
      {
        id: nextBlockId('split'),
        type: 'split',
        ratio: '1:1',
        align: 'start',
        left: [
          { id: nextBlockId('prose'), type: 'prose', paragraphs: ['Notes on the recording.'], margins: [] },
          { id: nextBlockId('audio'), type: 'audio', audio: '', track: title, credit: 'Recorded by · 0:00' },
        ],
        right: [{ id: nextBlockId('plate'), type: 'plate', image: '', alt: 'Drawn sleeve.', plateLabel: 'Plate 2', caption: 'Sleeve, drawn for this sheet.', fallbackSleeve: true }],
      },
    ],
  },
  {
    key: 'work',
    name: 'Work report',
    description: 'Project summary, spec table, optional transcript/plate, and source line.',
    kind: 'report',
    form: 'work',
    section: 'work',
    ground: 'paper',
    ink: 'ink',
    layout: 'sheet',
    createBlocks: (title, _date, year) => [
      { id: nextBlockId('header'), type: 'header', kicker: `Report · ${year}`, title, say: 'One sentence describing what this project is.' },
      {
        id: nextBlockId('facts'),
        type: 'facts',
        variant: 'spec',
        rows: [
          { key: 'What it is', value: '' },
          { key: 'Runs on', value: '' },
          { key: 'What changed', value: '' },
          { key: 'Year', value: year },
        ],
      },
      { id: nextBlockId('source'), type: 'source', label: 'Source', value: `GitHub · ${title.toLowerCase().replace(/\s+/g, '-')}`, url: '' },
    ],
  },
  {
    key: 'blank',
    name: 'Blank composable sheet',
    description: 'Empty sheet canvas — add any blocks you want.',
    kind: 'reading',
    form: 'custom',
    section: 'journal',
    ground: 'paper',
    ink: 'ink',
    layout: 'sheet',
    createBlocks: (title) => [
      { id: nextBlockId('header'), type: 'header', kicker: '', title },
      { id: nextBlockId('prose'), type: 'prose', paragraphs: ['Start composing blocks below.'], margins: [] },
    ],
  },
  {
    key: 'cover',
    name: 'Issue cover',
    description: 'Red poster cover with yellow top bar, blue band, and stamp.',
    kind: 'cover',
    form: '',
    section: 'cover',
    ground: 'red',
    ink: 'cream',
    layout: 'poster',
    createBlocks: (title, _date, year) => [
      {
        id: nextBlockId('poster'),
        type: 'poster',
        variant: 'cover',
        word: (title.split(/\s+/)[0] || 'Uncut').replace(/[^a-zA-Z0-9-]/g, ''),
        topLeft: 'Vol. IV',
        topCenter: '手帖',
        topRight: year,
        bandColor: 'blue',
        bandText: 'Journal · Reviews · The year · Work',
        stamp: 'Reading | room | Uncut',
      },
    ],
  },
  {
    key: 'colophon',
    name: 'Colophon',
    description: 'Issue imprint with six-ink swatches, typefaces, and credits.',
    kind: 'colophon',
    form: '',
    section: 'colophon',
    ground: 'paper',
    ink: 'ink',
    layout: 'sheet',
    createBlocks: (_title, date) => [
      {
        id: nextBlockId('colophon-meta'),
        type: 'colophon-meta',
        heading: 'Imprint',
        name: 'Uncut',
        volume: 'Volume IV',
        date,
        stamp: 'Reading | room | Uncut',
        faces: [
          { key: 'Display', value: 'Bodoni' },
          { key: 'Gothic', value: 'Avenir Next Condensed' },
          { key: 'Column', value: 'Iowan Old Style' },
          { key: 'Running head', value: 'Mincho' },
        ],
        credits: [
          { key: 'Plate 1', value: '' },
          { key: 'Sound', value: '' },
          { key: 'Copy', value: '' },
        ],
      },
    ],
  },
]
