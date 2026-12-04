import { mediaUrl } from './media.ts'
import type { Album, Page } from './pages.ts'

const INK: Record<string, string> = {
  r: 'var(--red)',
  y: 'var(--yellow)',
  b: 'var(--blue)',
  g: 'var(--green)',
  k: 'var(--ink)',
  p: 'var(--cream)',
}
const PAL = ['ybk', 'rpk', 'bry', 'gyk', 'kyr', 'prb', 'bpk', 'yrk', 'gpb', 'rky']

type Child = Node | string

function h(tag: string, attrs: Record<string, string | undefined> = {}, ...children: Child[]): HTMLElement {
  const node = document.createElement(tag)
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined) continue
    if (key === 'class') node.className = value
    else node.setAttribute(key, value)
  }
  for (const child of children) node.append(child)
  return node
}

function crops(cream: boolean): HTMLElement {
  const node = h('div', { class: cream ? 'crops cream' : 'crops', 'aria-hidden': 'true' })
  for (let i = 0; i < 4; i++) node.append(h('i'))
  return node
}

function folio(page: Page): HTMLElement {
  return h('p', { class: 'folio' }, page.folio)
}

function run(page: Page): HTMLElement {
  return h(
    'p',
    { class: 'run' },
    h('span', { lang: 'ja' }, page.fields.ja ?? ''),
    h('span', { 'data-head': '' }, page.fields.head ?? ''),
    h('span', {}, page.folio),
  )
}

function lines(className: string, value: string): HTMLElement {
  const node = h('p', { class: className })
  value.split(' | ').forEach((row, index) => {
    if (index) node.append(document.createElement('br'))
    node.append(row)
  })
  return node
}

function spread(page: Page, ...children: Child[]): HTMLElement {
  const node = h(
    'section',
    {
      class: spreadClass(page),
      id: page.id,
      role: 'group',
      'aria-roledescription': 'page',
      'data-label': page.label,
      'data-section': page.section,
      'data-ground': page.ground,
      'data-ink': page.ink,
      'data-cont': page.continues ? '' : undefined,
    },
    ...children,
  )
  return node
}

function spreadClass(page: Page): string {
  if (page.kind === 'cover') return 'spread cover'
  if (page.kind === 'opener') return page.ground === 'blue' ? 'spread opener blue' : 'spread opener'
  if (page.kind === 'reading') return page.fields.conthead ? 'spread reading cont' : 'spread reading'
  if (page.form === 'book') return 'spread album book'
  if (page.form === 'film') return 'spread film'
  if (page.form === 'painting') return 'spread painting'
  if (page.form === 'year') return 'spread year'
  if (page.form === 'year-list') return page.ground === 'yellow' ? 'spread year list yellow' : 'spread year list'
  if (page.form === 'record') return 'spread record'
  if (page.form === 'work') return page.fields.tone ? `spread work ${page.fields.tone}` : 'spread work'
  return 'spread colophon'
}

function marginText(token: string, page: Page, pages: Page[], index: number): string {
  if (token === 'date') return page.fields.date ?? ''
  if (token === 'from') return `Continued from ${pages[index - 1]?.folio ?? ''}`
  if (token === 'next') return `Continues on ${pages[index + 1]?.folio ?? ''}`
  if (token === 'ends') return 'Ends'
  return token
}

function sleeveStyle(rank: number): string {
  const code = PAL[rank % PAL.length] ?? 'ybk'
  return `--a:${INK[code[0] ?? 'y']};--b:${INK[code[1] ?? 'b']};--c:${INK[code[2] ?? 'k']}`
}

export function renderIssue(deck: HTMLElement, pages: Page[]): void {
  const press = pages[0]?.fields.press ?? 'Uncut'
  deck.append(
    h(
      'p',
      { class: 'press-head' },
      h('i', { class: 'reg', 'aria-hidden': 'true' }),
      h('span', {}, press),
      h('span', {}, `Press sheet 1 of 1 · ${pages.length} pages · printed one side`),
      h('i', { class: 'reg', 'aria-hidden': 'true' }),
    ),
  )
  pages.forEach((page, index) => deck.append(renderPage(page, pages, index)))
  const bar = h('span', { class: 'bar', 'aria-hidden': 'true' })
  for (const color of ['--red', '--yellow', '--blue', '--green', '--ink', '--paper']) {
    bar.append(h('i', { style: `background:var(${color})` }))
  }
  deck.append(
    h(
      'p',
      { class: 'press-foot' },
      h('i', { class: 'reg', 'aria-hidden': 'true' }),
      bar,
      h('span', {}, 'Trim to marks. Choose a page to hold it.'),
      h('i', { class: 'reg', 'aria-hidden': 'true' }),
    ),
  )
}

