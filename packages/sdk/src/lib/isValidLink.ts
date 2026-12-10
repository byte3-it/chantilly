const ALLOWED_PREFIXES = ['https://', 'http://', 'mailto:']

export function isValidLink(href: string | undefined): href is string {
  if (!href) return false
  const value = href.toLowerCase()
  return ALLOWED_PREFIXES.some(
    (prefix) => value.startsWith(prefix) && value.length > prefix.length,
  )
}
