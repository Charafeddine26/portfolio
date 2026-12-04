import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import { FILE_NAME, SLUG, validateDocs, type RawDoc } from './src/content-io.ts'

/**
 * The press desk: a dev-only API behind /admin that reads and writes
 * content/vol-iv the way the magazine reads it. Markdown stays the source
 * of truth; this only makes writing it friendlier. It never runs in a build.
 */

const API = '/api/press/'
const MEDIA_EXT = /\.(?:jpg|jpeg|png|webp|gif|m4a|mp3|wav|ogg)$/
const IMAGE_EXT = /\.(?:jpg|jpeg|png|webp|gif)$/
const BODY_LIMIT = 30 * 1024 * 1024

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
        if (!isLoopback(req)) {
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

async function serve(root: string, route: string, req: IncomingMessage, res: ServerResponse): Promise<void> {
  const sheets = path.join(root, 'content', 'vol-iv')
  const media = path.join(sheets, 'media')

  if (route.startsWith('media/')) {
    serveMedia(media, decodeURIComponent(route.slice('media/'.length)), res)
    return
  }
  if (route === 'state' && req.method === 'GET') {
    send(res, 200, { docs: readDocs(sheets), media: readMedia(media) })
    return
  }
  if (req.method !== 'POST') throw new Error(`the press desk has no ${req.method} ${route}`)

  const body = await readBody(req)

  if (route === 'save') {
    const file = needName(body.file)
    if (!FILE_NAME.test(file)) throw new Error(`“${file}” is not a name the issue can read.`)
    const raw = String(body.raw ?? '')
    const docs = readDocs(sheets)
    if (!docs.some((doc) => doc.file === file)) throw new Error(`“${file}” is not in the issue.`)
    const next = docs.map((doc) => (doc.file === file ? { file, raw } : doc))
    assertIssue(next)
    fs.writeFileSync(path.join(sheets, file), raw)
    send(res, 200, { docs: next, media: readMedia(media) })
    return
  }

  if (route === 'create') {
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
    send(res, 200, { docs: readDocs(sheets), media: readMedia(media) })
    return
  }

  if (route === 'delete') {
    const file = needName(body.file)
    const docs = readDocs(sheets)
    const names = docs.map((doc) => doc.file)
    if (!names.includes(file)) throw new Error(`“${file}” is not in the issue.`)
    assertIssue(docs.filter((doc) => doc.file !== file))
    fs.rmSync(path.join(sheets, file))
    renumber(sheets, names.filter((name) => name !== file))
    send(res, 200, { docs: readDocs(sheets), media: readMedia(media) })
    return
  }

  if (route === 'move') {
    const file = needName(body.file)
    const dir = Number(body.dir) === -1 ? -1 : 1
    const docs = readDocs(sheets)
    const names = docs.map((doc) => doc.file)
    const at = names.indexOf(file)
    if (at < 0) throw new Error(`“${file}” is not in the issue.`)
    const to = at + dir
    if (to < 0 || to >= names.length) {
      send(res, 200, { docs, media: readMedia(media) })
      return
    }
    const order = [...names]
    order[at] = names[to]!
    order[to] = file
    assertIssue(order.map((name) => docs.find((doc) => doc.file === name)!))
    renumber(sheets, order)
    send(res, 200, { docs: readDocs(sheets), media: readMedia(media) })
    return
  }

  if (route === 'duplicate') {
    const file = needName(body.file)
    const docs = readDocs(sheets)
    const at = docs.findIndex((doc) => doc.file === file)
    if (at < 0) throw new Error(`“${file}” is not in the issue.`)
    const copy = duplicate(docs[at]!.raw, new Set(docs.map((doc) => idOf(doc.raw))))
    const taken = new Set(docs.map((doc) => slugOf(doc.file)))
    let unique = `${slugOf(file)}-copy`
    for (let n = 2; taken.has(unique); n++) unique = `${slugOf(file)}-copy-${n}`
    const next = [...docs]
    next.splice(at + 1, 0, { file: `${pad(at + 2)}-${unique}.md`, raw: copy })
    assertIssue(next)
    writeAt(sheets, at + 1, unique, copy)
    send(res, 200, { docs: readDocs(sheets), media: readMedia(media) })
    return
  }

  if (route === 'upload') {
    const name = String(body.name ?? '').toLowerCase()
    if (!/^[a-z0-9][a-z0-9.-]*$/.test(name.replace(/\.[^.]+$/, '')) || !MEDIA_EXT.test(name)) {
      throw new Error('Give the file a plain lowercase name like “plate.jpg” or “wind.m4a”.')
    }
    const data = String(body.data ?? '')
    if (!data) throw new Error('No file came through.')
    const bytes = Buffer.from(data, 'base64')
    if (bytes.length > 20 * 1024 * 1024) throw new Error('That file is over 20 MB.')
    fs.writeFileSync(path.join(media, name), bytes)
    send(res, 200, { docs: readDocs(sheets), media: readMedia(media) })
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
function duplicate(raw: string, taken: Set<string>): string {
  const bom = raw.startsWith('\uFEFF') ? 1 : 0
  const openerEnd = raw.indexOf('\n', bom)
  if (openerEnd < 0 || raw.slice(bom, openerEnd).replace(/\r$/, '') !== '---') {
    throw new Error('That sheet has no front matter to copy.')
  }
  const close = /(?:^|\n)(---)(?:\r?\n|$)/g
  close.lastIndex = openerEnd + 1
  const closing = close.exec(raw)
  if (!closing) throw new Error('That sheet has no front matter to copy.')
  const headEnd = closing.index + (closing[0].startsWith('\n') ? 1 : 0)
  const head = raw.slice(0, headEnd)
  const idLine = /^([ \t]*id:[ \t]*)(.*?)([ \t]*)(\r?)$/m.exec(head)
  const base = idLine?.[2]?.trim() || 'sheet'
  let id = `${base}-copy`
  for (let n = 2; taken.has(id); n++) id = `${base}-copy-${n}`
  if (!idLine || idLine.index === undefined) throw new Error('That sheet has no id line to copy.')
  const lineStart = idLine.index
  const valueStart = lineStart + idLine[1].length
  const valueEnd = lineStart + idLine[0].length - idLine[3].length - idLine[4].length
  return `${raw.slice(0, valueStart)}${id}${raw.slice(valueEnd)}`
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
