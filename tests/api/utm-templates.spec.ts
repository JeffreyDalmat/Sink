import { fetch, fetchWithAuth, postJson } from '../utils'

const path = '/api/utm-templates'

async function list() {
  const response = await fetchWithAuth(path)
  expect(response.status).toBe(200)
  return (await response.json()) as { name: string; source: string; campaign: string }[]
}

describe('/api/utm-templates', { concurrent: false }, () => {
  it('requires authentication', async () => {
    expect((await fetch(path)).status).toBe(401)
  })

  it('saves, replaces by name, and deletes a template', async () => {
    const name = `tpl-${crypto.randomUUID()}`
    expect((await postJson(path, { name, source: 'x', medium: 'post' })).status).toBe(200)
    expect((await postJson(path, { name, source: 'linkedin', campaign: 'hub' })).status).toBe(200)

    const saved = (await list()).filter((item) => item.name === name)
    expect(saved).toEqual([
      { name, source: 'linkedin', medium: '', campaign: 'hub', term: '', content: '' },
    ])

    const removed = await fetchWithAuth(path, {
      method: 'DELETE',
      body: JSON.stringify({ name }),
      headers: { 'Content-Type': 'application/json' },
    })
    expect(removed.status).toBe(200)
    expect((await list()).some((item) => item.name === name)).toBe(false)
  })

  it('rejects a template without a name', async () => {
    expect((await postJson(path, { name: ' ', source: 'x' })).status).toBe(400)
  })
})
