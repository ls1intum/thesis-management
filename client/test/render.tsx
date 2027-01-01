// Everything that component tests need, in one import.
export * from '@testing-library/react'
export { default as userEvent } from '@testing-library/user-event'

/** The element for a selector, for elements that have no role or text, such as file inputs. Fails if there is none. */
export const find = <Found extends Element = HTMLElement>(
  selector: string,
  container: ParentNode = document,
) => {
  const element = container.querySelector<Found>(selector)
  if (!element) {
    throw new Error(`No element matches ${selector}`)
  }
  return element
}
