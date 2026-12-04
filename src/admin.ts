import { GROUNDS, INKS, SECTIONS, SHAPES, newSheetFields, shapeOf, shapeByKey, slugify } from './schema.ts'
import { parsePage } from './pages.ts'

interface RawDoc { file: string; raw: string }
interface State { docs: RawDoc[]; media: string[] }
interface ParsedDoc { fields: Record<string, string>; body: string }

const $ = <T extends HTMLElement>(selector: string): T => {
  const found = document.querySelector<T>(selector)
  if (!found) throw new Error(`Missing admin element ${selector}`)
  return found
}

const state: State = { docs: [], media: [] }
const list = $('#sheet-list')
const form = $('#sheet-form')
const metaFields = $('#meta-fields')
const shapeFields = $('#shape-fields')
const extraFields = $('#extra-fields')
const bodyText = $('#body-text') as HTMLTextAreaElement
const status = $('#editor-message')
const saveState = $('#save-state')
const newDialog = $('#new-dialog') as HTMLDialogElement
const newForm = $('#new-form') as HTMLFormElement
let selected: string | null = null
let draft: ParsedDoc | null = null
let dirty = false

function parseRaw(raw: string): ParsedDoc {
  const text = raw.replace(/^\uFEFF/, '')
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (!match) throw new Error('This sheet has unreadable front matter.')
  const fields: Record<string, string> = {}
  for (const line of (match[1] ?? '').split(/\r?\n/)) {
    const cut = line.indexOf(':')
    if (cut > -1) fields[line.slice(0, cut).trim()] = line.slice(cut + 1).trim()
  }
  return { fields, body: text.slice(match[0].length) }
}

function makeRaw(value: ParsedDoc): string {
  const head = Object.entries(value.fields).map(([key, text]) => `${key}: ${text.replace(/\s*\n\s*/g, ' ').trim()}`).join('\n')
  return `---\n${head}\n---\n${value.body}`
}

async function request<T>(route: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/press/${route}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const result = await response.json() as T & { error?: string }
  if (!response.ok) throw new Error(result.error ?? `The press desk returned ${response.status}.`)
  return result
}

function escapeText(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char)
}

function setDirty(): void {
  dirty = true
  saveState.textContent = 'Unsaved changes'
  saveState.dataset.state = 'dirty'
}

function paintList(): void {
  list.replaceChildren()
  state.docs.forEach((doc, index) => {
    let title = doc.file
    let label = ''
    try { const page = parsePage(doc.raw, doc.file); title = page.title; label = page.label } catch { /* the server reports invalid source on load */ }
    const item = document.createElement('li')
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'sheet-choice'
    button.setAttribute('aria-current', doc.file === selected ? 'page' : 'false')
    button.innerHTML = `<span class="sheet-index">${String(index + 1).padStart(2, '0')}</span><span class="sheet-choice-copy"><strong>${escapeText(title)}</strong><small>${escapeText(label || doc.file)}</small></span><span class="sheet-ground" aria-hidden="true"></span>`
    try { button.querySelector<HTMLElement>('.sheet-ground')!.style.backgroundColor = `var(--${parsePage(doc.raw).ground})` } catch { /* invalid sheets stay selectable for correction */ }
    button.addEventListener('click', () => void selectDoc(doc.file))
    item.append(button)
    list.append(item)
  })
  $('#issue-count').textContent = `${state.docs.length} sheets · sorted by file number`
  $('#media-count').textContent = `${state.media.length} files in the media drawer`
}

function selectField(key: string, value: string, options: { value: string; label: string }[]): HTMLElement {
  const label = document.createElement('label')
  label.className = 'control'
  label.htmlFor = `field-${key}`
  label.append(document.createTextNode(key))
  const select = document.createElement('select')
  select.id = `field-${key}`
  select.name = `field:${key}`
  for (const option of options) {
    const node = document.createElement('option')
    node.value = option.value
    node.textContent = option.label
    select.append(node)
  }
  if (!options.some((option) => option.value === value)) {
    const other = document.createElement('option')
    other.value = value
    other.textContent = value || 'Unspecified'
    select.append(other)
  }
  select.value = value
  select.addEventListener('change', () => { if (draft) draft.fields[key] = select.value; setDirty() })
  label.append(select)
  return label
}

