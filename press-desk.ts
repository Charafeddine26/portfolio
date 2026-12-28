import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { FILE_NAME, SLUG, serializeDoc, validateDocs, type RawDoc } from './src/content-io.ts'
import { neighbourError, parsePage, type Ground, type InkName } from './src/pages.ts'
import { GROUNDS } from './src/schema.ts'
import { SHEET_PRESETS } from './src/blocks.ts'

/**
 * The press desk: a dev-only API behind /admin that reads and writes
 * content/<issue> the way the magazine reads it. Markdown stays the source
 * of truth; this only makes writing it friendlier. It never runs in a build.
 */

const API = '/api/press/'
const MEDIA_EXT = /\.(?:jpg|jpeg|png|webp|gif|m4a|mp3|wav|ogg)$/i
const IMAGE_EXT = /\.(?:jpg|jpeg|png|webp|gif)$/i
const BODY_LIMIT = 30 * 1024 * 1024

export interface IssueMeta {
  slug: string
  title: string
  date: string
}

export interface IssuesManifest {
  active: string
  issues: IssueMeta[]
}

export function pressDesk(): Plugin {
  let root = process.cwd()
  return {
    name: 'press-desk',
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://press')
        if (url.pathname === '/admin') {
          req.url = '/admin.html'
          return next()
        }
        if (!url.pathname.startsWith(API)) return next()
        if (!isLoopback(req) || !isAllowedPressRequest(req)) {
          send(res, 403, { error: 'The press desk only runs on this machine.' })
          return
        }
        void serve(root, url.pathname.slice(API.length), req, res).catch((error) => {
          send(res, 400, { error: text(error) })
        })
      })
    },
  }
}

export function sanitizeMediaName(rawName: string, existing: Set<string> = new Set()): string {
  const base = path.basename(rawName).trim().toLowerCase()
  const extMatch = MEDIA_EXT.exec(base)
  if (!extMatch) {
    throw new Error('Unsupported file type. Use jpg, png, webp, gif, m4a, mp3, wav, or ogg.')
  }
  const ext = extMatch[0].toLowerCase()
  const stemRaw = base.slice(0, base.length - ext.length)
  const stem = stemRaw
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'media'
  let candidate = `${stem}${ext}`
  for (let n = 2; existing.has(candidate); n++) {
    candidate = `${stem}-${n}${ext}`
  }
  return candidate
}

export function computeMediaUsage(docs: RawDoc[], mediaFiles: string[]): Record<string, string[]> {
  const usage: Record<string, string[]> = {}
  for (const m of mediaFiles) usage[m] = []
  for (const doc of docs) {
    for (const m of mediaFiles) {
      if (doc.raw.includes(m)) {
        usage[m]!.push(doc.file)
      }
    }
  }
  return usage
}

