// Links are published on links.jeffwie.com, which Netlify forwards to this Worker, so the
// dashboard's own workers.dev host is not the address to show or copy.
const PUBLIC_LINK_HOST = 'links.jeffwie.com'

export function getShortLinkHost(currentHost: string) {
  return currentHost.endsWith('.workers.dev') ? PUBLIC_LINK_HOST : currentHost
}
