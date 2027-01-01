import { withQuery } from 'ufo'

/** Cal.com returns `metadata[...]` URL parameters in its webhooks. */
export const CAL_METADATA_KEY = 'sink'

/**
 * Adds the short link's slug to destinations that lead to a booking, so that the
 * booking can be attributed. Cal.com pages get booking metadata. Other configured
 * sites get a `via` parameter, which they pass on to their Cal.com embed.
 */
export function tagConversionTarget(target: string, slug: string, siteHosts: string): string {
  let url: URL
  try {
    url = new URL(target)
  } catch {
    return target
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return target

  const matches = (host: string) => url.hostname === host || url.hostname.endsWith(`.${host}`)
  if (matches('cal.com')) return withQuery(target, { [`metadata[${CAL_METADATA_KEY}]`]: slug })

  const hosts = siteHosts
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean)
  return hosts.some(matches) ? withQuery(target, { via: slug }) : target
}
