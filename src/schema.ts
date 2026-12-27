import type { Ground, InkName, Kind, Page, SectionName } from './pages.ts'

/**
 * What each kind of sheet is made of. The labels are what the writer sees;
 * the keys are the front matter lines the site reads.
 */

export type FieldType = 'text' | 'select' | 'toggle' | 'image' | 'audio'
export type BodyKind = 'none' | 'generic' | 'albums' | 'transcript'

export interface Option {
  value: string
  label: string
}

export interface FieldDef {
  key: string
  label: string
  type: FieldType
  help?: string
  options?: Option[]
}

export interface ShapeDef {
  key: string
  name: string
  kind: Kind
  form: string
  section: SectionName
  ground: Ground
  ink: InkName
  body: BodyKind
  fields: FieldDef[]
}

export const SECTIONS: Option[] = [
  { value: 'cover', label: 'Cover' },
  { value: 'journal', label: 'Journal' },
  { value: 'reviews', label: 'Reviews' },
  { value: 'year', label: 'Year' },
  { value: 'work', label: 'Work' },
  { value: 'colophon', label: 'Colophon' },
]

export const GROUNDS: (Option & { chip: string })[] = [
  { value: 'red', label: 'Red', chip: '#e10600' },
  { value: 'yellow', label: 'Yellow', chip: '#ffe14a' },
  { value: 'paper', label: 'Paper', chip: '#f3e2c4' },
  { value: 'blue', label: 'Blue', chip: '#1a3bff' },
  { value: 'green', label: 'Green', chip: '#0c9a4a' },
  { value: 'ink', label: 'Black', chip: '#16120c' },
]

export const INKS: Option[] = [
  { value: 'ink', label: 'Black ink' },
  { value: 'cream', label: 'Cream ink' },
]

const BAND_OPTIONS: Option[] = [
  { value: 'green', label: 'Green band' },
  { value: 'blue', label: 'Blue band' },
]

const TONE_OPTIONS: Option[] = [
  { value: '', label: 'Paper' },
  { value: 'yellow', label: 'Yellow' },
  { value: 'green', label: 'Green' },
  { value: 'blue', label: 'Blue' },
  { value: 'red', label: 'Red' },
]

const JA: Record<SectionName, string> = {
  cover: '手帖',
  journal: '日記',
  reviews: '書評',
  year: '年報',
  work: '仕事',
  colophon: '奥付',
}

const HEAD: Record<SectionName, string> = {
  cover: '',
  journal: 'Journal',
  reviews: 'Reviews',
  year: 'Year',
  work: 'Work',
  colophon: 'Colophon',
}

