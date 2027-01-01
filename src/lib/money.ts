export function formatEuros(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100)
}

/** Accepts "1500", "1 500,50", and "1500.5". Returns cents, or null when it is not an amount. */
export function parseEuros(value: string): number | null {
  const normalized = value.replace(/[\s€]/g, '').replace(',', '.')
  return /^\d+(?:\.\d{1,2})?$/.test(normalized) ? Math.round(Number(normalized) * 100) : null
}
