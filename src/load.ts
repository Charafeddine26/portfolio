import { folioOf, parsePage, type Page } from './pages.ts'

const files = import.meta.glob('../content/vol-iv/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

export function loadPages(): Page[] {
  const pages = Object.entries(files)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, raw]) => parsePage(String(raw), path))
  pages.forEach((page, index) => {
    page.folio = folioOf(index)
  })
  return pages
}