export const SHAPES: ShapeDef[] = [
  {
    key: 'cover',
    name: 'Cover',
    kind: 'cover',
    form: '',
    section: 'cover',
    ground: 'red',
    ink: 'cream',
    body: 'none',
    fields: [
      { key: 'word', label: 'The word', type: 'text', help: 'The one word set huge across the sheet.' },
      { key: 'volume', label: 'Volume', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'year', label: 'Year', type: 'text' },
      { key: 'band', label: 'Blue band', type: 'text', help: 'The line of section names on the cover.' },
      { key: 'press', label: 'Press line', type: 'text', help: 'Printed at the very top of every page.' },
      { key: 'stamp', label: 'Stamp', type: 'text', help: 'Split on “ | ” to break it into several lines.' },
    ],
  },
  {
    key: 'opener',
    name: 'Section opener',
    kind: 'opener',
    form: '',
    section: 'journal',
    ground: 'blue',
    ink: 'cream',
    body: 'none',
    fields: [
      { key: 'word', label: 'The word', type: 'text', help: 'The cropped word printed behind the plate.' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'date', label: 'Date', type: 'text' },
      { key: 'aside', label: 'Aside', type: 'text', help: 'The small line under the title.' },
      { key: 'band', label: 'Red band', type: 'text' },
    ],
  },
  {
    key: 'reading',
    name: 'Reading sheet',
    kind: 'reading',
    form: '',
    section: 'journal',
    ground: 'paper',
    ink: 'ink',
    body: 'generic',
    fields: [
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'date', label: 'Date', type: 'text', help: 'Also what the “date” margin note prints.' },
      { key: 'heading', label: 'Heading', type: 'text', help: 'Optional heading above the column.' },
      { key: 'conthead', label: 'Continued heading', type: 'text', help: 'Set above the column when this sheet continues a piece.' },
      { key: 'band', label: 'Band', type: 'select', options: BAND_OPTIONS },
      { key: 'end', label: 'End mark', type: 'toggle', help: 'Prints the end ornament after the last paragraph.' },
    ],
  },
  {
    key: 'book',
    name: 'Book review',
    kind: 'review',
    form: 'book',
    section: 'reviews',
    ground: 'yellow',
    ink: 'ink',
    body: 'generic',
    fields: [
      { key: 'word', label: 'Foot word', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'kicker', label: 'Kicker', type: 'text', help: 'Date and kind, above the title.' },
    ],
  },
  {
    key: 'film',
    name: 'Film review',
    kind: 'review',
    form: 'film',
    section: 'reviews',
    ground: 'blue',
    ink: 'cream',
    body: 'generic',
    fields: [
      { key: 'word', label: 'Foot word', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'kicker', label: 'Kicker', type: 'text', help: 'Date and kind, above the title.' },
    ],
  },
  {
    key: 'painting',
    name: 'Painting plate',
    kind: 'plate',
    form: 'painting',
    section: 'reviews',
    ground: 'ink',
    ink: 'cream',
    body: 'generic',
    fields: [
      { key: 'word', label: 'Foot word', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'kicker', label: 'Kicker', type: 'text' },
      { key: 'image', label: 'Picture', type: 'image', help: 'A file from the media folder.' },
      { key: 'alt', label: 'Alt text', type: 'text', help: 'What the picture shows, for readers who cannot see it.' },
      { key: 'plate', label: 'Plate line', type: 'text' },
      { key: 'caption', label: 'Caption', type: 'text' },
    ],
  },
  {
    key: 'year',
    name: 'The year, opened',
    kind: 'report',
    form: 'year',
    section: 'year',
    ground: 'paper',
    ink: 'ink',
    body: 'none',
    fields: [
      { key: 'word', label: 'Foot word', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'bar', label: 'Year bar', type: 'text', help: 'The line under the title, with the count of pages that follow.' },
      { key: 'retained', label: 'Retained', type: 'text', help: 'The number printed as “Retained”.' },
      { key: 'returned', label: 'Returned', type: 'text', help: 'The number printed as “Returned”.' },
    ],
  },
  {
    key: 'year-list',
    name: 'The list',
    kind: 'report',
    form: 'year-list',
    section: 'year',
    ground: 'yellow',
    ink: 'ink',
    body: 'albums',
    fields: [
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
    ],
  },
  {
    key: 'record',
    name: 'Record plate',
    kind: 'plate',
    form: 'record',
    section: 'year',
    ground: 'red',
    ink: 'cream',
    body: 'generic',
    fields: [
      { key: 'word', label: 'Foot word', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'kicker', label: 'Kicker', type: 'text' },
      { key: 'track', label: 'Track', type: 'text' },
      { key: 'credit', label: 'Credit', type: 'text' },
      { key: 'audio', label: 'Sound file', type: 'audio', help: 'A file from the media folder.' },
      { key: 'plate', label: 'Plate line', type: 'text' },
      { key: 'caption', label: 'Caption', type: 'text' },
      { key: 'sleeve', label: 'Sleeve alt text', type: 'text', help: 'The sleeve is drawn, not pictured. This describes it.' },
    ],
  },
  {
    key: 'work',
    name: 'Work report',
    kind: 'report',
    form: 'work',
    section: 'work',
    ground: 'paper',
    ink: 'ink',
    body: 'transcript',
    fields: [
      { key: 'word', label: 'Foot word', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'kicker', label: 'Kicker', type: 'text' },
      { key: 'say', label: 'One line', type: 'text', help: 'What the thing is, in one sentence.' },
      { key: 'what', label: 'What it is', type: 'text' },
      { key: 'runs', label: 'Runs on', type: 'text' },
      { key: 'changed', label: 'What changed', type: 'text' },
      { key: 'year', label: 'Year', type: 'text' },
      { key: 'source', label: 'Source', type: 'text' },
      { key: 'tone', label: 'Ground tone', type: 'select', options: TONE_OPTIONS, help: 'A second ground for the sheet.' },
      { key: 'figure', label: 'Figure caption', type: 'text', help: 'Split on “ | ” for the plate number and the caption.' },
    ],
  },
  {
    key: 'colophon',
    name: 'Colophon',
    kind: 'colophon',
    form: '',
    section: 'colophon',
    ground: 'paper',
    ink: 'ink',
    body: 'none',
    fields: [
      { key: 'word', label: 'Foot word', type: 'text' },
      { key: 'ja', label: 'Japanese', type: 'text' },
      { key: 'head', label: 'Running head', type: 'text' },
      { key: 'name', label: 'Issue name', type: 'text' },
      { key: 'volume', label: 'Volume', type: 'text' },
      { key: 'date', label: 'Date', type: 'text' },
      { key: 'stamp', label: 'Stamp', type: 'text', help: 'Split on “ | ” to break it into several lines.' },
      { key: 'display', label: 'Display face', type: 'text' },
      { key: 'gothic', label: 'Gothic face', type: 'text' },
      { key: 'column', label: 'Column face', type: 'text' },
      { key: 'running', label: 'Running face', type: 'text' },
      { key: 'plate', label: 'Plate credit', type: 'text' },
      { key: 'sound', label: 'Sound credit', type: 'text' },
      { key: 'copy', label: 'Copy note', type: 'text' },
    ],
  },
]

