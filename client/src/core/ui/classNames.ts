/** Joins the class names that are set. */
export const classNames = (...names: Array<string | undefined>) =>
  names.filter(Boolean).join(' ') || undefined