function readManifest(root: string): IssuesManifest {
  const file = path.join(root, 'content', 'issues.json')
  if (!fs.existsSync(file)) {
    return {
      active: 'vol-iv',
      issues: [{ slug: 'vol-iv', title: 'Volume IV', date: 'December 2026' }],
    }
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')) as IssuesManifest
}

function writeManifest(root: string, manifest: IssuesManifest): void {
  const file = path.join(root, 'content', 'issues.json')
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}

async function serve(root: string, route: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (route === 'issues' && req.method === 'GET') {
    send(res, 200, readManifest(root))
    return
  }

  if (route === 'issues/create' && req.method === 'POST') {
    const body = await readBody(req)
    const slug = needSlug(body.slug)
    const title = String(body.title ?? '').trim() || slug
    const date = String(body.date ?? '').trim() || new Date().toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
    const manifest = readManifest(root)
    if (manifest.issues.some((i) => i.slug === slug)) {
      throw new Error(`Issue “${slug}” already exists.`)
    }
    const dir = path.join(root, 'content', slug)
    const mediaDir = path.join(dir, 'media')
    fs.mkdirSync(mediaDir, { recursive: true })
    const now = new Date()
    const fullDate = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    const year = String(now.getFullYear())
    const coverPreset = SHEET_PRESETS.find((p) => p.key === 'cover')!
    const colophonPreset = SHEET_PRESETS.find((p) => p.key === 'colophon')!

    const coverRaw = serializeDoc({
      id: 'cover',
      kind: coverPreset.kind,
      form: coverPreset.form,
      section: coverPreset.section,
      label: 'Cover',
      ground: 'red',
      ink: 'cream',
      continues: false,
      title: 'Cover',
      word: 'Uncut',
      folio: '01',
      format: 2,
      layout: 'poster',
      fields: { press: `Uncut · ${title} · ${date}` },
      blocks: coverPreset.createBlocks('Uncut', fullDate, year),
      prose: [],
      margins: [],
      facts: [],
      albums: [],
      transcript: '',
    })

    const colophonRaw = serializeDoc({
      id: 'colophon',
      kind: colophonPreset.kind,
      form: colophonPreset.form,
      section: colophonPreset.section,
      label: 'Colophon',
      ground: 'paper',
      ink: 'ink',
      continues: false,
      title: 'Colophon',
      word: 'Uncut',
      folio: '03',
      format: 2,
      layout: 'sheet',
      fields: {},
      blocks: colophonPreset.createBlocks('Colophon', fullDate, year),
      prose: [],
      margins: [],
      facts: [],
      albums: [],
      transcript: '',
    })

    fs.writeFileSync(path.join(dir, '01-cover.md'), coverRaw)
    fs.writeFileSync(path.join(dir, '02-colophon.md'), colophonRaw)
    manifest.issues.push({ slug, title, date })
    writeManifest(root, manifest)
    send(res, 200, manifest)
    return
  }

  if (route === 'issues/activate' && req.method === 'POST') {
    const body = await readBody(req)
    const slug = needSlug(body.slug)
    const manifest = readManifest(root)
    if (!manifest.issues.some((i) => i.slug === slug)) {
      throw new Error(`Issue “${slug}” does not exist.`)
    }
    manifest.active = slug
    writeManifest(root, manifest)
    send(res, 200, manifest)
    return
  }

  // Per-issue routes: <issue>/<action> or legacy <action> defaulting to active issue
  const parts = route.split('/')
  const manifest = readManifest(root)
  const knownIssues = new Set(manifest.issues.map((i) => i.slug))
  let issue = manifest.active || 'vol-iv'
  let action = route
  if (parts.length >= 2 && knownIssues.has(parts[0]!)) {
    issue = parts[0]!
    action = parts.slice(1).join('/')
  }

  const sheets = path.join(root, 'content', issue)
  const media = path.join(sheets, 'media')

  if (action.startsWith('media/') && req.method === 'GET') {
    serveMedia(media, decodeURIComponent(action.slice('media/'.length)), res)
    return
  }

  const statePayload = () => {
    const docs = readDocs(sheets)
    const mediaList = readMedia(media)
    return { docs, media: mediaList, usage: computeMediaUsage(docs, mediaList) }
  }

  if (action === 'state' && req.method === 'GET') {
    send(res, 200, statePayload())
    return
  }
  if (req.method !== 'POST') throw new Error(`the press desk has no ${req.method} ${route}`)

  const body = await readBody(req)

  if (action === 'save') {
    const file = needName(body.file)
    if (!FILE_NAME.test(file)) throw new Error(`“${file}” is not a name the issue can read.`)
    const raw = String(body.raw ?? '')
    const docs = readDocs(sheets)
    if (!docs.some((doc) => doc.file === file)) throw new Error(`“${file}” is not in the issue.`)
    const next = docs.map((doc) => (doc.file === file ? { file, raw } : doc))
    assertIssue(next)
    fs.writeFileSync(path.join(sheets, file), raw)
    send(res, 200, statePayload())
    return
  }

  if (action === 'create') {
    const slug = needSlug(body.slug)
    const raw = String(body.raw ?? '')
    const docs = readDocs(sheets)
    const names = docs.map((doc) => doc.file)
    const after = body.after ? needName(body.after) : null
    let index = names.length
    if (after) {
      const at = names.indexOf(after)
      if (at < 0) throw new Error(`“${after}” is not in the issue.`)
      index = at + 1
    }
    const taken = new Set(names.map(slugOf))
    let unique = slug
    for (let n = 2; taken.has(unique); n++) unique = `${slug}-${n}`
    const file = `${pad(index + 1)}-${unique}.md`
    const next = [...docs]
    next.splice(index, 0, { file, raw })
    assertIssue(next)
    writeAt(sheets, index, unique, raw)
    send(res, 200, statePayload())
    return
  }

  if (action === 'delete') {
    const file = needName(body.file)
    const docs = readDocs(sheets)
    const names = docs.map((doc) => doc.file)
    if (!names.includes(file)) throw new Error(`“${file}” is not in the issue.`)
    assertIssue(docs.filter((doc) => doc.file !== file))
    fs.rmSync(path.join(sheets, file))
    renumber(sheets, names.filter((name) => name !== file))
    send(res, 200, statePayload())
    return
  }

  if (action === 'move') {
    const file = needName(body.file)
    const dir = Number(body.dir) === -1 ? -1 : 1
    const docs = readDocs(sheets)
    const names = docs.map((doc) => doc.file)
    const at = names.indexOf(file)
    if (at < 0) throw new Error(`“${file}” is not in the issue.`)
    const to = at + dir
    if (to < 0 || to >= names.length) {
      send(res, 200, statePayload())
      return
    }
    const order = [...names]
    order[at] = names[to]!
    order[to] = file
    assertIssue(order.map((name) => docs.find((doc) => doc.file === name)!))
    renumber(sheets, order)
    send(res, 200, statePayload())
    return
  }

  if (action === 'reorder') {
    const order = Array.isArray(body.order) ? body.order.map((v) => needName(v)) : []
    const docs = readDocs(sheets)
    if (order.length !== docs.length) throw new Error('Reorder list does not match the sheets in the issue.')
    const docMap = new Map(docs.map((d) => [d.file, d]))
    const reordered = order.map((name) => {
      const found = docMap.get(name)
      if (!found) throw new Error(`“${name}” is not in the issue.`)
      return found
    })
    assertIssue(reordered)
    renumber(sheets, order)
    send(res, 200, statePayload())
    return
  }

  if (action === 'duplicate') {
    const file = needName(body.file)
    const docs = readDocs(sheets)
    const at = docs.findIndex((doc) => doc.file === file)
    if (at < 0) throw new Error(`“${file}” is not in the issue.`)
    const copy = duplicateDoc(docs[at]!.raw, new Set(docs.map((doc) => idOf(doc.raw))), docs[at + 1]?.raw)
    const taken = new Set(docs.map((doc) => slugOf(doc.file)))
    let unique = `${slugOf(file)}-copy`
    for (let n = 2; taken.has(unique); n++) unique = `${slugOf(file)}-copy-${n}`
    const next = [...docs]
    next.splice(at + 1, 0, { file: `${pad(at + 2)}-${unique}.md`, raw: copy })
    assertIssue(next)
    writeAt(sheets, at + 1, unique, copy)
    send(res, 200, statePayload())
    return
  }

  if (action === 'upload') {
    fs.mkdirSync(media, { recursive: true })
    const existing = new Set(readMedia(media))
    const savedName = sanitizeMediaName(String(body.name ?? ''), existing)
    const data = String(body.data ?? '')
    if (!data) throw new Error('No file came through.')
    const bytes = Buffer.from(data, 'base64')
    if (bytes.length > 20 * 1024 * 1024) throw new Error('That file is over 20 MB.')
    fs.writeFileSync(path.join(media, savedName), bytes)
    send(res, 200, { ...statePayload(), savedName })
    return
  }

  if (action === 'media/delete') {
    const name = path.basename(String(body.name ?? ''))
    if (!name || !MEDIA_EXT.test(name)) throw new Error('Invalid media filename.')
    const target = path.join(media, name)
    if (!fs.existsSync(target)) throw new Error(`“${name}” is not in the media folder.`)
    const docs = readDocs(sheets)
    const usedBy = docs.filter((d) => d.raw.includes(name)).map((d) => d.file)
    if (usedBy.length > 0 && body.force !== true) {
      throw new Error(`“${name}” is still used by ${usedBy.join(', ')}.`)
    }
    fs.rmSync(target)
    send(res, 200, statePayload())
    return
  }

  throw new Error(`the press desk has no ${route}`)
}

/** Every sheet must read on its own and as one issue before anything is written. */
function assertIssue(docs: RawDoc[]): void {
  const check = validateDocs(docs)
  for (const [file, problem] of Object.entries(check.files)) {
    if (problem) throw new Error(`${file}: ${problem}`)
  }
  if (check.issue) throw new Error(check.issue)
}

function readDocs(sheets: string): RawDoc[] {
  if (!fs.existsSync(sheets)) return []
  return fs
    .readdirSync(sheets)
    .filter((name) => name.endsWith('.md'))
    .sort()
    .map((file) => ({ file, raw: fs.readFileSync(path.join(sheets, file), 'utf8') }))
}

function readMedia(media: string): string[] {
  if (!fs.existsSync(media)) return []
  return fs
    .readdirSync(media, { withFileTypes: true })
    .filter((entry) => entry.isFile() && MEDIA_EXT.test(entry.name))
    .map((entry) => entry.name)
    .sort()
}

/** Put a new sheet at `index` in the order, and renumber the rest around it. */
function writeAt(sheets: string, index: number, slug: string, raw: string): void {
  const existing = fs
    .readdirSync(sheets)
    .filter((name) => name.endsWith('.md'))
    .sort()
  existing.forEach((name, i) => fs.renameSync(path.join(sheets, name), path.join(sheets, temp(i))))
  let next = 0
  for (let slot = 0; slot <= existing.length; slot++) {
    if (slot === index) {
      fs.writeFileSync(path.join(sheets, `${pad(slot + 1)}-${slug}.md`), raw)
      continue
    }
    const name = existing[next]!
    fs.renameSync(path.join(sheets, temp(next)), path.join(sheets, `${pad(slot + 1)}-${slugOf(name)}.md`))
    next++
  }
}

/** Rename every sheet so the numbers run 01..n in the order given. */
function renumber(sheets: string, ordered: string[]): void {
  ordered.forEach((name, i) => fs.renameSync(path.join(sheets, name), path.join(sheets, temp(i))))
  ordered.forEach((name, i) => fs.renameSync(path.join(sheets, temp(i)), path.join(sheets, `${pad(i + 1)}-${slugOf(name)}.md`)))
}

function temp(index: number): string {
  return `.renumber-${index}`
}

/** A copy gets its own id so two sheets never answer to the same anchor. */
export function duplicateDoc(raw: string, taken: Set<string>, nextRaw?: string): string {
  const page = parsePage(raw)
  const next = nextRaw === undefined ? undefined : parsePage(nextRaw)
  let id = `${page.id}-copy`
  for (let n = 2; taken.has(id); n++) id = `${page.id}-copy-${n}`
  let copy = replaceFrontmatterField(raw, 'id', id, true)
  const neighbours = (ground: Ground) => [
    page,
    { id, ground, continues: page.continues },
    ...(next ? [next] : []),
  ]
  if (neighbourError(neighbours(page.ground)) !== null) {
    const ground = GROUNDS.map((g) => g.value as Ground).find(
      (candidate) => candidate !== page.ground && candidate !== next?.ground && neighbourError(neighbours(candidate)) === null,
    )
    if (ground) {
      const ink: InkName = ground === 'red' || ground === 'blue' || ground === 'ink' ? 'cream' : 'ink'
      copy = replaceFrontmatterField(copy, 'ground', ground, false)
      copy = replaceFrontmatterField(copy, 'ink', ink, false)
    }
  }
  return copy
}

function replaceFrontmatterField(raw: string, key: string, value: string, required: boolean): string {
  const opener = raw.startsWith('---\r\n') ? 5 : raw.startsWith('---\n') ? 4 : -1
  if (opener < 0) throw new Error('That sheet is missing front matter.')
  const closeMatch = /\r?\n---(?:\r?\n|$)/.exec(raw.slice(opener))
  if (!closeMatch || closeMatch.index === undefined) throw new Error('That sheet has unclosed front matter.')
  const headEnd = opener + closeMatch.index
  const head = raw.slice(opener, headEnd)
  const match = new RegExp(`^([ \\t]*${key}:[ \\t]*)(.*?)([ \\t]*)(\\r?)$`, 'm').exec(head)
  if (!match || match.index === undefined) {
    if (required) throw new Error(`That sheet has no ${key} line to copy.`)
    const eol = raw.startsWith('---\r\n') ? '\r\n' : '\n'
    return `${raw.slice(0, headEnd)}${eol}${key}: ${value}${raw.slice(headEnd)}`
  }
  const lineStart = opener + match.index
  const valueStart = lineStart + match[1]!.length
  const valueEnd = lineStart + match[0].length - match[3]!.length - match[4]!.length
  return `${raw.slice(0, valueStart)}${value}${raw.slice(valueEnd)}`
}

function idOf(raw: string): string {
  const match = raw.match(/^id:[ \t]*(.*)$/m)
  return (match?.[1] ?? '').trim()
}

function slugOf(name: string): string {
  return name.replace(/^\d{2}-/, '').replace(/\.md$/, '')
}

function pad(index: number): string {
  return String(index).padStart(2, '0')
}

function needName(value: unknown): string {
  if (typeof value !== 'string' || !value) throw new Error('A sheet name is missing.')
  return path.basename(value)
}

function needSlug(value: unknown): string {
  if (typeof value !== 'string' || !SLUG.test(value)) throw new Error('That is not a usable sheet name.')
  return value
}

function serveMedia(media: string, name: string, res: ServerResponse): void {
  const file = path.basename(name)
  if (!MEDIA_EXT.test(file)) throw new Error('That is not a file the magazine prints.')
  const bytes = fs.readFileSync(path.join(media, file))
  res.statusCode = 200
  res.setHeader('content-type', typeOf(file))
  res.setHeader('cache-control', 'no-store')
  res.end(bytes)
}

function typeOf(name: string): string {
  if (IMAGE_EXT.test(name)) {
    if (name.endsWith('.png')) return 'image/png'
    if (name.endsWith('.gif')) return 'image/gif'
    if (name.endsWith('.webp')) return 'image/webp'
    return 'image/jpeg'
  }
  if (name.endsWith('.m4a')) return 'audio/mp4'
  if (name.endsWith('.mp3')) return 'audio/mpeg'
  if (name.endsWith('.wav')) return 'audio/wav'
  return 'audio/ogg'
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

function isLoopbackHost(host: string): boolean {
  if (!host || host.endsWith(':') || /[\s/@?#\\]/.test(host)) return false
  try {
    const url = new URL(`http://${host}`)
    return (
      url.username === '' &&
      url.password === '' &&
      url.pathname === '/' &&
      url.search === '' &&
      url.hash === '' &&
      LOOPBACK_HOSTS.has(url.hostname)
    )
  } catch {
    return false
  }
}

function isLoopbackOrigin(origin: string): boolean {
  if (!origin || /[\s?#\\]/.test(origin)) return false
  try {
    const url = new URL(origin)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false
    const authority = origin.slice(url.protocol.length + 2)
    if (!authority || authority.includes('/')) return false
    return (
      url.username === '' &&
      url.password === '' &&
      url.pathname === '/' &&
      url.search === '' &&
      url.hash === '' &&
      LOOPBACK_HOSTS.has(url.hostname)
    )
  } catch {
    return false
  }
}

export function isAllowedPressRequest(req: Pick<IncomingMessage, 'method' | 'headers'>): boolean {
  const host = req.headers.host
  if (typeof host !== 'string' || !isLoopbackHost(host)) return false

  if (req.headers.origin !== undefined) {
    const origin = req.headers.origin
    if (typeof origin !== 'string' || !isLoopbackOrigin(origin)) return false
  }

  if ((req.method ?? '').toUpperCase() === 'POST') {
    const contentType = req.headers['content-type']
    if (typeof contentType !== 'string') return false
    const mediaType = contentType.split(';', 1)[0]?.trim().toLowerCase()
    if (mediaType !== 'application/json') return false
  }

  return true
}

function isLoopback(req: IncomingMessage): boolean {
  const addr = req.socket.remoteAddress ?? ''
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1'
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks: Buffer[] = []
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > BODY_LIMIT) {
        reject(new Error('That is too large for the press desk.'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8')
        resolve(text ? (JSON.parse(text) as Record<string, unknown>) : {})
      } catch {
        reject(new Error('The press desk could not read that request.'))
      }
    })
    req.on('error', reject)
  })
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

function text(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
