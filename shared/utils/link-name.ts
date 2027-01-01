/** The first line of a link's comment is its display name. */
export function getLinkName(comment: string | null | undefined): string {
  return comment?.trim().split('\n')[0]?.trim() ?? ''
}
