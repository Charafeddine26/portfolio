export interface RawDoc {
  file: string
  raw: string
}

export interface IssueMeta {
  slug: string
  title: string
  date: string
}

export interface IssuesManifest {
  active: string
  issues: IssueMeta[]
}

export interface IssueState {
  docs: RawDoc[]
  media: string[]
  usage: Record<string, string[]>
}

export interface UploadResult extends IssueState {
  savedName: string
}

async function req<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`/api/press/${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = (await res.json()) as T & { error?: string }
  if (!res.ok) throw new Error(data.error ?? `Press desk error (${res.status})`)
  return data
}

export const api = {
  getIssues: () => req<IssuesManifest>('issues'),
  createIssue: (slug: string, title: string, date: string) =>
    req<IssuesManifest>('issues/create', 'POST', { slug, title, date }),
  activateIssue: (slug: string) => req<IssuesManifest>('issues/activate', 'POST', { slug }),

  getState: (issue: string) => req<IssueState>(`${issue}/state`),
  saveDoc: (issue: string, file: string, raw: string) => req<IssueState>(`${issue}/save`, 'POST', { file, raw }),
  createDoc: (issue: string, slug: string, raw: string, after?: string) =>
    req<IssueState>(`${issue}/create`, 'POST', { slug, raw, after }),
  deleteDoc: (issue: string, file: string) => req<IssueState>(`${issue}/delete`, 'POST', { file }),
  duplicateDoc: (issue: string, file: string) => req<IssueState>(`${issue}/duplicate`, 'POST', { file }),
  moveDoc: (issue: string, file: string, dir: -1 | 1) => req<IssueState>(`${issue}/move`, 'POST', { file, dir }),
  reorderDocs: (issue: string, order: string[]) => req<IssueState>(`${issue}/reorder`, 'POST', { order }),

  uploadMedia: async (issue: string, file: File): Promise<UploadResult> => {
    const bytes = new Uint8Array(await file.arrayBuffer())
    let binary = ''
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
    }
    return req<UploadResult>(`${issue}/upload`, 'POST', { name: file.name, data: btoa(binary) })
  },

  deleteMedia: (issue: string, name: string, force = false) =>
    req<IssueState>(`${issue}/media/delete`, 'POST', { name, force }),

  mediaUrl: (issue: string, name: string) => `/api/press/${issue}/media/${encodeURIComponent(name)}`,
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}
