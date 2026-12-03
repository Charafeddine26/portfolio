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
  it('loads twenty-four pages that pass the neighbour rule and stack continuations', () => {
    const pages = loadPages()
    expect(pages).toHaveLength(24)
    expect(pages.map((page) => page.id)).toContain('journal')
    expect(pages.map((page) => page.id)).not.toContain('contents')
    expect(neighbourError(pages)).toBeNull()
    const journal = groupPieces(pages).find((group) => group.key === 'journal')
    expect(journal?.pieces).toHaveLength(2)
    expect(journal?.pieces[0]?.pages).toHaveLength(3)
    const year = groupPieces(pages).find((group) => group.key === 'year')
    expect(year?.pieces).toHaveLength(2)
    expect(year?.pieces[0]?.pages).toHaveLength(6)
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
