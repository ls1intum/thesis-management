export type PartialNull<T> = {
  [P in keyof T]: T[P] | null
}

export function getHtmlTextLength(html: string | undefined) {
  if (!html) {
    return 0
  }

  const doc = new DOMParser().parseFromString(html, 'text/html')

  return doc.body.textContent?.length || 0
}