export function shapeOf(page: Pick<Page, 'kind' | 'form'>): ShapeDef {
  const found = SHAPES.find((shape) => shape.kind === page.kind && shape.form === page.form)
  if (found) return found
  const byKind = SHAPES.find((shape) => shape.kind === page.kind)
  return byKind ?? SHAPES[SHAPES.length - 1]!
}

export function shapeByKey(key: string): ShapeDef | undefined {
  return SHAPES.find((shape) => shape.key === key)
}

/** The front matter a new sheet starts from, in the order the file keeps. */
export function newSheetFields(shape: ShapeDef, title: string): Record<string, string> {
  const now = new Date()
  const date = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const year = String(now.getFullYear())
  const fields: Record<string, string> = {
    id: slugify(title) || 'sheet',
    kind: shape.kind,
  }
  if (shape.form) fields.form = shape.form
  fields.section = shape.section
  fields.label = shape.name
  fields.ground = shape.ground
  fields.ink = shape.ink
  fields.title = title
  const start: Record<string, string> = {
    word: firstWord(title),
    volume: 'Vol. IV',
    ja: JA[shape.section],
    head: HEAD[shape.section],
    date,
    kicker: `${date} · ${shape.name}`,
    bar: `Year ended 31 December ${year}`,
    say: '',
    figure: '',
  }
  if (shape.key === 'opener') start.band = 'Uncut'
  if (shape.key === 'reading') {
    start.band = 'green'
    start.heading = title
  }
  if (shape.key === 'cover') {
    start.band = 'Journal · Reviews · The year · Work'
    start.volume = 'Vol. IV'
    start.year = year
    start.press = `Uncut · Vol. IV · ${now.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`
    start.stamp = 'Reading | room | 3 Dec 26 | Uncut'
  }
  if (shape.key === 'colophon') {
    start.name = 'Uncut'
    start.volume = 'Volume IV'
  }
  for (const field of shape.fields) {
    if (field.key in start) fields[field.key] = start[field.key] ?? ''
  }
  return fields
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

function firstWord(text: string): string {
  const word = text.split(/\s+/)[0] ?? ''
  return word.charAt(0).toUpperCase() + word.slice(1)
}
