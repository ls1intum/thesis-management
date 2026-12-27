import { afterEach, describe, expect, it } from 'vitest'
import { shouldIgnoreArrowKey } from './keyNavigationFilter'

const pressOn = (html: string, init: KeyboardEventInit = {}) => {
  document.body.innerHTML = html
  const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, ...init })
  document.body.querySelector('[data-target]')?.dispatchEvent(event)
  return event
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('shouldIgnoreArrowKey — issue #572', () => {
  it('uses plain arrow keys outside of controls', () => {
    expect(shouldIgnoreArrowKey(pressOn('<div data-target></div>'))).toBe(false)
    expect(shouldIgnoreArrowKey(pressOn('<button data-target>Next</button>'))).toBe(false)
  })

  it.each(['metaKey', 'ctrlKey', 'altKey', 'shiftKey'] as const)(
    'ignores arrow keys held with %s',
    (modifier) => {
      expect(shouldIgnoreArrowKey(pressOn('<div data-target></div>', { [modifier]: true }))).toBe(
        true,
      )
    },
  )

  it.each([
    ['an input', '<input data-target />'],
    ['a textarea', '<textarea data-target></textarea>'],
    ['a select', '<select data-target></select>'],
    ['a list of options', '<div role="listbox"><div data-target></div></div>'],
    ['a menu', '<div role="menu"><div data-target></div></div>'],
    ['a dialog', '<div role="dialog"><button data-target>Close</button></div>'],
  ])('ignores arrow keys in %s', (_, html) => {
    expect(shouldIgnoreArrowKey(pressOn(html))).toBe(true)
  })

  it('ignores arrow keys next to an open dialog', () => {
    expect(
      shouldIgnoreArrowKey(pressOn('<div data-target></div><div class="tumaet-ui-dialog"></div>')),
    ).toBe(true)
  })

  it('ignores arrow keys when target reports isContentEditable', () => {
    // jsdom does not fully implement contentEditable, so spoof the
    // getter directly — production code only reads `isContentEditable`.
    const event = pressOn('<div data-target></div>')
    Object.defineProperty(event.target, 'isContentEditable', { value: true })
    expect(shouldIgnoreArrowKey(event)).toBe(true)
  })

  it('ignores arrow keys that a control has used already', () => {
    const event = pressOn('<div data-target></div>', { cancelable: true })
    event.preventDefault()
    expect(shouldIgnoreArrowKey(event)).toBe(true)
  })
})
