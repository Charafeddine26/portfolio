import type { RankedItem } from './blocks.ts'

export interface CountdownOptions {
  title: string
  items: RankedItem[]
  resolveImage: (name: string) => string
}

interface Sentence {
  t: string
  i: number
}

const PALETTES: readonly (readonly [string, string, string])[] = [
  ['blue', 'cream', 'yellow'],
  ['yellow', 'ink', 'red'],
  ['red', 'cream', 'yellow'],
  ['green', 'ink', 'ink'],
  ['paper', 'ink', 'red'],
]

/** Stand-in sleeves (ground, disc, bar), one per palette, clear of its ground and number. */
const DRAWN: readonly (readonly [string, string, string])[] = [
  ['red', 'cream', 'ink'],
  ['blue', 'cream', 'ink'],
  ['ink', 'yellow', 'cream'],
  ['yellow', 'red', 'ink'],
  ['blue', 'yellow', 'ink'],
]

/** Notes up to this many characters are set large instead of in columns. */
const SHORT_NOTE = 260

function cssVar(name: string): string {
  return `var(--${name})`
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | undefined> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined) continue
    if (k === 'class') node.className = v
    else node.setAttribute(k, v)
  }
  for (const c of children) node.append(c)
  return node
}

function sents(note: string): Sentence[] {
  return note
    .split(/\n+/)
    .filter(Boolean)
    .flatMap((p, i) =>
      (p.match(/.+?[.!?]+["')\u201d]*(?=\s|$)|.+$/g) || [p]).map((t) => ({ t: t.trim(), i })),
    )
}

function joinSents(ss: Sentence[]): string[] {
  const out: string[] = []
  let last = -1
  for (const x of ss) {
    if (x.i !== last) out.push(x.t)
    else out[out.length - 1] += ' ' + x.t
    last = x.i
  }
  return out
}

function makeParagraphs(paragraphs: string[]): HTMLParagraphElement[] {
  return paragraphs.map((text) => el('p', {}, text))
}

function reduceMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function createCountdownElement(options: CountdownOptions): HTMLElement {
  const items = [...options.items].sort((a, b) => b.rank - a.rank)
  const root = el('div', { class: 'cd', 'data-countdown': '' })

  const heading = el('h2', { class: 'cd-title' }, options.title)
  const index = el('div', { class: 'cd-ix' })
  const listWrap = el('div', { class: 'cd-list' }, heading, index)
  root.append(listWrap)

  let at = -1
  let viewEl: HTMLElement | null = null
  let drag: [number, number] | null = null

  function setBodyRecord(on: boolean): void {
    document.body.classList.toggle('is-record', on)
  }

  function buildList(): void {
    const W = window.innerWidth
    const H = window.innerHeight
    const tall = W < 700 || H > W * 1.15
    root.classList.toggle('is-tall', tall)
    const cols = tall ? 2 : Math.max(1, Math.ceil(items.length / 10))
    index.style.setProperty('--cols', String(cols))
    index.style.setProperty('--rows', String(Math.ceil(items.length / cols)))

    index.replaceChildren()
    items.forEach((a, i) => {
      const btn = el(
        'button',
        { type: 'button', 'data-rank': String(a.rank) },
        el('b', {}, String(a.rank)),
        el('span', {}, el('i', {}, a.title), el('small', {}, a.creator)),
      )
      btn.addEventListener('click', () => open(i))
      index.append(btn)
    })
  }

  function unmountView(): void {
    drag = null
    if (viewEl) {
      viewEl.remove()
      viewEl = null
    }
    delete root.dataset.rank
    setBodyRecord(false)
  }

  function makeStepBtn(
    kind: 'prev' | 'next',
    targetIdx: number,
  ): HTMLButtonElement {
    const target = items[targetIdx]!
    const label =
      kind === 'prev'
        ? `Previous record, No. ${target.rank}`
        : `Next record, No. ${target.rank}`
    const text = kind === 'prev' ? `\u2190 ${target.rank}` : `${target.rank} \u2192`
    const btn = el('button', { type: 'button', 'data-go': kind, 'aria-label': label }, text)
    btn.addEventListener('click', () => open(targetIdx))
    return btn
  }

  function makeCloseBtn(): HTMLButtonElement {
    const btn = el('button', { type: 'button', 'data-go': 'all', 'aria-label': `Close, back to all ${items.length}` }, 'close')
    btn.addEventListener('click', () => open(-1))
    return btn
  }

  /** Go there because the reader asked to, and take keyboard focus along. */
  function open(nextIndex: number): void {
    const from = at
    go(nextIndex)
    // One history entry per visit, so the browser's Back closes the record.
    if (root.dataset.hydrated === 'true') {
      if (from < 0 && at >= 0) history.pushState({ record: true }, '')
      else if (from >= 0 && at < 0 && history.state?.record) history.back()
    }
    const target = at >= 0 ? viewEl : index.children[from]
    if (target instanceof HTMLElement) target.focus({ preventScroll: true })
  }

  function go(nextIndex: number): void {
    if (items.length === 0) return
    const clamped = Math.max(-1, Math.min(items.length - 1, nextIndex))
    at = clamped

    if (at < 0) {
      unmountView()
      if (!listWrap.isConnected) root.replaceChildren(listWrap)
      buildList()
      return
    }

    const a = items[at]!
    const g = PALETTES[at % PALETTES.length]!
    const two = a.rank > 9
    const W = window.innerWidth
    const H = window.innerHeight
    const m = W < 700 ? 22 : 36
    const tall = W < 700 || H > W * 1.15
    const foot = tall ? 88 : 104
    const ink = cssVar(g[2])

    const short = a.note.length > 0 && a.note.length <= SHORT_NOTE
    const I = tall ? Math.min(W, H * (short ? 0.36 : 0.5)) : Math.min(W * 0.42, H * 0.68)
    const tw = tall ? W - 2 * m : W - I - 2 * m
    const f = tall ? Math.min(W * (two ? 0.62 : 0.9), H * 0.4) : I * (two ? 0.92 : 1.35)
    const np = Math.min(56, tw / 8.2)
    const nl = tall ? W - f * (two ? 0.98 : 0.52) : two ? W - I * 0.98 : W - I * 0.12 - f * 0.5

    const view = el('div', { class: 'cd-view', tabindex: '-1' })
    view.style.background = cssVar(g[0])
    view.style.color = cssVar(g[1])
    view.scrollLeft = 0

    const sheet = el('div', { class: 'cd-sheet' })
    sheet.style.width = `${W}px`

    const num = el('div', { class: 'cd-num', 'aria-hidden': 'true' }, String(a.rank))
    num.style.left = `${nl}px`
    num.style.bottom = `${tall ? foot - f * 0.07 : -f * 0.07}px`
    num.style.fontSize = `${f}px`
    num.style.color = ink

    const imgUrl = a.image ? options.resolveImage(a.image) : ''
    const sleeve: HTMLElement = imgUrl
      ? el('img', { alt: '', src: imgUrl, draggable: 'false' })
      : el('div', { class: 'sleeve cd-sleeve', 'aria-hidden': 'true' })
    sleeve.style.left = `${tall ? 0 : W - I}px`
    sleeve.style.top = '0'
    sleeve.style.width = `${tall ? W : I}px`
    sleeve.style.height = `${I}px`
    if (!imgUrl) {
      DRAWN[at % DRAWN.length]!.forEach((c, i) => sleeve.style.setProperty(`--${'abc'[i]}`, cssVar(c)))
    }

    const h = el('h2', {}, a.title)
    h.style.color = ink
    const cr = el('p', { class: 'cd-by' }, a.creator)
    const t = el('div', { class: 'cd-tx' })
    const rd = el('div', { class: 'cd-rd' }, h, cr, t)
    rd.style.left = `${m}px`
    rd.style.top = `${tall ? I + 18 : 34}px`
    rd.style.width = `${tw}px`

    const R = el('div', { class: 'cd-tx cd-rest' })
    sheet.append(num, sleeve, rd, R)
    view.append(sheet)

    viewEl = view
    root.dataset.rank = String(a.rank)
    root.replaceChildren(view)
    setBodyRecord(true)

    // Wire mouse drag & dragstart directly on this view
    view.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && !(e.target instanceof Element && e.target.closest('button'))) {
        drag = [e.clientX, view.scrollLeft]
      }
    })
    view.addEventListener('dragstart', (e) => e.preventDefault())

    const bot = (node: Element): number => node.getBoundingClientRect().bottom
    const lim = H - foot

    let z = tall ? Math.min(W * 0.15, H * 0.09) : Math.max(54, Math.min(W * 0.072, H * 0.15))
    h.style.fontSize = `${z}px`
    while ((h.scrollWidth > tw + 1 || bot(cr) > (tall ? lim - H * 0.17 : H * 0.6)) && z > 26) {
      z -= 2
      h.style.fontSize = `${z}px`
    }

    const F = Math.max(17, Math.min(24, W * 0.0145))
    const gap = 34
    const ss = sents(a.note)
    let whole = false
    if (short) {
      // A line or two: set it as large as the page allows, leaving a phone room for the number.
      t.replaceChildren(...makeParagraphs(joinSents(ss)))
      t.classList.add('is-short')
      const floor = tall ? lim - H * 0.1 : lim
      let q = tall ? Math.min(30, W * 0.066) : Math.max(F, Math.min(W * 0.031, H * 0.055))
      const lo = tall ? 16 : F
      t.style.fontSize = `${q}px`
      while (bot(t) > floor && q > lo) {
        q -= 0.5
        t.style.fontSize = `${q}px`
      }
      whole = bot(t) <= floor
      if (!whole) t.classList.remove('is-short')
    }

    if (tall) {
      const av = lim - bot(whole ? t : cr) - 10
      const q = Math.min(f, av / 0.74)
      num.style.fontSize = `${q}px`
      num.style.left = `${W - num.offsetWidth - (two ? -q * 0.02 : q * 0.05)}px`
      num.style.bottom = `${foot - q * 0.06}px`
    }

    if (!whole) t.style.fontSize = `${F}px`
    R.style.fontSize = `${F}px`

    let n = tall && !whole ? 0 : ss.length
    t.style.columns = tw > 520 && !whole ? '2' : '1'
    t.style.columnGap = `${gap}px`

    const put = (): void => {
      t.replaceChildren(...makeParagraphs(joinSents(ss.slice(0, n))))
    }
    put()

    if (!tall && !whole) {
      let q = F
      const lo = Math.max(16.5, F * 0.8)
      while (bot(t) > lim && q > lo) {
        q -= 0.5
        t.style.fontSize = `${q}px`
      }
      if (bot(t) > lim) t.style.fontSize = `${F}px`
    }
    while (n > 0 && bot(t) > lim) {
      n -= 1
      put()
    }
    if (!whole && n && t.offsetHeight < F * 4.4) {
      n = 0
      put()
    }

    const rest = ss.slice(n)
    const long = rest.length > 0
    view.style.overflowX = long ? 'auto' : 'hidden'

    let end = 0
    if (long) {
      const cw = Math.min(W - 2 * m, Math.max(300, F * 19))
      end = W + m
      R.style.left = `${end}px`
      R.style.height = `${lim - 36}px`
      R.style.columnWidth = `${cw}px`
      R.style.columnGap = `${gap}px`
      R.style.width = `${cw}px`
      R.replaceChildren(...makeParagraphs(joinSents(rest)))
      const w = R.scrollWidth
      R.style.width = `${w}px`
      sheet.style.width = `${W + 2 * m + w}px`
      end += w - cw
    } else {
      R.remove()
    }

    const addBar = (x: number, buttons: HTMLElement[]): void => {
      const nav = el('nav', { class: 'cd-nav', 'aria-label': 'Record navigation' }, ...buttons)
      nav.style.left = `${x}px`
      nav.style.fontSize = `${np}px`
      nav.style.gap = `${np * 0.7}px`
      nav.style.color = ink
      sheet.append(nav)
      for (let s = np; nav.offsetWidth > W - 2 * m && s > 24; s -= 1) {
        nav.style.fontSize = `${s}px`
        nav.style.gap = `${s * 0.7}px`
      }
    }

    if (long) {
      const slideBtn = el('button', { type: 'button', 'data-go': 'slide' }, 'slide \u2192')
      slideBtn.addEventListener('click', () => {
        view.scrollTo({
          left: view.scrollLeft + W * 0.85,
          behavior: reduceMotion() ? 'instant' : 'smooth',
        })
      })
      const startBtns: HTMLElement[] = []
      if (at > 0) startBtns.push(makeStepBtn('prev', at - 1))
      startBtns.push(slideBtn, makeCloseBtn())
      addBar(m, startBtns)

      const endBtns: HTMLElement[] = []
      if (at < items.length - 1) endBtns.push(makeStepBtn('next', at + 1))
      endBtns.push(makeCloseBtn())
      addBar(end, endBtns)
    } else {
      const btns: HTMLElement[] = []
      if (at > 0) btns.push(makeStepBtn('prev', at - 1))
      if (at < items.length - 1) btns.push(makeStepBtn('next', at + 1))
      btns.push(makeCloseBtn())
      addBar(m, btns)
    }
  }

  // Initial list render (works in press desk preview without the engine)
  buildList()

  // Attach interactive hooks once hydrated by the engine (avoids global listeners in preview iframe)
  root.addEventListener('countdown:hydrate', () => {
    if (root.dataset.hydrated === 'true') return
    root.dataset.hydrated = 'true'

    const relayout = (): void => {
      if (at < 0 || !viewEl) {
        const held = Array.from(index.children).indexOf(document.activeElement!)
        buildList()
        const button = index.children[held]
        if (button instanceof HTMLElement) button.focus({ preventScroll: true })
        return
      }
      // Phones resize whenever the address bar hides: keep the reader's place.
      const room = viewEl.scrollWidth - viewEl.clientWidth
      const place = room > 0 ? viewEl.scrollLeft / room : 0
      const focused = root.contains(document.activeElement)
      go(at)
      viewEl.scrollLeft = place * (viewEl.scrollWidth - viewEl.clientWidth)
      if (focused) viewEl.focus({ preventScroll: true })
    }

    root.addEventListener('countdown:remeasure', relayout)
    root.addEventListener('countdown:close', () => {
      if (at >= 0) go(-1)
    })

    window.addEventListener('resize', relayout)
    window.addEventListener('hashchange', () => {
      if (at >= 0 && location.hash !== `#${root.closest('.spread')?.id ?? ''}`) go(-1)
    })
    window.addEventListener('popstate', () => {
      if (at >= 0) open(-1)
    })
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(relayout).catch(() => undefined)
    }

    window.addEventListener(
      'wheel',
      (e) => {
        if (at < 0 || !viewEl) return
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          viewEl.scrollLeft += e.deltaY
        }
      },
      { passive: true },
    )

    window.addEventListener('pointermove', (e) => {
      if (!drag || !viewEl) return
      viewEl.scrollLeft = drag[1] - (e.clientX - drag[0])
      window.getSelection()?.removeAllRanges()
    })
    window.addEventListener('pointerup', () => {
      drag = null
    })

    window.addEventListener(
      'keydown',
      (e) => {
        if (at < 0 || !viewEl) return
        if (e.key === 'Escape') {
          e.preventDefault()
          e.stopPropagation()
          open(-1)
          return
        }
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (!d || e.altKey || e.metaKey || e.ctrlKey) return
        e.preventDefault()
        e.stopPropagation()
        const mx = viewEl.scrollWidth - viewEl.clientWidth
        if (d > 0 ? viewEl.scrollLeft < mx - 2 : viewEl.scrollLeft > 2) {
          viewEl.scrollBy({
            left: d * window.innerWidth * 0.85,
            behavior: reduceMotion() ? 'instant' : 'smooth',
          })
        } else {
          open(at + d)
        }
      },
      true,
    )
  })

  return root
}

export function hydrateCountdowns(deck: HTMLElement): void {
  const nodes = Array.from(deck.querySelectorAll<HTMLElement>('[data-countdown]'))
  for (const node of nodes) {
    node.dispatchEvent(new CustomEvent('countdown:hydrate'))
  }
}

export function closeCountdowns(deck: HTMLElement): void {
  const nodes = Array.from(deck.querySelectorAll<HTMLElement>('[data-countdown]'))
  for (const node of nodes) {
    node.dispatchEvent(new CustomEvent('countdown:close'))
  }
}
