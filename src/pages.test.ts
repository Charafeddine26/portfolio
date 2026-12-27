import { describe, expect, it } from 'vitest'
import { createEmptyBlock } from './blocks.ts'
import { normalizeDoc, serializeDoc, verifyWrite } from './content-io.ts'
import { loadPages } from './load.ts'
import { folioOf, groupPieces, neighbourError, parsePage } from './pages.ts'
import { computeMediaUsage, sanitizeMediaName } from '../press-desk.ts'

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

  it('converts all 25 issue sheets to composable blocks and round-trips v2 YAML cleanly', () => {
    const pages = loadPages()
    expect(pages.length).toBe(25)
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
      year: '2024',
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
})
