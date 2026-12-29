/** Elements that use the arrow keys themselves, or are not part of the page. */
const OTHER_USES =
  'input, textarea, select, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]'

/** The focus may be outside of an open dialog, such as while its button is loading. */
export const isDialogOpen = () => document.querySelector('.tumaet-ui-dialog') !== null

/**
 * Whether an arrow key means something else than "go to the next or previous application":
 *   - together with another key, it belongs to the browser or selects text
 *   - in a text field it moves the cursor, and some controls use it to move between their options
 *   - an open dialog has to be answered first
 */
export const shouldIgnoreArrowKey = (event: KeyboardEvent): boolean => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.defaultPrevented) {
    return true
  }

  const target = event.target instanceof HTMLElement ? event.target : undefined

  return (
    Boolean(target?.isContentEditable) || Boolean(target?.closest(OTHER_USES)) || isDialogOpen()
  )
}
