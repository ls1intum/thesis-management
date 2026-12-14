export interface IFooterLink {
  label: string
  url: string
}

/**
 * Reads the FOOTER_LINKS setting: a JSON array of `{ "label": "...", "url": "https://..." }` that a
 * deployment adds to the footer, for example a link to its own thesis guide or wiki (#1307). Entries
 * without a label or with anything but an http(s) URL are skipped, so a typo cannot break the
 * footer or smuggle a `javascript:` link into it.
 */
export function parseFooterLinks(value: unknown): IFooterLink[] {
  if (!Array.isArray(value)) {
    return []
  }

  return value.flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null) {
      return []
    }
    const { label, url } = entry as Record<string, unknown>
    if (typeof label !== 'string' || !label.trim() || typeof url !== 'string') {
      return []
    }
    try {
      const parsed = new URL(url.trim())
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return []
      }
    } catch {
      return []
    }
    return [{ label: label.trim(), url: url.trim() }]
  })
}