function textField(key: string, value: string, definition?: { label?: string; help?: string }): HTMLElement {
  const label = document.createElement('label')
  label.className = 'control'
  label.htmlFor = `field-${key}`
  label.append(document.createTextNode(definition?.label ?? key))
  const input = document.createElement('input')
  input.id = `field-${key}`
  input.name = `field:${key}`
  input.value = value
  input.autocomplete = 'off'
  if (definition?.help) input.setAttribute('aria-describedby', `help-${key}`)
  input.addEventListener('input', () => { if (draft) draft.fields[key] = input.value; setDirty() })
  label.append(input)
  if (definition?.help) {
    const help = document.createElement('small')
    help.id = `help-${key}`
    help.textContent = definition.help
    label.append(help)
  }
  return label
}

function mediaField(key: string, value: string, type: 'image' | 'audio', definition?: { label?: string; help?: string }): HTMLElement {
  const label = document.createElement('label')
  label.className = 'control media-field'
  label.htmlFor = `field-${key}`
  label.append(document.createTextNode(definition?.label ?? key))
  const select = document.createElement('select')
  select.id = `field-${key}`
  select.name = `field:${key}`
  const empty = document.createElement('option')
  empty.value = ''
  empty.textContent = 'Choose a media file'
  select.append(empty)
  state.media.filter((name) => type === 'image' ? /\.(jpg|jpeg|png|webp|gif)$/i.test(name) : /\.(m4a|mp3|wav|ogg)$/i.test(name)).forEach((name) => {
    const option = document.createElement('option')
    option.value = name
    option.textContent = name
    select.append(option)
  })
  select.value = value
  const preview = document.createElement(type === 'image' ? 'img' : 'audio')
  preview.className = 'media-preview'
  if (preview instanceof HTMLImageElement) { preview.alt = ''; preview.width = 180; preview.height = 120 }
  else preview.controls = true
  const updatePreview = (): void => {
    if (draft) draft.fields[key] = select.value
    preview.hidden = !select.value
    if (select.value) preview.src = `/api/press/media/${encodeURIComponent(select.value)}`
    setDirty()
  }
  select.addEventListener('change', updatePreview)
  label.append(select, preview)
  if (definition?.help) { const help = document.createElement('small'); help.textContent = definition.help; label.append(help) }
  if (value) { preview.hidden = false; preview.src = `/api/press/media/${encodeURIComponent(value)}` } else preview.hidden = true
  return label
}

