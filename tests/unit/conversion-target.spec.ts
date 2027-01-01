import { dropPartialDay } from '../../server/services/click-history'
import { tagConversionTarget } from '../../server/utils/conversion-target'

describe('tagConversionTarget', () => {
  it.each([
    ['https://cal.com/me/call', 'https://cal.com/me/call?metadata[sink]=x'],
    ['https://example.com/a?b=1#c', 'https://example.com/a?b=1&via=x#c'],
    ['https://www.example.com/', 'https://www.example.com/?via=x'],
    ['https://notexample.com/', 'https://notexample.com/'],
    ['myapp://example.com/a', 'myapp://example.com/a'],
  ])('tags %s', (target, expected) => {
    expect(decodeURIComponent(tagConversionTarget(target, 'x', 'example.com'))).toBe(expected)
  })
})

describe('dropPartialDay', () => {
  const row = (day: string) => ({ day, slug: 's', country: '', referer: '', clicks: 1 })

  it('leaves the last day of a full page for the next run', () => {
    const rows = [row('2026-01-01'), row('2026-01-02')]
    expect(dropPartialDay(rows, 2)).toEqual([rows[0]])
    expect(dropPartialDay(rows, 3)).toEqual(rows)
  })
})
