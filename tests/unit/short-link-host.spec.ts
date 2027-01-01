import { describe, expect, it } from 'vite-plus/test'

import { getShortLinkHost } from '../../src/lib/short-link-host'

describe('getShortLinkHost', () => {
  it('shows the public link domain on workers.dev and keeps any other host', () => {
    expect(getShortLinkHost('sink.jeffwie.workers.dev')).toBe('links.jeffwie.com')
    expect(getShortLinkHost('localhost:7465')).toBe('localhost:7465')
  })
})