export function renderPage(page: Page, pages: Page[], index: number): HTMLElement {
  if (page.kind === 'cover') return renderCover(page)
  if (page.kind === 'opener') return renderOpener(page)
  if (page.kind === 'reading') return renderReading(page, pages, index)
  if (page.form === 'book' || page.form === 'film') return renderReview(page)
  if (page.form === 'painting') return renderPainting(page)
  if (page.form === 'year') return renderYear(page, pages)
  if (page.form === 'year-list') return renderYearList(page, pages, index)
  if (page.form === 'record') return renderRecord(page)
  if (page.form === 'work') return renderWork(page)
  return renderColophon(page)
}

function openerMeta(page: Page): HTMLElement {
  const node = h('p', { class: 'meta' })
  node.append(page.fields.date ?? '')
  node.append(document.createElement('br'))
  node.append(`${page.fields.head ?? ''} · ${page.folio}`)
  return node
}

function trackfacts(page: Page): HTMLElement {
  const node = h('p', { class: 'trackfacts' })
  node.append(page.fields.track ?? '')
  node.append(document.createElement('br'))
  node.append(page.fields.credit ?? '')
  return node
}

function renderCover(page: Page): HTMLElement {
  return spread(
    page,
    crops(true),
    h(
      'header',
      { class: 'yellowbar' },
      h('span', {}, page.fields.volume ?? ''),
      h('span', { 'data-head': '' }, h('span', { lang: 'ja' }, page.fields.ja ?? '')),
      h('span', {}, page.fields.year ?? ''),
    ),
    h('div', { class: 'blueband' }, h('p', {}, page.fields.band ?? '')),
    h('h1', { class: 'word' }, page.fields.word ?? ''),
    lines('stamp', page.fields.stamp ?? ''),
    folio(page),
  )
}

function renderOpener(page: Page): HTMLElement {
  return spread(
    page,
    crops(page.ink === 'cream'),
    h(
      'header',
      { class: 'yellowbar' },
      h('span', { lang: 'ja' }, page.fields.ja ?? ''),
      h('span', { 'data-head': '' }, page.fields.head ?? ''),
      h('span', {}, page.folio),
    ),
    h('div', { class: 'redband' }, h('p', {}, page.fields.band ?? '')),
    h(
      'div',
      { class: 'plate' },
      h('i', { class: 'mark', 'aria-hidden': 'true' }),
      openerMeta(page),
      h('p', { class: 'plate-title' }, page.title),
      h('p', { class: 'aside' }, page.fields.aside ?? ''),
    ),
    h('p', { class: 'word', 'aria-hidden': 'true' }, page.fields.word ?? ''),
    folio(page),
  )
}

function renderReading(page: Page, pages: Page[], index: number): HTMLElement {
  const column = h('div')
  if (page.fields.heading) column.append(h('h2', {}, page.fields.heading))
  if (page.fields.conthead) column.append(h('p', { class: 'conthead' }, page.fields.conthead))
  page.prose.forEach((text, proseIndex) => {
    const paragraph = h('p', { class: 'prose' }, text)
    if (page.fields.end === 'true' && proseIndex === page.prose.length - 1) {
      paragraph.append(h('span', { class: 'end', 'aria-hidden': 'true' }))
    }
    column.append(paragraph)
  })
  const aside = h('aside', { class: 'marginalia' })
  for (const token of page.margins) aside.append(h('p', {}, marginText(token, page, pages, index)))
  const bandClass = page.fields.band === 'blue' ? 'greenband blue' : 'greenband'
  return spread(
    page,
    h('div', { class: bandClass, 'aria-hidden': 'true' }),
    crops(false),
    h('div', { class: 'sheet' }, run(page), h('div', { class: 'read' }, column, aside)),
    folio(page),
  )
}

function renderReview(page: Page): HTMLElement {
  const facts = h('dl', { class: 'facts' })
  for (const fact of page.facts) facts.append(h('div', {}, h('dt', {}, fact.dt), h('dd', {}, fact.dd)))
  return spread(
    page,
    crops(page.ink === 'cream'),
    h(
      'div',
      { class: 'sheet' },
      run(page),
      h('p', { class: 'kicker' }, page.fields.kicker ?? ''),
      h('h2', {}, page.title),
      h('div', { class: 'split' }, h('p', { class: 'prose' }, page.prose[0] ?? ''), facts),
    ),
    folio(page),
  )
}

