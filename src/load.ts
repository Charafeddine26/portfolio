import { folioOf, parsePage, type Page } from './pages.ts'
import issuesConfig from '../content/issues.json'

const files = import.meta.glob('../content/*/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
})

export function activeIssueSlug(): string {
  return issuesConfig.active || 'vol-iv'
}

export function loadPages(issue = activeIssueSlug()): Page[] {
  const prefix = `../content/${issue}/`
  const pages = Object.entries(files)
    .filter(([path]) => path.startsWith(prefix))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([path, raw]) => parsePage(String(raw), path))
  pages.forEach((page, index) => {
    page.folio = folioOf(index)
  })
  return pages
}