function renderEditor(doc: RawDoc): void {
  selected = doc.file
  draft = parseRaw(doc.raw)
  dirty = false
  const page = parsePage(doc.raw, doc.file)
  const shape = shapeOf(page)
  $('#editor-empty').setAttribute('hidden', '')
  form.hidden = false
  $('#editor-file').textContent = doc.file
  $('#editor-heading').textContent = page.title
  $('#shape-legend').textContent = `${shape.name} fields`
  saveState.textContent = 'Saved'
  saveState.dataset.state = 'saved'
  status.textContent = ''
  metaFields.replaceChildren(
    textField('title', draft.fields.title ?? ''),
    textField('id', draft.fields.id ?? ''),
    textField('label', draft.fields.label ?? ''),
    selectField('section', draft.fields.section ?? '', SECTIONS),
    selectField('ground', draft.fields.ground ?? '', GROUNDS),
    selectField('ink', draft.fields.ink ?? '', INKS),
    selectField('continues', draft.fields.continues ?? '', [{ value: '', label: 'No' }, { value: 'true', label: 'Yes' }]),
  )
  shapeFields.replaceChildren()
  for (const definition of shape.fields) {
    const value = draft.fields[definition.key] ?? ''
    if (definition.type === 'select') shapeFields.append(selectField(definition.key, value, definition.options ?? []))
    else if (definition.type === 'toggle') shapeFields.append(selectField(definition.key, value, [{ value: '', label: 'Off' }, { value: 'true', label: 'On' }]))
    else if (definition.type === 'image' || definition.type === 'audio') shapeFields.append(mediaField(definition.key, value, definition.type, definition))
    else shapeFields.append(textField(definition.key, value, definition))
  }
  const known = new Set(['id', 'kind', 'form', 'section', 'label', 'ground', 'ink', 'title', 'continues', ...shape.fields.map((field) => field.key)])
  const extras = Object.entries(draft.fields).filter(([key]) => !known.has(key))
  extraFields.replaceChildren(...extras.map(([key, value]) => textField(key, value)))
  $('#advanced-fields').hidden = extras.length === 0
  bodyText.value = draft.body
  bodyText.oninput = () => { if (draft) draft.body = bodyText.value; setDirty() }
  $('#move-up').toggleAttribute('disabled', state.docs.findIndex((entry) => entry.file === doc.file) === 0)
  $('#move-down').toggleAttribute('disabled', state.docs.findIndex((entry) => entry.file === doc.file) === state.docs.length - 1)
}

async function refresh(selectFile = selected): Promise<void> {
  const response = await request<State>('state')
  state.docs = response.docs
  state.media = response.media
  paintList()
  const current = state.docs.find((doc) => doc.file === selectFile)
  if (current) renderEditor(current)
  else {
    selected = null
    draft = null
    form.hidden = true
    $('#editor-empty').removeAttribute('hidden')
  }
}

async function selectDoc(file: string): Promise<void> {
  if (dirty && !window.confirm('Discard your unsaved sheet changes?')) return
  const doc = state.docs.find((entry) => entry.file === file)
  if (!doc) return
  try { renderEditor(doc); paintList() } catch (error) { showError(error) }
}

function showError(error: unknown): void {
  status.textContent = error instanceof Error ? error.message : String(error)
  status.dataset.kind = 'error'
  saveState.textContent = 'Needs attention'
  saveState.dataset.state = 'error'
}

form.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!selected || !draft) return
  const saveButton = $('#save-button') as HTMLButtonElement
  saveButton.disabled = true
  saveButton.textContent = 'Checking…'
  try {
    const response = await request<State>('save', 'POST', { file: selected, raw: makeRaw(draft) })
    state.docs = response.docs
    state.media = response.media
    dirty = false
    paintList()
    const saved = state.docs.find((doc) => doc.file === selected)
    if (saved) renderEditor(saved)
    status.textContent = 'Saved. The issue is valid.'
    status.dataset.kind = 'success'
  } catch (error) { showError(error) }
  finally { saveButton.disabled = false; saveButton.textContent = 'Save changes' }
})

async function performAction(route: string, payload: Record<string, unknown>, keepSelection = true): Promise<void> {
  if (dirty && !window.confirm('This sheet has unsaved changes. Continue and discard them?')) return
  const selectedId = draft?.fields.id
  try {
    const response = await request<State>(route, 'POST', payload)
    state.docs = response.docs
    state.media = response.media
    dirty = false
    const sourceIndex = state.docs.findIndex((doc) => {
      try { return parsePage(doc.raw).id === selectedId } catch { return false }
    })
    const target = route === 'duplicate' ? state.docs[sourceIndex + 1] : keepSelection ? state.docs[sourceIndex] : undefined
    const nextSelection = target?.file ?? null
    await refresh(nextSelection)
  } catch (error) { showError(error) }
}

$('#move-up').addEventListener('click', () => { if (selected) void performAction('move', { file: selected, dir: -1 }) })
$('#move-down').addEventListener('click', () => { if (selected) void performAction('move', { file: selected, dir: 1 }) })
$('#duplicate-sheet').addEventListener('click', () => { if (selected) void performAction('duplicate', { file: selected }, false) })
$('#delete-sheet').addEventListener('click', () => {
  if (!selected || !window.confirm(`Delete ${selected}? This removes its markdown file.`)) return
  void performAction('delete', { file: selected }, false)
})