function renderPainting(page: Page): HTMLElement {
  return spread(
    page,
    crops(true),
    h(
      'div',
      { class: 'sheet' },
      run(page),
      h(
        'div',
        { class: 'pair' },
        h(
          'div',
          {},
          h('p', { class: 'kicker' }, page.fields.kicker ?? ''),
          h('h2', {}, page.title),
          h('p', { class: 'prose' }, page.prose[0] ?? ''),
        ),
        h(
          'figure',
          { class: 'pic' },
          h('img', {
            src: mediaUrl(page.fields.image ?? ''),
            alt: page.fields.alt ?? '',
            draggable: 'false',
          }),
          h(
            'figcaption',
            {},
            h('span', {}, page.fields.plate ?? ''),
            h('span', {}, page.fields.caption ?? ''),
          ),
        ),
      ),
    ),
    folio(page),
  )
}

function renderYear(page: Page, pages: Page[]): HTMLElement {
  const albums = collectAlbums(pages)
  const mid = Math.ceil(albums.length / 2)
  return spread(
    page,
    crops(false),
    h(
      'div',
      { class: 'sheet' },
      run(page),
      h('h2', {}, page.title),
      h('p', { class: 'yearbar' }, page.fields.bar ?? ''),
      h(
        'div',
        { class: 'twenty' },
        albumNav(albums.slice(0, mid)),
        albumNav(albums.slice(mid)),
      ),
      totals(page),
    ),
    folio(page),
  )
}

function albumNav(items: { album: Album; id: string; folio: string }[]): HTMLElement {
  const first = items[0]?.album.rank
  const last = items[items.length - 1]?.album.rank
  let label = `${first ?? ''} to ${last ?? ''}`
  if (first === 20 && last === 11) label = 'Twenty to eleven'
  if (first === 10 && last === 1) label = 'Ten to one'
  const nav = h('nav', { class: 'backlist', 'aria-label': label })
  for (const item of items) {
    nav.append(
      h(
        'a',
        { href: `#${item.id}` },
        h('span', { class: 'n' }, String(item.album.rank).padStart(2, '0')),
        h('span', { class: 'name' }, `${item.album.artist}, ${item.album.title}`),
        h('span', { class: 'dots', 'aria-hidden': 'true' }),
        h('span', { class: 'pg' }, item.folio),
      ),
    )
  }
  return nav
}

function collectAlbums(pages: Page[]): { album: Album; id: string; folio: string }[] {
  const items: { album: Album; id: string; folio: string }[] = []
  for (const page of pages) {
    if (page.section !== 'year' || page.form !== 'year-list') continue
    for (const album of page.albums) items.push({ album, id: page.id, folio: page.folio })
  }
  return items
}

function totals(page: Page): HTMLElement {
  return h(
    'p',
    { class: 'totals' },
    h('span', {}, 'Retained', h('strong', {}, page.fields.retained ?? '')),
    h('span', {}, 'Returned', h('strong', {}, page.fields.returned ?? '')),
  )
}

function renderYearList(page: Page, pages: Page[], index: number): HTMLElement {
  const first = page.albums[0]?.rank
  const last = page.albums[page.albums.length - 1]?.rank
  const albums = h('div', { class: 'albums' })
  for (const album of page.albums) {
    albums.append(
      h(
        'article',
        { class: 'alb' },
        h('p', { class: 'rank' }, String(album.rank).padStart(2, '0')),
        h('div', {
          class: 'sleeve sm',
          style: sleeveStyle(album.rank),
          role: 'img',
          'aria-label': 'Sleeve, drawn for this sheet.',
        }),
        h(
          'div',
          {},
          h('p', { class: 'alb-t' }, album.title),
          h('p', { class: 'alb-r' }, `${album.artist} · ${album.year}`),
          h('p', { class: 'alb-n' }, album.note),
        ),
      ),
    )
  }
  return spread(
    page,
    crops(false),
    h(
      'div',
      { class: 'sheet' },
      run(page),
      h(
        'p',
        { class: 'conthead' },
        `${page.title} · ${first ?? ''} to ${last ?? ''} · Continued from ${pages[index - 1]?.folio ?? ''}`,
      ),
      albums,
    ),
    folio(page),
  )
}

