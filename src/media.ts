const media = import.meta.glob('../content/*/media/*', {
  eager: true,
  query: '?url',
  import: 'default',
})

export type MediaResolver = (name: string) => string

export function mediaUrl(name: string, issue = 'vol-iv'): string {
  if (!name) return ''
  const exact = Object.entries(media).find(([path]) => path.endsWith(`/${issue}/media/${name}`))
  if (exact) return String(exact[1])
  const hit = Object.entries(media).find(([path]) => path.endsWith(`/${name}`))
  if (!hit) throw new Error(`missing media ${name}`)
  return String(hit[1])
}

if (import.meta.hot) {
  import.meta.hot.accept()
}
