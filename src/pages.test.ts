import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createEmptyBlock } from './blocks.ts'
import { normalizeDoc, serializeDoc, validateDocs, verifyWrite } from './content-io.ts'
import { loadPages } from './load.ts'
import { folioOf, groupPieces, neighbourError, parsePage } from './pages.ts'
import { computeMediaUsage, duplicateDoc, isAllowedPressRequest, sanitizeMediaName } from '../press-desk.ts'

describe('folio', () => {
  it('keeps 02 for the uncut sheet', () => {
    expect(folioOf(0)).toBe('01')
    expect(folioOf(1)).toBe('03')
    expect(folioOf(9)).toBe('11')
    expect(folioOf(23)).toBe('25')
  })
})

describe('neighbours', () => {
  it('allows two paper sheets only inside one continued piece', () => {
    expect(neighbourError([
      { id: 'a', ground: 'paper', continues: false },
      { id: 'b', ground: 'paper', continues: true },
    ])).toBeNull()
    expect(neighbourError([
      { id: 'a', ground: 'green', continues: false },
      { id: 'b', ground: 'green', continues: false },
    ])).toMatch(/share a green/)
  })
})

describe('the issue', () => {
  it('loads the issue, keeps neighbouring grounds legal, and stacks continuations', () => {
    const pages = loadPages()
    expect(pages[0]?.id).toBe('cover')
    expect(pages.map((page) => page.id)).not.toContain('contents')
    expect(neighbourError(pages)).toBeNull()
    for (const group of groupPieces(pages)) {
      for (const piece of group.pieces) {
        const [first, ...rest] = piece.pages
        expect(pages[first]?.continues).toBe(false)
        for (const index of rest) {
          const page = pages[index]
          expect(page?.continues === true || page?.label === 'Continued').toBe(true)
        }
      }
    }
  })
})

describe('parse', () => {
  it('reads a continued reading page', () => {
    const page = parsePage(`---
id: journal-2
kind: reading
section: journal
label: Continued
ground: paper
ink: ink
continues: true
title: The long version
---

Tuesday.

@ from
`)
    expect(page.continues).toBe(true)
    expect(page.prose).toEqual(['Tuesday.'])
    expect(page.margins).toEqual(['from'])
  })

  it('converts all issue sheets to composable blocks and round-trips v2 YAML cleanly', () => {
    const pages = loadPages()
    expect(pages.length).toBeGreaterThan(0)
    for (const page of pages) {
      expect(page.blocks.length).toBeGreaterThan(0)
      const check = verifyWrite(page)
      expect(check.problems).toEqual([])
      const reparsed = parsePage(check.raw)
      expect(reparsed.format).toBe(2)
      expect(reparsed.word).toBe(normalizeDoc(page).word)
      expect(reparsed.blocks).toEqual(normalizeDoc(page).blocks)
    }
  })

  it('round-trips the per-page foot word field and preserves expected issue words', () => {
    const pages = loadPages()
    const byId = new Map(pages.map((p) => [p.id, p]))
    const expected: Record<string, string> = {
      book: 'Saturn',
      film: 'Ran',
      painting: 'Ice',
      record: 'Wind',
      'meme-arena': 'Meme',
      'club-archive': 'Club',
      atspoll: 'atspoll',
      'raise-llm-client': 'Raise',
      colophon: 'Uncut',
    }
    for (const [id, word] of Object.entries(expected)) {
      const page = byId.get(id)
      expect(page?.word).toBe(word)
      const check = verifyWrite(page!)
      expect(check.problems).toEqual([])
      expect(parsePage(check.raw).word).toBe(word)
    }
    expect(byId.get('top-ten-films')?.albums).toHaveLength(5)
    expect(byId.get('top-ten-films-2')?.albums).toHaveLength(5)
    expect(byId.get('top-ten-films-2')?.continues).toBe(true)

    const edited = structuredClone(byId.get('book')!)
    edited.word = 'Coast'
    const editedCheck = verifyWrite(edited)
    expect(editedCheck.problems).toEqual([])
    expect(parsePage(editedCheck.raw).word).toBe('Coast')

    edited.word = ''
    const clearedCheck = verifyWrite(edited)
    expect(clearedCheck.problems).toEqual([])
    expect(parsePage(clearedCheck.raw).word).toBe('')
  })

  it('round-trips a ranked-list with uploaded album cover images and a split block', () => {
    const base = parsePage(`---
id: test-list
kind: report
form: year-list
section: year
label: Test list
ground: yellow
ink: ink
title: Top albums
---
`)
    const list = createEmptyBlock('ranked-list')
    if (list.type === 'ranked-list') {
      list.items[0] = { rank: 1, title: 'CHROMAKOPIA', creator: 'Tyler, the Creator', year: '2024', note: 'Great', image: 'chromakopia.jpg', alt: 'Cover' }
    }
    const split = createEmptyBlock('split')
    base.blocks = [list, split]
    const raw = serializeDoc(base)
    const parsed = parsePage(raw)
    expect(parsed.format).toBe(2)
    expect(parsed.albums[0]?.image).toBe('chromakopia.jpg')
    expect(parsed.blocks[1]?.type).toBe('split')
  })
})