function fillNewDialog(): void {
  const shapeSelect = $('#new-shape') as HTMLSelectElement
  shapeSelect.replaceChildren(...SHAPES.map((shape) => new Option(shape.name, shape.key)))
  const groundSelect = $('#new-ground') as HTMLSelectElement
  groundSelect.replaceChildren(...GROUNDS.map((ground) => new Option(ground.label, ground.value)))
  const after = $('#new-after') as HTMLSelectElement
  after.replaceChildren(new Option('At the end of the issue', ''))
  state.docs.forEach((doc) => {
    let title = doc.file
    try { title = parsePage(doc.raw, doc.file).title } catch { /* title falls back to filename */ }
    after.add(new Option(`${doc.file} · ${title}`, doc.file))
  })
  shapeSelect.onchange = () => {
    const shape = shapeByKey(shapeSelect.value)
    if (shape) groundSelect.value = shape.ground
  }
  const selectedShape = shapeByKey(shapeSelect.value)
  groundSelect.value = selectedShape?.ground ?? GROUNDS[0]!.value
}

$('#new-sheet').addEventListener('click', () => {
  if (dirty && !window.confirm('Discard your unsaved sheet changes?')) return
  fillNewDialog()
  newDialog.showModal();
  ($('#new-title') as HTMLInputElement).focus()
})
$('#close-dialog').addEventListener('click', () => newDialog.close())
$('#cancel-new').addEventListener('click', () => newDialog.close())
newForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const data = new FormData(newForm)
  const title = String(data.get('title') ?? '').trim()
  const shape = shapeByKey(String(data.get('shape') ?? ''))
  if (!shape || !title) return
  const fields = newSheetFields(shape, title)
  fields.ground = String(data.get('ground') ?? fields.ground)
  const after = String(data.get('after') ?? '')
  const baseId = fields.id ?? (slugify(title) || 'sheet')
  const taken = new Set(state.docs.map((doc) => { try { return parsePage(doc.raw).id } catch { return '' } }))
  let id = baseId
  for (let suffix = 2; taken.has(id); suffix++) id = `${baseId}-${suffix}`
  fields.id = id
  const raw = `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join('\n')}\n---\n`
  const createButton = $('#create-sheet') as HTMLButtonElement
  createButton.disabled = true
  createButton.textContent = 'Checking…'
  try {
    const response = await request<State>('create', 'POST', { slug: slugify(title) || 'sheet', raw, after: after || undefined })
    state.docs = response.docs
    state.media = response.media
    const maybeCreated = state.docs.find((doc) => doc.raw === raw)
    await refresh(maybeCreated?.file ?? null)
    newDialog.close()
  } catch (error) {
    $('#global-notice').textContent = error instanceof Error ? error.message : String(error)
  } finally { createButton.disabled = false; createButton.textContent = 'Create sheet' }
})

$('#media-upload').addEventListener('change', async (event) => {
  const input = event.currentTarget as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 0x8000) binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
  try {
    const response = await request<State>('upload', 'POST', { name: file.name.toLowerCase(), data: btoa(binary) })
    state.docs = response.docs
    state.media = response.media
    paintList()
    if (selected) {
      const doc = state.docs.find((entry) => entry.file === selected)
      if (doc) {
        const rawDraft = draft ? makeRaw(draft) : null
        renderEditor(rawDraft ? { file: doc.file, raw: rawDraft } : doc)
        if (rawDraft) setDirty()
      }
    }
    $('#global-notice').textContent = `${file.name} added to issue media.`
  } catch (error) {
    $('#global-notice').textContent = error instanceof Error ? error.message : String(error)
  } finally { input.value = '' }
})

void refresh().catch(showError)
