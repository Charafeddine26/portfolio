import { folioOf, parsePage, type Page } from './pages.ts'

const files = import.meta.glob('../content/vol-iv/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

const media = import.meta.glob('../content/vol-iv/media/*', {
  eager: true,
  query: '?url',
  import: 'default',
})

export function mediaUrl(name: string): string {
  const hit = Object.entries(media).find(([path]) => path.endsWith(`/${name}`))
  if (!hit) throw new Error(`missing media ${name}`)
  return String(hit[1])
}

export function loadPages(): Page[] {
  const pages = Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, raw]) => parsePage(String(raw), path))
  pages.forEach((page, index) => {
    page.folio = folioOf(index)
  })
  return pages
}
