interface IChangeDetails {
  reason: string
  cancel: () => void
  allowPropagation: () => void
}

/**
 * Escape closes the list of a field and then the dialog around it. The library would remove what was
 * chosen instead once the list is closed. Returns whether the change was such an attempt.
 */
export const ignoresEscape = (details: IChangeDetails): boolean => {
  if (details.reason !== 'escape-key') {
    return false
  }
  details.cancel()
  details.allowPropagation()
  return true
}
