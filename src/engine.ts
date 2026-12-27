import { closeCountdowns, hydrateCountdowns } from './countdown.ts'
import { observeFit } from './fit.ts'
import type { Page } from './pages.ts'
import { groupPieces } from './pages.ts'

interface Slot {
  x: number
  y: number
  z: number
}

interface Drag {
  x: number
  left: number
  moved: boolean
  id: number
}

const GROUNDS: Record<string, string> = {
  red: '#e10600',
  yellow: '#ffe14a',
  paper: '#f3e2c4',
  blue: '#1a3bff',
  green: '#0c9a4a',
  ink: '#16120c',
}

export function startMagazine(deck: HTMLElement, pages: Page[]): void {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  const root = document.documentElement
  const prev = must('#prev')
  const next = must('#next')
  const status = must('#status')
  const spreads = Array.from(deck.querySelectorAll<HTMLElement>('.spread'))
  const tabs = Array.from(document.querySelectorAll<HTMLAnchorElement>('#thumb a'))
  const labels = spreads.map((spread) => spread.dataset.label ?? '')
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
  let drag: Drag | null = null
  let quiet = true
  let lastSaid = -1
  let pendingLeft: number | null = null
  let sheet = false
  let here = 0
  let busy = false
  let sc = 1
  let contentH = 0
  let thumbH = 0
  const pos: Slot[] = []

  spreads.forEach((spread, index) => {
    spread.setAttribute('aria-label', `${spread.dataset.label ?? ''}, ${index + 1} of ${spreads.length}`)
  })

  const groups = groupPieces(pages).map((group) => {
    const el = document.createElement('p')
    el.className = 'grp'
    el.setAttribute('aria-hidden', 'true')
    el.style.background = group.bg
    el.style.color = group.fg
    el.innerHTML = `<span>${group.name}</span><b>${group.pieces.length}</b>`
    deck.append(el)
    return { ...group, el }
  })
  const captions: HTMLElement[] = []
  for (const group of groups) {
    for (const piece of group.pieces) {
      const cap = document.createElement('p')
      cap.className = 'cap'
      cap.setAttribute('aria-hidden', 'true')
      const first = piece.pages[0] ?? 0
      const folio = pages[first]?.folio ?? spreads[first]?.querySelector('.folio')?.textContent?.slice(0, 2) ?? ''
      const many = piece.pages.length > 1 ? ` · ${piece.pages.length} pp` : ''
      cap.textContent = `${folio} · ${piece.title}${many}`
      deck.append(cap)
      captions.push(cap)
    }
  }

  const cword = document.createElement('p')
  cword.className = 'cword'
  cword.id = 'contents'
  cword.setAttribute('aria-label', 'Contents, the uncut sheet')
  cword.innerHTML = '<i class="ja"><i class="mark"></i><span lang="ja">目次</span></i><span>Contents</span>'
  deck.insertBefore(cword, deck.firstChild)

  const stamp = document.createElement('p')
  stamp.className = 'herestamp'
  stamp.setAttribute('aria-hidden', 'true')
  stamp.innerHTML = 'Open<br>here'
  deck.append(stamp)

  const space = document.createElement('div')
  space.className = 'press-space'
  deck.append(space)
  const foot = deck.querySelector('.press-foot')
  if (!(foot instanceof HTMLElement)) throw new Error('missing press foot')
  const pressFoot = foot

  function behavior(): ScrollBehavior {
    return reduce.matches ? 'instant' : 'smooth'
  }

  function index(): number {
    const width = deck.clientWidth || 1
    return Math.max(0, Math.min(spreads.length - 1, Math.round(deck.scrollLeft / width)))
  }

  function paint(): void {
    if (sheet) return
    const i = index()
    const hidePrev = i <= 0
    const hideNext = i >= spreads.length - 1
    if (document.activeElement === prev && hidePrev && !prev.hidden) (hideNext ? deck : next).focus()
    if (document.activeElement === next && hideNext && !next.hidden) (hidePrev ? deck : prev).focus()
    prev.hidden = hidePrev
    next.hidden = hideNext
    const back = spreads[i - 1]
    if (i > 0 && back) {
      prev.style.background = GROUNDS[back.dataset.ground ?? ''] ?? ''
      prev.style.color = back.dataset.ink === 'cream' ? '#fff6e4' : '#16120c'
      const span = prev.querySelector('span')
      if (span) span.textContent = labels[i - 1] ?? ''
      prev.setAttribute('aria-label', `Previous page, ${labels[i - 1] ?? ''}`)
    }
    const fore = spreads[i + 1]
    if (i < spreads.length - 1 && fore) {
      next.style.background = GROUNDS[fore.dataset.ground ?? ''] ?? ''
      next.style.color = fore.dataset.ink === 'cream' ? '#fff6e4' : '#16120c'
      const span = next.querySelector('span')
      if (span) span.textContent = labels[i + 1] ?? ''
      next.setAttribute('aria-label', `Next page, ${labels[i + 1] ?? ''}`)
    }
    for (const tab of tabs) {
      const sec = tab.dataset.section
      if (sec && sec !== 'contents') {
        const firstPage = pages.find((p) => p.section === sec)
        if (firstPage) tab.href = `#${firstPage.id}`
      }
    }

    const section = spreads[i]?.dataset.section
    for (const tab of tabs) {
      if (tab.dataset.section === section) tab.setAttribute('aria-current', 'true')
      else tab.removeAttribute('aria-current')
    }
  }

  function isolate(): void {
    const i = index()
    spreads.forEach((spread, n) => {
      spread.inert = n !== i
    })
    if (!spreads[i]?.querySelector('[data-audio-block]')) stopSound()
    if (!spreads[i]?.querySelector('[data-countdown]')) closeCountdowns(deck)
  }

  function finish(): void {
    if (sheet) return
    if (pendingLeft !== null && deck.clientWidth && Math.abs(deck.scrollLeft - pendingLeft) > 3) return
    const i = index()
    const id = spreads[i]?.id
    if (!id) return
    if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`)
    pendingLeft = null
    paint()
    isolate()
    const countdown = spreads[i]?.querySelector<HTMLElement>('[data-countdown]')
    if (countdown) {
      requestAnimationFrame(() => countdown.dispatchEvent(new CustomEvent('countdown:remeasure')))
    } else {
      closeCountdowns(deck)
    }
    if (quiet || i === lastSaid) return
    lastSaid = i
    status.textContent = `${labels[i] ?? ''}, ${i + 1} of ${spreads.length}`
  }

  function clearMotion(): void {
    for (const node of document.querySelectorAll('.veil')) node.remove()
    busy = false
  }

  function releaseSheet(): void {
    sheet = false
    document.body.classList.remove('is-sheet', 'is-flat', 'is-moving')
    for (const spread of spreads) {
      spread.removeAttribute('tabindex')
      spread.classList.remove('is-here')
      spread.style.transform = ''
      spread.style.zIndex = ''
    }
    deck.scrollTop = 0
  }

  function go(id: string, how?: string): void {
    if (how === 'load') clearMotion()
    else if (busy) return
    if (id === 'contents') {
      if (!sheet) openSheet(how === 'load')
      return
    }
    const el = document.getElementById(id)
    if (!(el instanceof HTMLElement)) return
    const i = spreads.indexOf(el)
    if (i < 0) return
    if (sheet) {
      if (how === 'load') releaseSheet()
      else {
        closeSheet(i)
        return
      }
    }
    if (how !== 'load') quiet = false
    if (!el.querySelector('[data-countdown]')) closeCountdowns(deck)
    el.inert = false
    const far = Math.abs(i - index()) > 1
    const howNow: ScrollBehavior = how === 'load' || far ? 'instant' : behavior()
    let tries = 0
    const apply = (): void => {
      const width = deck.clientWidth
      if (!width && tries < 30) {
        tries += 1
        requestAnimationFrame(apply)
        return
      }
      pendingLeft = i * (width || 1)
      deck.scrollTo({ left: pendingLeft, behavior: howNow })
      if (location.hash !== `#${id}`) history.replaceState(null, '', `#${id}`)
      if (how !== 'load') {
        const head = el.querySelector('h1, h2')
        const target = head instanceof HTMLElement ? head : el
        target.tabIndex = -1
        target.focus({ preventScroll: true })
      }
      if (Math.abs(deck.scrollLeft - pendingLeft) < 2) finish()
      else if (howNow === 'instant') requestAnimationFrame(finish)
    }
    apply()
  }

  function pageH(): number {
    return window.innerHeight - (Number.parseFloat(getComputedStyle(root).getPropertyValue('--foot')) || 0)
  }

  function measure(): void {
    const W = window.innerWidth
    const H = pageH()
    const narrow = W < 640
    const cols = W >= 1000 ? 7 : narrow ? 3 : 5
    const pad = narrow ? 14 : 36
    const lab = narrow ? 0 : 96
    const gx = narrow ? 12 : 18
    const fan = 7
    const s = (W - 2 * pad - lab - (cols - 1) * gx - 5 * fan) / (cols * W)
    const tw = W * s
    const th = H * s
    const rowH = th + 44
    sc = s
    thumbH = th
    deck.style.setProperty('--s', String(s))
    deck.style.setProperty('--pad', `${pad}px`)
    const bandH = Math.round(Math.max(150, Math.min(window.innerHeight * 0.36, 320)))
    cword.style.height = `${bandH}px`
    cword.style.fontSize = `${Math.round(bandH * 0.72)}px`
    let y = bandH + 40
    let capIndex = 0
    for (const group of groups) {
      const x0 = pad + lab
      group.el.classList.toggle('flat', narrow)
      if (narrow) {
        group.el.style.left = `${pad}px`
        group.el.style.top = `${y}px`
        group.el.style.width = `${W - 2 * pad}px`
        group.el.style.height = '22px'
        y += 30
      } else {
        group.el.style.left = `${pad}px`
        group.el.style.top = `${y}px`
        group.el.style.width = `${lab - 14}px`
        group.el.style.height = `${th}px`
      }
      let x = x0
      for (const piece of group.pieces) {
        const w = tw + fan * (piece.pages.length - 1)
        if (x > x0 && x + w > W - pad + 0.5) {
          x = x0
          y += rowH
        }
        piece.pages.forEach((n, k) => {
          pos[n] = { x: x + fan * k, y, z: n === here ? 50 : 40 - k }
          spreads[n]?.classList.toggle('is-here', n === here)
          if (n === here) {
            stamp.style.left = `${x + fan * k + tw - 44}px`
            stamp.style.top = `${y - 12}px`
          }
        })
        const cap = captions[capIndex]
        capIndex += 1
        if (cap) {
          cap.style.left = `${x}px`
          cap.style.top = `${y + th + 6}px`
          cap.style.width = `${w}px`
          cap.classList.toggle('is-here', piece.pages.includes(here))
        }
        x += w + gx
      }
      y += rowH + 6
    }
    pressFoot.style.top = `${y}px`
    contentH = y + 40
    space.style.height = `${contentH}px`
  }

  function flat(): void {
    spreads.forEach((spread, n) => {
      const slot = pos[n]
      if (!slot) return
      spread.style.transform = `translate(${slot.x}px,${slot.y}px) scale(${sc})`
      spread.style.zIndex = String(slot.z)
    })
  }

  function veil(n: number): HTMLElement {
    const source = spreads[n]
    if (!source) throw new Error('missing page')
    const copy = source.cloneNode(true)
    if (!(copy instanceof HTMLElement)) throw new Error('veil')
    copy.removeAttribute('style')
    copy.removeAttribute('id')
    copy.removeAttribute('tabindex')
    copy.classList.remove('is-here')
    copy.classList.add('veil')
    copy.setAttribute('aria-hidden', 'true')
    copy.inert = true
    for (const node of copy.querySelectorAll('[id]')) node.removeAttribute('id')
    for (const node of copy.querySelectorAll('audio')) node.remove()
    document.body.append(copy)
    return copy
  }

  function setLabels(on: boolean): void {
    document.body.classList.toggle('is-flat', on)
  }

  function watchFrames(ms: number, label: string): void {
    let last = performance.now()
    let worst = 0
    const start = last
    const tick = (now: number): void => {
      worst = Math.max(worst, now - last)
      last = now
      if (now - start < ms) requestAnimationFrame(tick)
      else {
        const record = window as Window & { __uncutFrames?: { label: string; ms: number }[] }
        record.__uncutFrames ??= []
        record.__uncutFrames.push({ label, ms: worst })
        console.info(`[uncut] ${label} worst frame ${worst.toFixed(1)} ms`)
      }
    }
    requestAnimationFrame(tick)
  }

  function openSheet(instant: boolean): void {
    if (sheet || busy) return
    here = index()
    stopSound()
    closeCountdowns(deck)
    const moving = instant || reduce.matches ? null : veil(here)
    sheet = true
    document.body.classList.add('is-sheet')
    deck.scrollLeft = 0
    for (const spread of spreads) {
      spread.inert = false
      spread.tabIndex = 0
      spread.scrollTop = 0
    }
    measure()
    let top = Math.max(0, Math.min(contentH - window.innerHeight, (pos[here]?.y ?? 0) - (window.innerHeight - thumbH) / 2))
    if (here === 0) top = 0
    deck.scrollTop = top
    flat()
    if (location.hash !== '#contents') history.replaceState(null, '', '#contents')
    status.textContent = `Contents. The uncut sheet, ${spreads.length} pages. Choose one.`
    if (!moving) {
      setLabels(true)
      deck.focus({ preventScroll: true })
      return
    }
    busy = true
    watchFrames(1300, 'open')
    moving.style.willChange = 'transform'
    window.setTimeout(() => {
      moving.style.transition = 'transform 1s cubic-bezier(0.6, 0, 0.2, 1)'
      moving.style.transform = 'translateY(-101%)'
    }, 160)
    window.setTimeout(() => setLabels(true), 700)
    window.setTimeout(() => {
      moving.remove()
      busy = false
    }, 1250)
  }

  function closeSheet(i: number): void {
    if (!sheet || busy) return
    const moving = reduce.matches ? null : veil(i)
    const done = (): void => {
      sheet = false
      busy = false
      document.body.classList.remove('is-sheet', 'is-flat', 'is-moving')
      for (const spread of spreads) {
        spread.removeAttribute('tabindex')
        spread.classList.remove('is-here')
        spread.style.transform = ''
        spread.style.zIndex = ''
      }
      deck.scrollTop = 0
      quiet = false
      pendingLeft = i * deck.clientWidth
      deck.scrollTo({ left: pendingLeft, behavior: 'instant' })
      finish()
      const page = spreads[i]
      const head = page?.querySelector('h1, h2')
      const target = head instanceof HTMLElement ? head : page
      if (target) {
        target.tabIndex = -1
        target.focus({ preventScroll: true })
      }
      if (moving) {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => moving.remove())
        })
      }
    }
    if (!moving) {
      done()
      return
    }
    busy = true
    watchFrames(1200, 'close')
    moving.style.transform = 'translateY(-101%)'
    moving.style.willChange = 'transform'
    window.setTimeout(() => {
      moving.style.transition = 'transform 0.95s cubic-bezier(0.6, 0, 0.2, 1)'
      moving.style.transform = 'translateY(0)'
    }, 80)
    window.setTimeout(done, 1100)
  }

  prev.addEventListener('click', () => {
    const i = index()
    const id = spreads[i - 1]?.id
    if (i > 0 && id) go(id)
  })
  next.addEventListener('click', () => {
    const i = index()
    const id = spreads[i + 1]?.id
    if (i < spreads.length - 1 && id) go(id)
  })

  document.addEventListener('click', (event) => {
    const target = event.target
    if (!(target instanceof Element)) return
    const link = target.closest('a[href^="#"]')
    if (!(link instanceof HTMLAnchorElement) || link.classList.contains('skip')) return
    const id = link.getAttribute('href')?.slice(1) ?? ''
    if (!document.getElementById(id)) return
    event.preventDefault()
    if (busy) return
    if (spreads[index()]?.id !== id) history.pushState(null, '', `#${id}`)
    go(id)
  })

  window.addEventListener('popstate', () => {
    go(location.hash.slice(1) || 'cover', 'load')
  })

  deck.addEventListener('pointerdown', (event) => {
    if (sheet || document.body.classList.contains('is-record') || event.pointerType === 'touch' || event.button !== 0) return
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.closest('a, button, .prose, .marginalia, .plate, table, .table-wrap, .spec, .transcript, .say, .cd-view')) return
    drag = { x: event.clientX, left: deck.scrollLeft, moved: false, id: event.pointerId }
    try {
      deck.setPointerCapture(event.pointerId)
    } catch {
      /* the pointer may already be released */
    }
    deck.style.scrollSnapType = 'none'
    deck.style.scrollBehavior = 'auto'
  })

  deck.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return
    const dx = event.clientX - drag.x
    if (Math.abs(dx) > 6) {
      drag.moved = true
      deck.classList.add('is-dragging')
    }
    if (drag.moved) deck.scrollLeft = drag.left - dx
  })

  const endDrag = (event: PointerEvent): void => {
    if (!drag || event.pointerId !== drag.id) return
    const moved = drag.moved
    drag = null
    deck.classList.remove('is-dragging')
    deck.style.scrollSnapType = ''
    deck.style.scrollBehavior = ''
    if (!moved) return
    quiet = false
    const i = index()
    pendingLeft = i * deck.clientWidth
    const howNow = behavior()
    deck.scrollTo({ left: pendingLeft, behavior: howNow })
    if (howNow === 'instant' || Math.abs(deck.scrollLeft - pendingLeft) < 2) finish()
  }
  deck.addEventListener('pointerup', endDrag)
  deck.addEventListener('pointercancel', endDrag)

  document.addEventListener('keydown', (event) => {
    if (busy || document.body.classList.contains('is-record')) return
    if (event.key === 'Escape') {
      event.preventDefault()
      if (sheet) closeSheet(here)
      else {
        if (location.hash !== '#contents') history.pushState(null, '', '#contents')
        openSheet(false)
      }
      return
    }
    if (sheet) {
      const target = event.target
      const on = target instanceof Element ? target.closest('.spread') : null
      if (on && (event.key === 'Enter' || event.key === ' ')) {
        event.preventDefault()
        const found = spreads.indexOf(on as HTMLElement)
        if (found >= 0) closeSheet(found)
      }
      return
    }
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    if (event.altKey || event.metaKey || event.ctrlKey) return
    const target = event.target
    if (target instanceof Element && target.closest('input, textarea, select')) return
    const region = target instanceof Element ? target.closest('.table-wrap') : null
    if (region && region.scrollWidth > region.clientWidth + 1) return
    event.preventDefault()
    const delta = event.key === 'ArrowRight' ? 1 : -1
    const i = Math.max(0, Math.min(spreads.length - 1, index() + delta))
    const id = spreads[i]?.id
    if (id) go(id)
  })

  deck.addEventListener('click', (event) => {
    if (!sheet || busy) return
    const target = event.target
    if (!(target instanceof Element)) return
    const spread = target.closest('.spread')
    if (!(spread instanceof HTMLElement)) return
    const found = spreads.indexOf(spread)
    if (found >= 0) closeSheet(found)
  })

  deck.addEventListener('wheel', (event) => {
    if (busy) event.preventDefault()
  }, { passive: false })

  window.addEventListener('resize', () => {
    if (sheet && !busy) {
      measure()
      flat()
    }
  })

  const onSettle = (): void => {
    if (pendingLeft !== null && Math.abs(deck.scrollLeft - pendingLeft) > 3) return
    finish()
  }
  document.querySelector('.skip')?.addEventListener('click', (event) => {
    event.preventDefault()
    if (location.hash !== '#contents') history.pushState(null, '', '#contents')
    go('contents')
  })
  if ('onscrollend' in window) deck.addEventListener('scrollend', onSettle)
  else {
    let timer = 0
    deck.addEventListener('scroll', () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(onSettle, 80)
    })
  }
  deck.addEventListener('scroll', paint, { passive: true })

  const audioBlocks = Array.from(deck.querySelectorAll<HTMLElement>('[data-audio-block]'))

  function setMark(playBtn: HTMLButtonElement | null, on: boolean): void {
    if (!playBtn) return
    playBtn.textContent = on ? 'Stop' : 'Play'
    playBtn.setAttribute('aria-pressed', on ? 'true' : 'false')
  }

  function stopSound(): void {
    for (const block of audioBlocks) {
      const sound = block.querySelector<HTMLAudioElement>('[data-audio-el]')
      const play = block.querySelector<HTMLButtonElement>('[data-audio-play]')
      const rule = block.querySelector<HTMLElement>('[data-audio-rule]')
      if (!sound || sound.paused) continue
      sound.pause()
      sound.currentTime = 0
      if (rule) rule.style.width = '0'
      setMark(play, false)
    }
  }

  for (const block of audioBlocks) {
    const sound = block.querySelector<HTMLAudioElement>('[data-audio-el]')
    const play = block.querySelector<HTMLButtonElement>('[data-audio-play]')
    const rule = block.querySelector<HTMLElement>('[data-audio-rule]')
    play?.addEventListener('click', () => {
      if (!sound) return
      if (sound.paused) {
        stopSound()
        sound.play().then(() => setMark(play, true)).catch(() => setMark(play, false))
      } else {
        sound.pause()
        sound.currentTime = 0
        if (rule) rule.style.width = '0'
        setMark(play, false)
      }
    })
    sound?.addEventListener('timeupdate', () => {
      if (!sound || !rule || reduce.matches || !sound.duration) return
      rule.style.width = `${((100 * sound.currentTime) / sound.duration).toFixed(1)}%`
    })
    sound?.addEventListener('ended', () => {
      if (!sound) return
      sound.currentTime = 0
      if (rule) rule.style.width = '0'
      setMark(play, false)
    })
  }

  for (const image of document.querySelectorAll('img')) {
    if (image.decode) image.decode().catch(() => undefined)
  }

  hydrateCountdowns(deck)
  observeFit(deck, window)

  const start = location.hash.slice(1)
  if (start && document.getElementById(start)) go(start, 'load')
  else {
    history.replaceState(null, '', '#cover')
    paint()
    isolate()
  }
}

function must(selector: string): HTMLElement {
  const node = document.querySelector(selector)
  if (!(node instanceof HTMLElement)) throw new Error(`missing ${selector}`)
  return node
}
