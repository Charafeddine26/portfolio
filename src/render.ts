import type {
  AudioBlock,
  Block,
  ColophonMetaBlock,
  FactsBlock,
  HeaderBlock,
  IndexNavBlock,
  LeafBlock,
  PlateBlock,
  PosterBlock,
  ProseBlock,
  RankedListBlock,
  SourceBlock,
  SplitBlock,
  TranscriptBlock,
} from './blocks.ts'
import { createCountdownElement } from './countdown.ts'
import { mediaUrl, type MediaResolver } from './media.ts'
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

export interface RenderOptions {
  resolveMedia?: MediaResolver
  issue?: string
}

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

function spread(page: Page, hasFootWord: boolean, ...children: Child[]): HTMLElement {
  return h(
    'section',
    {
      class: spreadClass(page, hasFootWord),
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
}

function spreadClass(page: Page, hasFootWord: boolean): string {
  let base = 'spread composable'
  if (page.kind === 'cover') base = 'spread cover'
  else if (page.kind === 'opener') base = page.ground === 'blue' ? 'spread opener blue' : 'spread opener'
  else if (page.kind === 'reading' && page.form !== 'custom') {
    const hasConthead = page.blocks.some((b) => b.type === 'prose' && Boolean(b.conthead))
    base = hasConthead ? 'spread reading cont' : 'spread reading'
  }
  else if (page.form === 'book') base = 'spread album book'
  else if (page.form === 'film') base = 'spread film'
  else if (page.form === 'painting') base = 'spread painting'
  else if (page.form === 'year') base = 'spread year'
  else if (page.form === 'year-crate') base = 'spread year-crate'
  else if (page.form === 'year-list') base = page.ground === 'yellow' ? 'spread year list yellow' : 'spread year list'
  else if (page.form === 'record') base = 'spread record'
  else if (page.form === 'work') base = page.fields.tone ? `spread work ${page.fields.tone}` : 'spread work'
  else if (page.kind === 'colophon') base = 'spread colophon'
  return hasFootWord ? `${base} has-foot-word` : base
}

function marginText(token: string, page: Page, pages: Page[], index: number): string {
  if (token === 'date') return page.fields.date ?? ''
  if (token === 'from') return `Continued from ${pages[index - 1]?.folio ?? ''}`
  if (token === 'next') return `Continues on ${pages[index + 1]?.folio ?? ''}`
  if (token === 'ends') return 'Ends'
  return token
}

function sleeveStyle(rank: number, custom?: string): string {
  const code = custom && custom.length >= 3 ? custom : (PAL[Math.abs(rank) % PAL.length] ?? 'ybk')
  return `--a:${INK[code[0] ?? 'y']};--b:${INK[code[1] ?? 'b']};--c:${INK[code[2] ?? 'k']}`
}

function safeMediaUrl(name: string, options?: RenderOptions): string {
  if (!name) return ''
  if (options?.resolveMedia) return options.resolveMedia(name)
  try {
    return mediaUrl(name, options?.issue)
  } catch {
    return ''
  }
}

export function renderIssue(deck: HTMLElement, pages: Page[], options?: RenderOptions): void {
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
  pages.forEach((page, index) => deck.append(renderPage(page, pages, index, options)))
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

export function renderPage(page: Page, pages: Page[], index: number, options?: RenderOptions): HTMLElement {
  const cream = page.ink === 'cream'
  if (page.layout === 'poster') {
    const posterBlock = page.blocks.find((b): b is PosterBlock => b.type === 'poster')
    if (posterBlock) {
      return renderPosterSpread(page, posterBlock, cream)
    }
  }

  if (page.form === 'year-crate') {
    const listBlock = page.blocks.find((b): b is RankedListBlock => b.type === 'ranked-list')
    const countdown = createCountdownElement({
      title: page.title,
      items: listBlock?.items ?? [],
      resolveImage: (name) => safeMediaUrl(name, options),
    })
    return spread(
      page,
      false,
      crops(cream),
      h('div', { class: 'sheet cd-page-sheet' }, run(page), countdown),
    )
  }

  const bodyChildren: Child[] = []
  const isColophon = page.kind === 'colophon'
  const band = page.fields.band
  const hasSideBand = page.kind === 'reading' && (band === 'green' || band === 'blue')
  const hasFootWord =
    Boolean(page.word) &&
    page.kind !== 'reading' &&
    page.form !== 'year-list' &&
    page.form !== 'year-crate'

  if (isColophon) {
    bodyChildren.push(h('i', { class: 'mark', 'aria-hidden': 'true' }))
  }

  for (const block of page.blocks) {
    bodyChildren.push(renderBlock(block, page, pages, index, options))
  }

  const sheetChildren: Child[] = [run(page), h('div', { class: 'sheet-body' }, ...bodyChildren)]

  const spreadChildren: Child[] = []
  if (hasSideBand) {
    const bandClass = band === 'blue' ? 'greenband blue' : 'greenband'
    spreadChildren.push(h('div', { class: bandClass, 'aria-hidden': 'true' }))
  }
  spreadChildren.push(crops(cream))
  if (isColophon) {
    const regs = h('div', { class: 'regs', 'aria-hidden': 'true' })
    for (let i = 0; i < 4; i++) regs.append(h('i'))
    spreadChildren.push(regs)
  }
  spreadChildren.push(h('div', { class: 'sheet' }, ...sheetChildren))
  if (hasFootWord) {
    spreadChildren.push(h('p', { class: 'foot-word', 'aria-hidden': 'true', style: `--letters:${page.word.length}` }, page.word))
  }
  spreadChildren.push(folio(page))
  return spread(page, hasFootWord, ...spreadChildren)
}

function renderPosterSpread(page: Page, block: PosterBlock, cream: boolean): HTMLElement {
  const replaceTokens = (val?: string): string =>
    (val ?? '').replace(/\{folio\}/g, page.folio).replace(/\{head\}/g, page.fields.head ?? '')

  if (block.variant === 'cover') {
    return spread(
      page,
      false,
      crops(cream),
      h(
        'header',
        { class: 'yellowbar' },
        h('span', {}, replaceTokens(block.topLeft)),
        h('span', { 'data-head': '' }, h('span', { lang: 'ja' }, replaceTokens(block.topCenter))),
        h('span', {}, replaceTokens(block.topRight)),
      ),
      h('div', { class: block.bandColor === 'red' ? 'redband' : 'blueband' }, h('p', {}, block.bandText ?? '')),
      h('h1', { class: 'word' }, block.word ?? ''),
      block.notice
        ? h('div', { class: 'notice' }, h('p', {}, block.notice))
        : lines('stamp', block.stamp ?? ''),
      folio(page),
    )
  }

  const meta = h('p', { class: 'meta' })
  meta.append(block.date ?? '')
  meta.append(document.createElement('br'))
  meta.append(`${page.fields.head ?? ''} · ${page.folio}`)

  return spread(
    page,
    false,
    crops(cream),
    h(
      'header',
      { class: 'yellowbar' },
      h('span', { lang: 'ja' }, replaceTokens(block.topLeft)),
      h('span', { 'data-head': '' }, replaceTokens(block.topCenter)),
      h('span', {}, replaceTokens(block.topRight || page.folio)),
    ),
    h('div', { class: block.bandColor === 'blue' ? 'blueband' : 'redband' }, h('p', {}, block.bandText ?? '')),
    h(
      'div',
      { class: 'plate' },
      h('i', { class: 'mark', 'aria-hidden': 'true' }),
      meta,
      h('p', { class: 'plate-title' }, page.title),
      h('p', { class: 'aside' }, block.aside ?? ''),
    ),
    h('p', { class: 'word', 'aria-hidden': 'true' }, block.word ?? ''),
    folio(page),
  )
}

function renderBlock(block: Block, page: Page, pages: Page[], index: number, options?: RenderOptions): HTMLElement {
  if (block.type === 'split') return renderSplit(block, page, pages, index, options)
  return renderLeaf(block, page, pages, index, options)
}

function renderSplit(block: SplitBlock, page: Page, pages: Page[], index: number, options?: RenderOptions): HTMLElement {
  const ratioMap: Record<SplitBlock['ratio'], string> = {
    '1:1': 'minmax(0, 1fr) minmax(0, 1fr)',
    '1.1:1': 'minmax(0, 1.1fr) minmax(0, 1fr)',
    '1:1.15': 'minmax(0, 1fr) minmax(0, 1.15fr)',
    '1.4:1': 'minmax(0, 1.4fr) minmax(0, 1fr)',
  }
  const leftCol = h('div', { class: 'split-col' }, ...block.left.map((b) => renderLeaf(b, page, pages, index, options)))
  const rightCol = h('div', { class: 'split-col' }, ...block.right.map((b) => renderLeaf(b, page, pages, index, options)))
  return h(
    'div',
    {
      class: 'split-cols',
      style: `--split-cols:${ratioMap[block.ratio] ?? 'minmax(0, 1fr) minmax(0, 1fr)'};--split-align:${block.align ?? 'start'}`,
    },
    leftCol,
    rightCol,
  )
}

function renderLeaf(block: LeafBlock, page: Page, pages: Page[], index: number, options?: RenderOptions): HTMLElement {
  switch (block.type) {
    case 'header':
      return renderHeaderBlock(block, page, pages, index)
    case 'prose':
      return renderProseBlock(block, page, pages, index)
    case 'ranked-list':
      return renderRankedListBlock(block, options)
    case 'facts':
      return renderFactsBlock(block)
    case 'plate':
      return renderPlateBlock(block, options)
    case 'audio':
      return renderAudioBlock(block, options)
    case 'transcript':
      return renderTranscriptBlock(block)
    case 'source':
      return renderSourceBlock(block)
    case 'index-nav':
      return renderIndexNavBlock(block, pages, index)
    case 'colophon-meta':
      return renderColophonMetaBlock(block)
    case 'poster':
      return h('div', {})
  }
}

function renderHeaderBlock(block: HeaderBlock, page: Page, pages: Page[], index: number): HTMLElement {
  const wrap = h('div', { class: 'blk-header' })
  if (block.kicker) wrap.append(h('p', { class: 'kicker' }, block.kicker))
  if (block.say) wrap.append(h('p', { class: 'say' }, block.say))
  if (block.title) wrap.append(h('h2', {}, block.title))
  if (block.conthead) {
    let text = block.conthead
    if (text === '{auto}') {
      const listBlock = page.blocks.find((b): b is RankedListBlock => b.type === 'ranked-list')
      const first = listBlock?.items[0]?.rank
      const last = listBlock?.items[listBlock.items.length - 1]?.rank
      const base = `${page.title} · ${first ?? ''} to ${last ?? ''}`
      text = page.continues ? `${base} · Continued from ${pages[index - 1]?.folio ?? ''}` : base
    }
    wrap.append(h('p', { class: 'conthead' }, text))
  }
  if (block.bar) wrap.append(h('p', { class: 'yearbar' }, block.bar))
  return wrap
}

function renderProseBlock(block: ProseBlock, page: Page, pages: Page[], index: number): HTMLElement {
  const column = h('div', { class: block.dropCap === false ? 'blk-prose no-drop' : 'blk-prose' })
  if (block.heading) column.append(h('h2', {}, block.heading))
  if (block.conthead) column.append(h('p', { class: 'conthead' }, block.conthead))
  block.paragraphs.forEach((text, proseIndex) => {
    const paragraph = h('p', { class: 'prose' }, text)
    if (block.endMark && proseIndex === block.paragraphs.length - 1) {
      paragraph.append(h('span', { class: 'end', 'aria-hidden': 'true' }))
    }
    column.append(paragraph)
  })
  if (block.margins.length > 0) {
    const aside = h('aside', { class: 'marginalia' })
    for (const token of block.margins) aside.append(h('p', {}, marginText(token, page, pages, index)))
    return h('div', { class: 'read' }, column, aside)
  }
  return column
}

function renderRankedListBlock(block: RankedListBlock, options?: RenderOptions): HTMLElement {
  const colsClass = block.columns === 1 ? 'albums cols-1' : 'albums'
  const aspectClass = block.mediaAspect && block.mediaAspect !== 'square' ? ` aspect-${block.mediaAspect}` : ''
  const albums = h('div', { class: colsClass })
  for (const item of block.items) {
    const src = item.image ? safeMediaUrl(item.image, options) : ''
    const sleeve = src
      ? h(
          'div',
          { class: `sleeve sm has-img${aspectClass}` },
          h('img', { src, alt: item.alt || `${item.title} cover`, draggable: 'false' }),
        )
      : h('div', {
          class: `sleeve sm${aspectClass}`,
          style: sleeveStyle(item.rank, item.palette),
          role: 'img',
          'aria-label': item.alt || 'Sleeve, drawn for this sheet.',
        })
    albums.append(
      h(
        'article',
        { class: block.showRank === false ? 'alb no-rank' : 'alb' },
        ...(block.showRank === false ? [] : [h('p', { class: 'rank' }, String(item.rank).padStart(2, '0'))]),
        sleeve,
        h(
          'div',
          { class: 'alb-body' },
          h('p', { class: 'alb-t' }, item.title),
          h('p', { class: 'alb-r' }, [item.creator, item.year].filter(Boolean).join(' · ')),
          h('p', { class: 'alb-n' }, item.note),
        ),
      ),
    )
  }
  return albums
}

function renderFactsBlock(block: FactsBlock): HTMLElement {
  const cls = block.variant === 'spec' ? 'spec' : block.variant === 'credits' ? 'credits' : 'facts'
  const dl = h('dl', { class: cls })
  for (const row of block.rows) {
    if (block.variant === 'credits') {
      dl.append(h('dt', {}, row.key), h('dd', {}, row.value))
    } else {
      dl.append(h('div', {}, h('dt', {}, row.key), h('dd', {}, row.value)))
    }
  }
  return dl
}

function renderPlateBlock(block: PlateBlock, options?: RenderOptions): HTMLElement {
  const src = block.image ? safeMediaUrl(block.image, options) : ''
  if (!src && block.fallbackSleeve) {
    return h(
      'div',
      { class: 'blk-plate' },
      h('div', {
        class: 'sleeve',
        style: block.sleevePalette ? sleeveStyle(0, block.sleevePalette) : undefined,
        role: 'img',
        'aria-label': block.alt ?? '',
      }),
      h('p', { class: 'capline' }, h('span', {}, block.plateLabel ?? ''), h('span', {}, block.caption ?? '')),
    )
  }
  const aspectClass = block.aspect && block.aspect !== 'auto' ? ` aspect-${block.aspect}` : ''
  const fitClass = block.fit === 'contain' ? ' fit-contain' : ''
  const imgNode = src
    ? h('img', { src, alt: block.alt ?? '', draggable: 'false' })
    : h('div', { class: 'pic-placeholder' }, 'No image selected')
  return h(
    'figure',
    { class: `pic${aspectClass}${fitClass}` },
    imgNode,
    h('figcaption', {}, h('span', {}, block.plateLabel ?? ''), h('span', {}, block.caption ?? '')),
  )
}

function renderAudioBlock(block: AudioBlock, options?: RenderOptions): HTMLElement {
  const src = block.audio ? safeMediaUrl(block.audio, options) : ''
  const trackfacts = h('p', { class: 'trackfacts' })
  trackfacts.append(block.track ?? '')
  trackfacts.append(document.createElement('br'))
  trackfacts.append(block.credit ?? '')
  return h(
    'div',
    { class: 'audio-block', 'data-audio-block': '' },
    h(
      'div',
      { class: 'playrow' },
      h('button', { class: 'playmark', type: 'button', 'data-audio-play': '', 'aria-pressed': 'false' }, 'Play'),
      trackfacts,
    ),
    h('div', { class: 'inkrule', 'aria-hidden': 'true' }, h('i', { 'data-audio-rule': '' })),
    h('audio', { 'data-audio-el': '', src, preload: 'none' }),
  )
}

function renderTranscriptBlock(block: TranscriptBlock): HTMLElement {
  const wrap = h('div', { class: 'blk-transcript' })
  wrap.append(h('pre', { class: 'transcript', 'aria-label': block.plateLabel || 'Transcript figure' }, block.text))
  if (block.plateLabel || block.caption) {
    wrap.append(h('p', { class: 'capline' }, h('span', {}, block.plateLabel ?? ''), h('span', {}, block.caption ?? '')))
  }
  return wrap
}

function renderSourceBlock(block: SourceBlock): HTMLElement {
  const valNode = block.url
    ? h('a', { href: block.url, target: '_blank', rel: 'noopener noreferrer', class: 'source-link' }, block.value)
    : h('span', {}, block.value)
  return h(
    'p',
    { class: 'source' },
    h('span', {}, block.label || 'Source'),
    h('span', { class: 'dots', 'aria-hidden': 'true' }),
    valNode,
  )
}

function renderIndexNavBlock(block: IndexNavBlock, pages: Page[], pageIndex: number): HTMLElement {
  const items: { album: Album; id: string; folio: string }[] = []
  for (let i = pageIndex + 1; i < pages.length; i++) {
    const page = pages[i]
    if (!page || page.section !== block.targetSection || !page.continues) break
    for (const blk of page.blocks) {
      if (blk.type === 'ranked-list') {
        for (const item of blk.items) {
          items.push({
            album: { rank: item.rank, artist: item.creator, title: item.title, year: item.year, note: item.note },
            id: page.id,
            folio: page.folio,
          })
        }
      }
    }
  }
  const mid = Math.ceil(items.length / 2)
  const wrap = h('div', { class: 'blk-index-nav' })
  wrap.append(h('div', { class: 'twenty' }, albumNav(items.slice(0, mid)), albumNav(items.slice(mid))))
  if (block.totals.length > 0) {
    const totals = h('p', { class: 'totals' })
    for (const row of block.totals) {
      totals.append(h('span', {}, row.key, h('strong', {}, row.value)))
    }
    wrap.append(totals)
  }
  return wrap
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

function renderColophonMetaBlock(block: ColophonMetaBlock): HTMLElement {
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
  for (const row of block.faces) {
    faces.append(h('div', {}, h('dt', {}, row.key), h('dd', {}, row.value)))
  }
  const credits = h('dl', { class: 'credits' })
  for (const row of block.credits) {
    credits.append(h('dt', {}, row.key), h('dd', {}, row.value))
  }
  return h(
    'div',
    { class: 'blk-colophon' },
    h('h2', {}, block.heading || 'Imprint'),
    swatches,
    h(
      'div',
      { class: 'imprint-grid' },
      h(
        'div',
        { class: 'issue' },
        h('p', { class: 'issue-name' }, block.name ?? ''),
        h('p', {}, block.volume ?? ''),
        h('p', {}, block.date ?? ''),
        lines('stamp ink', block.stamp ?? ''),
      ),
      faces,
      credits,
    ),
  )
}
