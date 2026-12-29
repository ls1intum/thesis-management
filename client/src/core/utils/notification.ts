import { createToastManager } from '@tumaet/ui-react'

/** Shown by the `Toaster` in `App`. Messages can be added from anywhere, also outside of React. */
export const toasts = createToastManager()

export function showSimpleError(message: string) {
  toasts.add({ severity: 'error', title: message })
}

export function showSimpleSuccess(message: string) {
  toasts.add({ severity: 'success', title: message })
}
