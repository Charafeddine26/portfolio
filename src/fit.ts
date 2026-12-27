/**
 * Copyfitting: sizes each sheet's type to the largest scale, within sane
 * limits, at which everything fits its page without overflowing vertically
 * or horizontally. Uses layout metrics (clientWidth/Height, scrollWidth/Height)
 * so it works identically for off-screen spreads, the scaled Contents overview,
 * and the press desk preview iframe.
 */

const MIN_FIT = 0.5
const STEPS = 11
const CHECK_SELECTOR =
  'h2, .say, .alb, .alb-t, .alb-r, .alb-n, .prose, .spec, .facts, .backlist, .totals, .source, .imprint-grid, .swatches, .marginalia, .capline, figcaption'

interface FitTarget {
  spread: HTMLElement
  sheet: HTMLElement
  body: HTMLElement
  checks: HTMLElement[]
  lo: number
  hi: number
  best: number
  fitted: boolean
}

function maxFitFor(spread: HTMLElement): number {
  if (spread.classList.contains('reading')) return 3.2
  if (spread.classList.contains('list')) return 1.85
  if (spread.classList.contains('year')) return 1.65
  if (spread.classList.contains('colophon')) return 2.15
  if (spread.classList.contains('work')) return 2.3
  if (spread.classList.contains('painting')) return 2.2
  if (spread.classList.contains('record')) return 2.35
  if (spread.classList.contains('book') || spread.classList.contains('film')) return 2.5
  return 2.1
}

function makeTarget(spread: HTMLElement): FitTarget | null {
  if (
    spread.classList.contains('cover') ||
    spread.classList.contains('opener') ||
    spread.classList.contains('year-crate')
  ) {
    return null
  }
  const sheet = spread.querySelector<HTMLElement>(':scope > .sheet')
  const body = sheet?.querySelector<HTMLElement>(':scope > .sheet-body')
  if (!sheet || !body) return null
  const checks = Array.from(body.querySelectorAll<HTMLElement>(CHECK_SELECTOR))
  return {
    spread,
    sheet,
    body,
    checks,
    lo: MIN_FIT,
    hi: maxFitFor(spread),
    best: MIN_FIT,
    fitted: false,
  }
}

function fits(t: FitTarget): boolean {
  const { spread, sheet, body, checks } = t
  if (body.clientHeight <= 0 || body.clientWidth <= 0) return true
  if (body.scrollHeight > body.clientHeight + 1) return false
  if (sheet.scrollHeight > sheet.clientHeight + 1) return false
  if (spread.scrollHeight > spread.clientHeight + 1) return false
  if (spread.scrollWidth > spread.clientWidth + 1) return false
  for (let i = 0; i < checks.length; i++) {
    const el = checks[i]!
    if (el.clientWidth === 0 && el.clientHeight === 0) continue
    if (el.scrollWidth > el.clientWidth + 2) return false
    if (el.classList.contains('alb') && el.scrollHeight > el.clientHeight + 2) return false
  }
  return true
}

function runBatch(targets: FitTarget[]): void {
  if (targets.length === 0) return
  for (const t of targets) {
    t.lo = MIN_FIT
    t.hi = maxFitFor(t.spread)
    t.best = MIN_FIT
    t.fitted = false
  }
  for (let step = 0; step < STEPS; step++) {
    for (const t of targets) {
      const mid = (t.lo + t.hi) / 2
      t.spread.style.setProperty('--fit', mid.toFixed(4))
    }
    for (const t of targets) {
      const mid = (t.lo + t.hi) / 2
      if (fits(t)) {
        t.best = mid
        t.fitted = true
        t.lo = mid
      } else {
        t.hi = mid
      }
    }
  }
  for (const t of targets) {
    // Small safety margin (1.5%) prevents subpixel rounding overflow at fractional DPR
    const finalFit = Math.max(MIN_FIT, t.best * 0.985)
    t.spread.style.setProperty('--fit', finalFit.toFixed(4))
  }
}

export function fitAll(root: ParentNode): void {
  const spreads = Array.from(root.querySelectorAll<HTMLElement>('.spread'))
  const targets: FitTarget[] = []
  for (const spread of spreads) {
    const t = makeTarget(spread)
    if (!t) continue
    spread.removeAttribute('data-sleeve-tier')
    spread.removeAttribute('data-foot-compact')
    targets.push(t)
  }
  if (targets.length === 0) return

  runBatch(targets)

  // On narrow ranked-list sheets, shrink then drop the sleeve before text gets tiny.
  const narrowLists = targets.filter(
    (t) => t.spread.classList.contains('list') && t.spread.clientWidth < 900,
  )
  if (narrowLists.length > 0) {
    const needSm = narrowLists.filter((t) => !t.fitted || t.best < 0.92)
    if (needSm.length > 0) {
      for (const t of needSm) t.spread.setAttribute('data-sleeve-tier', 'sm')
      runBatch(needSm)
      const needNone = needSm.filter((t) => !t.fitted || t.best < 0.84)
      if (needNone.length > 0) {
        for (const t of needNone) t.spread.setAttribute('data-sleeve-tier', 'none')
        runBatch(needNone)
      }
    }
  }

  // If a sheet with a foot word still could not fit at MIN_FIT on a short viewport,
  // compact the foot word slightly and re-fit so readable text never clips.
  const needCompactFoot = targets.filter(
    (t) => t.spread.classList.contains('has-foot-word') && (!t.fitted || t.best < 0.62),
  )
  if (needCompactFoot.length > 0) {
    for (const t of needCompactFoot) t.spread.setAttribute('data-foot-compact', 'true')
    runBatch(needCompactFoot)
  }
}

export function fitSpread(spread: HTMLElement): void {
  const parent = spread.parentElement
  if (parent && parent.querySelectorAll('.spread').length === 1) {
    fitAll(parent)
    return
  }
  const t = makeTarget(spread)
  if (!t) return
  spread.removeAttribute('data-sleeve-tier')
  spread.removeAttribute('data-foot-compact')
  runBatch([t])
  if (spread.classList.contains('list') && spread.clientWidth < 900 && (!t.fitted || t.best < 0.92)) {
    spread.setAttribute('data-sleeve-tier', 'sm')
    runBatch([t])
    if (!t.fitted || t.best < 0.84) {
      spread.setAttribute('data-sleeve-tier', 'none')
      runBatch([t])
    }
  }
  if (spread.classList.contains('has-foot-word') && (!t.fitted || t.best < 0.62)) {
    spread.setAttribute('data-foot-compact', 'true')
    runBatch([t])
  }
}

export function observeFit(root: ParentNode, win: Window = window): () => void {
  let raf = 0
  const schedule = () => {
    if (raf) win.cancelAnimationFrame(raf)
    raf = win.requestAnimationFrame(() => {
      raf = 0
      fitAll(root)
    })
  }

  fitAll(root)

  const doc = win.document
  if (doc.fonts?.ready) {
    void doc.fonts.ready.then(() => {
      fitAll(root)
    })
  }

  const onImgLoad = (event: Event) => {
    const img = event.target as HTMLElement | null
    const spread = img?.closest?.<HTMLElement>('.spread')
    if (spread) fitSpread(spread)
  }

  const imgs = Array.from(root.querySelectorAll('img'))
  for (const img of imgs) {
    if (!img.complete) img.addEventListener('load', onImgLoad, { once: true })
  }

  win.addEventListener('resize', schedule)

  return () => {
    if (raf) win.cancelAnimationFrame(raf)
    win.removeEventListener('resize', schedule)
    for (const img of imgs) img.removeEventListener('load', onImgLoad)
  }
}
