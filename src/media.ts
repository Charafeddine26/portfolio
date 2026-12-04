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
