import { describe, expect, it } from 'vitest'
import { loadPages } from './load.ts'
import { folioOf, groupPieces, neighbourError, parsePage } from './pages.ts'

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
})
