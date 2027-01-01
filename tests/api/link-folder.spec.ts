import { deleteStoredLinks, fetchWithAuth, postJson, putJson, setLinkStoreD1Mode } from '../utils'

const slugs: string[] = []

async function create(folder?: string) {
  const slug = `folder-${crypto.randomUUID()}`
  slugs.push(slug)
  const url = `https://folder.example/${slug}`
  expect((await postJson('/api/link/create', { slug, url, folder })).status).toBe(201)
  return { slug, url }
}

async function listFolder(folder: string) {
  const response = await fetchWithAuth(`/api/link/list?folder=${encodeURIComponent(folder)}`)
  expect(response.status).toBe(200)
  const { links } = (await response.json()) as { links: { slug: string; folder?: string }[] }
  return links.map((link) => link.slug).sort()
}

describe('link folders', { concurrent: false }, () => {
  beforeEach(setLinkStoreD1Mode)
  afterAll(() => deleteStoredLinks(slugs))

  it('files, filters, counts, and moves links', async () => {
    const folder = `Posts ${crypto.randomUUID()}`
    const filed = await create(folder)
    const loose = await create()
    expect(await listFolder(folder)).toEqual([filed.slug])

    const moved = await postJson('/api/link/folder', { slugs: [loose.slug, 'missing'], folder })
    expect(await moved.json()).toEqual({ slugs: [loose.slug], folder })
    expect(await listFolder(folder)).toEqual([filed.slug, loose.slug].sort())

    const folders = (await (await fetchWithAuth('/api/link/folders')).json()) as unknown[]
    expect(folders).toContainEqual({ name: folder, count: 2 })

    await postJson('/api/link/folder', { slugs: [loose.slug], folder: '' })
    expect(await listFolder(folder)).toEqual([filed.slug])
  })

  it('keeps the folder when an edit omits it and clears it with an empty string', async () => {
    const folder = `Keep ${crypto.randomUUID()}`
    const link = await create(folder)

    expect((await putJson('/api/link/edit', { ...link, comment: 'note' })).status).toBe(201)
    expect(await listFolder(folder)).toEqual([link.slug])

    expect((await putJson('/api/link/edit', { ...link, folder: '' })).status).toBe(201)
    expect(await listFolder(folder)).toEqual([])
  })
})
