import { buildReportSeries } from '../../shared/utils/report-series'

const days = [
  { day: '2026-01-07', clicks: 2, bookings: 1 },
  { day: '2026-01-08', clicks: 3, bookings: 0 },
]

describe('buildReportSeries', () => {
  it('fills empty days', () => {
    const series = buildReportSeries(days, '2026-01-06', '2026-01-09')
    expect(series.map((point) => point.clicks)).toEqual([0, 2, 3, 0])
  })

  it.each([
    ['2026-06-01', 23],
    ['2027-12-31', 24],
  ])('groups a long range ending %s without losing clicks', (to, count) => {
    const series = buildReportSeries(days, '2026-01-01', to)
    expect(series).toHaveLength(count)
    expect(series.reduce((sum, point) => sum + point.clicks, 0)).toBe(5)
    expect(series.reduce((sum, point) => sum + point.bookings, 0)).toBe(1)
  })
})
