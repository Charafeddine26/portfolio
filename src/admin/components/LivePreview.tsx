import { Monitor, Laptop, Smartphone, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { observeFit } from '../../fit.ts'
import type { Page } from '../../pages.ts'
import { renderPage } from '../../render.ts'
import { api } from '../api.ts'

type ViewportKey = 'desktop' | 'laptop' | 'mobile'

const VIEWPORTS: Record<ViewportKey, { label: string; width: number; height: number }> = {
  desktop: { label: 'Desktop', width: 1440, height: 900 },
  laptop: { label: 'Laptop', width: 1280, height: 800 },
  mobile: { label: 'Mobile', width: 390, height: 844 },
}

interface LivePreviewProps {
  issue: string
  page: Page
  allPages: Page[]
  pageIndex: number
}

export function LivePreview({ issue, page, allPages, pageIndex }: LivePreviewProps) {
  const [vp, setVp] = useState<ViewportKey>('desktop')
  const [overflowPx, setOverflowPx] = useState(0)
  const [containerWidth, setContainerWidth] = useState(420)
  const wrapRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [ready, setReady] = useState(false)

  const spec = VIEWPORTS[vp]
  const scale = Math.min(1, Math.max(0.18, (containerWidth - 24) / spec.width))

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width
      if (w) setContainerWidth(w)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    const frame = iframeRef.current
    if (!frame || !ready) return
    const doc = frame.contentDocument
    if (!doc) return
    const deck = doc.getElementById('preview-deck')
    if (!deck) return
    let stopFit: (() => void) | undefined
    try {
      const rendered = renderPage(page, allPages, pageIndex, {
        issue,
        resolveMedia: (name) => api.mediaUrl(issue, name),
      })
      deck.replaceChildren(rendered)
      const win = frame.contentWindow ?? window
      stopFit = observeFit(deck, win)
      requestAnimationFrame(() => {
        const body = rendered.querySelector<HTMLElement>(':scope > .sheet > .sheet-body')
        const target = body ?? rendered
        const diff = target.scrollHeight - target.clientHeight
        setOverflowPx(diff > 4 ? Math.round(diff) : 0)
      })
    } catch {
      /* ignore transient render errors while typing */
    }
    return () => {
      stopFit?.()
    }
  }, [issue, page, allPages, pageIndex, ready, vp])

  const srcDoc = `<!doctype html>
<html lang="en" data-nav="edge" data-way="none">
<head>
  <meta charset="utf-8" />
  <link rel="stylesheet" href="/src/magazine.css" />
  <style>
    html, body { margin: 0; padding: 0; overflow: hidden; background: #fff6e4; }
    .preview-deck { width: 100vw; height: 100vh; overflow: hidden; display: block; }
    .preview-deck > .spread { width: 100vw; height: 100vh; }
  </style>
</head>
<body>
  <div id="preview-deck" class="deck preview-deck"></div>
</body>
</html>`

  return (
    <aside className="preview-pane" aria-label="Live sheet preview">
      <div className="preview-toolbar">
        <span className="admin-kicker">Live sheet preview</span>
        <div className="vp-switch" role="group" aria-label="Preview viewport">
          <button
            type="button"
            className={vp === 'desktop' ? 'is-active' : undefined}
            onClick={() => setVp('desktop')}
            title="Desktop (1440×900)"
          >
            <Monitor size={14} />
          </button>
          <button
            type="button"
            className={vp === 'laptop' ? 'is-active' : undefined}
            onClick={() => setVp('laptop')}
            title="Laptop (1280×800)"
          >
            <Laptop size={14} />
          </button>
          <button
            type="button"
            className={vp === 'mobile' ? 'is-active' : undefined}
            onClick={() => setVp('mobile')}
            title="Mobile (390×844)"
          >
            <Smartphone size={14} />
          </button>
        </div>
      </div>

      <div className="preview-stage" ref={wrapRef}>
        <div
          className="preview-frame-box"
          style={{
            width: Math.round(spec.width * scale),
            height: Math.round(spec.height * scale),
          }}
        >
          <iframe
            ref={iframeRef}
            title="Live sheet preview"
            srcDoc={srcDoc}
            onLoad={() => setReady(true)}
            style={{
              width: spec.width,
              height: spec.height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              border: 0,
            }}
          />
        </div>
      </div>

      <div className={`preview-status ${overflowPx > 0 ? 'is-warn' : 'is-ok'}`}>
        {overflowPx > 0 ? (
          <>
            <AlertCircle size={14} />
            <span>Overflows {VIEWPORTS[vp].label} sheet by ~{overflowPx}px — trim text or split to next sheet.</span>
          </>
        ) : (
          <>
            <CheckCircle2 size={14} />
            <span>Fits cleanly inside {spec.width}×{spec.height}px sheet.</span>
          </>
        )}
      </div>
    </aside>
  )
}