function renderRecord(page: Page): HTMLElement {
  return spread(
    page,
    crops(true),
    h(
      'div',
      { class: 'sheet' },
      run(page),
      h('p', { class: 'kicker' }, page.fields.kicker ?? ''),
      h('h2', {}, page.title),
      h(
        'div',
        { class: 'rec' },
        h(
          'div',
          {},
          h('p', { class: 'prose' }, page.prose[0] ?? ''),
          h(
            'div',
            { class: 'playrow' },
            h('button', { class: 'playmark', id: 'play', type: 'button', 'aria-pressed': 'false' }, 'Play'),
            trackfacts(page),
          ),
          h('div', { class: 'inkrule', 'aria-hidden': 'true' }, h('i', { id: 'pos' })),
        ),
        h(
          'div',
          {},
          h('div', { class: 'sleeve', role: 'img', 'aria-label': page.fields.sleeve ?? '' }),
          h(
            'p',
            { class: 'capline' },
            h('span', {}, page.fields.plate ?? ''),
            h('span', {}, page.fields.caption ?? ''),
          ),
        ),
      ),
      h('audio', { id: 'wind', src: mediaUrl(page.fields.audio ?? ''), preload: 'none' }),
    ),
    folio(page),
  )
}

function renderWork(page: Page): HTMLElement {
  const spec = h('dl', { class: 'spec' })
  const rows: [string, string][] = [
    ['What it is', page.fields.what ?? ''],
    ['Runs on', page.fields.runs ?? ''],
    ['What changed', page.fields.changed ?? ''],
    ['Year', page.fields.year ?? ''],
  ]
  for (const [dt, dd] of rows) spec.append(h('div', {}, h('dt', {}, dt), h('dd', {}, dd)))
  const sheet = h(
    'div',
    { class: 'sheet' },
    run(page),
    h('p', { class: 'kicker' }, page.fields.kicker ?? ''),
    h(
      'div',
      { class: 'workgrid' },
      h('div', {}, h('p', { class: 'say' }, page.fields.say ?? ''), h('h2', {}, page.title)),
      spec,
    ),
  )
  if (page.transcript) {
    const figure = page.fields.figure ?? ''
    const cut = figure.indexOf(' | ')
    sheet.append(
      h('pre', { class: 'transcript', 'aria-label': 'Figure 1, a run of tally' }, page.transcript),
      h(
        'p',
        { class: 'capline' },
        h('span', {}, cut < 0 ? figure : figure.slice(0, cut)),
        h('span', {}, cut < 0 ? '' : figure.slice(cut + 3)),
      ),
    )
  }
  sheet.append(
    h(
      'p',
      { class: 'source' },
      h('span', {}, 'Source'),
      h('span', { class: 'dots', 'aria-hidden': 'true' }),
      h('span', {}, page.fields.source ?? ''),
    ),
  )
  return spread(page, crops(false), sheet, folio(page))
}

function renderColophon(page: Page): HTMLElement {
  const swatches = h('ul', { class: 'swatches' })
  for (const [name, tone] of [
    ['Red', 'red'],
    ['Yellow', 'yellow'],
    ['Blue', 'blue'],
    ['Green', 'green'],
    ['Black', 'ink'],
    ['Paper', 'paper'],
  ] as const) {
    swatches.append(h('li', {}, h('i', { class: `swatch ${tone}`, 'aria-hidden': 'true' }), h('span', {}, name)))
  }
  const faces = h('dl', { class: 'faces' })
  for (const [dt, key] of [
    ['Display', 'display'],
    ['Gothic', 'gothic'],
    ['Column', 'column'],
    ['Running head', 'running'],
  ] as const) {
    faces.append(h('div', {}, h('dt', {}, dt), h('dd', {}, page.fields[key] ?? '')))
  }
  const regs = h('div', { class: 'regs', 'aria-hidden': 'true' })
  for (let i = 0; i < 4; i++) regs.append(h('i'))
  return spread(
    page,
    crops(false),
    regs,
    h(
      'div',
      { class: 'sheet' },
      run(page),
      h('i', { class: 'mark', 'aria-hidden': 'true' }),
      h('h2', {}, 'Imprint'),
      swatches,
      h(
        'div',
        { class: 'imprint-grid' },
        h(
          'div',
          { class: 'issue' },
          h('p', { class: 'issue-name' }, page.fields.name ?? ''),
          h('p', {}, page.fields.volume ?? ''),
          h('p', {}, page.fields.date ?? ''),
          lines('stamp ink', page.fields.stamp ?? ''),
        ),
        faces,
        h(
          'dl',
          { class: 'credits' },
          h('dt', {}, 'Plate 1'),
          h('dd', {}, page.fields.plate ?? ''),
          h('dt', {}, 'Sound'),
          h('dd', {}, page.fields.sound ?? ''),
          h('dt', {}, 'Copy'),
          h('dd', {}, page.fields.copy ?? ''),
        ),
      ),
    ),
    folio(page),
  )
}
