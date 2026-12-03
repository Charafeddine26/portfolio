import './magazine.css'
import { startMagazine } from './engine.ts'
import { loadPages } from './load.ts'
import { neighbourError } from './pages.ts'
import { renderIssue } from './render.ts'

const pages = loadPages()
const problem = neighbourError(pages)
if (problem) throw new Error(problem)

const deck = document.querySelector('#deck')
if (!(deck instanceof HTMLElement)) throw new Error('missing deck')
renderIssue(deck, pages)
startMagazine(deck, pages)