describe('press desk helpers', () => {
  it('sanitizes and deduplicates uploaded media filenames', () => {
    const existing = new Set(['tyler-chromakopia-2024.jpg'])
    expect(sanitizeMediaName('Tyler - CHROMAKOPIA (2024).JPG')).toBe('tyler-chromakopia-2024.jpg')
    expect(sanitizeMediaName('Tyler - CHROMAKOPIA (2024).JPG', existing)).toBe('tyler-chromakopia-2024-2.jpg')
  })

  it('computes media usage across sheets', () => {
    const usage = computeMediaUsage(
      [{ file: '10-painting.md', raw: 'image: ice.jpg' }],
      ['ice.jpg', 'unused.png'],
    )
    expect(usage['ice.jpg']).toEqual(['10-painting.md'])
    expect(usage['unused.png']).toEqual([])
  })

  it('rejects non-loopback Host/Origin and non-JSON POST requests', () => {
    expect(isAllowedPressRequest({ method: 'GET', headers: { host: 'localhost:5173' } })).toBe(true)
    expect(isAllowedPressRequest({ method: 'GET', headers: { host: '127.0.0.1:5173' } })).toBe(true)
    expect(isAllowedPressRequest({ method: 'GET', headers: { host: '[::1]:5173' } })).toBe(true)
    expect(isAllowedPressRequest({ method: 'GET', headers: { host: 'localhost' } })).toBe(true)
    expect(
      isAllowedPressRequest({
        method: 'POST',
        headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'application/json' },
      }),
    ).toBe(true)
    expect(
      isAllowedPressRequest({
        method: 'POST',
        headers: {
          host: '[::1]:5173',
          origin: 'http://[::1]:5173',
          'content-type': 'application/json; charset=utf-8',
        },
      }),
    ).toBe(true)

    expect(isAllowedPressRequest({ method: 'GET', headers: {} })).toBe(false)
    expect(isAllowedPressRequest({ method: 'GET', headers: { host: 'localhost.evil.example' } })).toBe(false)
    expect(isAllowedPressRequest({ method: 'GET', headers: { host: 'localhost.evil.example:5173' } })).toBe(false)
    expect(isAllowedPressRequest({ method: 'GET', headers: { host: 'evil@localhost:5173' } })).toBe(false)
    expect(
      isAllowedPressRequest({
        method: 'POST',
        headers: { host: 'localhost:5173', origin: 'null', 'content-type': 'application/json' },
      }),
    ).toBe(false)
    expect(
      isAllowedPressRequest({
        method: 'POST',
        headers: { host: 'localhost:5173', origin: 'http://localhost.evil.example', 'content-type': 'application/json' },
      }),
    ).toBe(false)
    expect(
      isAllowedPressRequest({
        method: 'POST',
        headers: { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'text/plain' },
      }),
    ).toBe(false)
    expect(
      isAllowedPressRequest({
        method: 'POST',
        headers: { host: 'localhost:5173', origin: 'http://localhost:5173' },
      }),
    ).toBe(false)
  })

  it('duplicates every sheet of the live issue without ground conflicts', () => {
    const dir = path.join(process.cwd(), 'content', 'vol-iv')
    const docs = fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.md'))
      .sort()
      .map((file) => ({ file, raw: fs.readFileSync(path.join(dir, file), 'utf8') }))
    expect(docs.length).toBeGreaterThan(0)

    const taken = new Set(docs.map((doc) => parsePage(doc.raw, doc.file).id))

    for (let at = 0; at < docs.length; at++) {
      const original = docs[at]!
      const copyRaw = duplicateDoc(original.raw, taken, docs[at + 1]?.raw)
      const next = [...docs]
      next.splice(at + 1, 0, { file: '99-copy.md', raw: copyRaw })
      const validation = validateDocs(next)
      expect(validation.issue, original.file).toBeNull()
      expect(Object.values(validation.files).every((err) => err === null), original.file).toBe(true)

      const origPage = parsePage(original.raw, original.file)
      const nextPage = docs[at + 1] ? parsePage(docs[at + 1]!.raw, docs[at + 1]!.file) : undefined
      const copyPage = parsePage(copyRaw, '99-copy.md')
      const sameGroundAllowed =
        neighbourError([
          origPage,
          { id: copyPage.id, ground: origPage.ground, continues: origPage.continues },
          ...(nextPage ? [nextPage] : []),
        ]) === null
      if (sameGroundAllowed) {
        expect(copyPage.ground, original.file).toBe(origPage.ground)
        expect(copyPage.ink, original.file).toBe(origPage.ink)
      }
      const expectedInk = copyPage.ground === 'red' || copyPage.ground === 'blue' || copyPage.ground === 'ink' ? 'cream' : 'ink'
      expect(copyPage.ink, original.file).toBe(expectedInk)
    }
  })

  it('preserves explicit dropCap: false on save and omits it when unset', () => {
    const base = parsePage(`---
id: drop-cap-test
kind: reading
section: journal
label: Test
ground: paper
ink: ink
title: Drop cap test
---

First paragraph.
`)
    const prose = base.blocks[0]
    expect(prose?.type).toBe('prose')
    if (prose?.type !== 'prose') return

    prose.dropCap = false
    const falseCheck = verifyWrite(base)
    expect(falseCheck.problems).toEqual([])
    const reparsedFalse = parsePage(falseCheck.raw)
    expect(reparsedFalse.blocks[0]?.type === 'prose' && reparsedFalse.blocks[0].dropCap).toBe(false)

    delete prose.dropCap
    const unsetCheck = verifyWrite(base)
    expect(unsetCheck.problems).toEqual([])
    expect(unsetCheck.raw).not.toContain('dropCap')
    const reparsedUnset = parsePage(unsetCheck.raw)
    expect(reparsedUnset.blocks[0]?.type === 'prose' && reparsedUnset.blocks[0].dropCap).toBeUndefined()
  })
})
