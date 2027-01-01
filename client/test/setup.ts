import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'

// jsdom does not implement all browser APIs that the component library and the application use.

// matchMedia: breakpoints and the colour scheme of the operating system
if (!('matchMedia' in window) || typeof window.matchMedia !== 'function') {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}

// scrollTo: exists in jsdom, but only logs that it is not implemented
window.scrollTo = () => {}

// ResizeObserver: popups and everything else that follows the size of an element
class ResizeObserverMock {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}
if (!('ResizeObserver' in globalThis)) {
  globalThis.ResizeObserver = ResizeObserverMock
}

// scrollTo: pages that start at the top again
if (typeof window.scrollTo !== 'function') {
  window.scrollTo = () => {}
}
if (typeof Element !== 'undefined' && typeof Element.prototype.scrollTo !== 'function') {
  Element.prototype.scrollTo = () => {}
}

// scrollIntoView: lists that scroll to the active option
if (typeof Element !== 'undefined' && typeof Element.prototype.scrollIntoView !== 'function') {
  Element.prototype.scrollIntoView = () => {}
}

// Size of a piece of text: the editor looks for it to scroll to the cursor
if (typeof Range !== 'undefined' && typeof Range.prototype.getClientRects !== 'function') {
  Range.prototype.getClientRects = () => document.createElement('div').getClientRects()
  Range.prototype.getBoundingClientRect = () => new DOMRect()
}

// React Testing Library auto-cleanup between tests.
afterEach(() => {
  cleanup()
})
