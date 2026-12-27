import type { Locator, Page } from '@playwright/test'
import { expect } from '@playwright/test'
import { navigateTo } from '../e2e/helpers'

/**
 * Screenshot-oriented helpers. These build on top of `e2e/helpers.ts` but are
 * intentionally more forgiving — a slow selector should not fail a screenshot
 * job; it should log and move on so the rest of the batch still runs.
 */

/** Go to a route and wait for it to settle. */
export async function goto(page: Page, path: string): Promise<void> {
  await navigateTo(page, path)
  // Everything that is still loading says so
  await expect(page.locator('main')).toBeVisible({ timeout: 30_000 })
  // A short "settle" delay so lazy-loaded avatars & charts finish rendering.
  await page.waitForTimeout(750)
}

/**
 * Best-effort click on the first element matching `selector`. Silently swallows
 * timeouts — scenes should not fail just because an optional overlay is
 * missing (e.g. a passkey prompt that never appeared).
 */
export async function tryClick(locator: Locator, timeout = 2_000): Promise<boolean> {
  const visible = await locator.isVisible({ timeout }).catch(() => false)
  if (!visible) return false
  await locator.click().catch(() => {})
  return true
}

/**
 * Dismiss the passkey registration prompt that shows on first login. It's
 * disabled in e2e auth setup, but we don't rely on that here — capture jobs
 * may be run against a manually-seeded environment.
 */
export async function dismissPasskeyPrompt(page: Page): Promise<void> {
  await tryClick(page.getByRole('button', { name: /(skip|later|no thanks)/i }))
}

/**
 * Wait for network to be idle before taking a screenshot. Prevents shots with
 * half-loaded avatars or empty tables. Times out silently.
 */
export async function settle(page: Page, timeoutMs = 3_000): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: timeoutMs }).catch(() => {})
  await page.waitForTimeout(300)
}

/** Assert that a locator is visible with the shared screenshot timeout. */
export async function expectVisible(locator: Locator, timeout = 15_000): Promise<void> {
  await expect(locator).toBeVisible({ timeout })
}

/** Opens one phase of a thesis. */
export async function gotoPhase(
  page: Page,
  thesisId: string,
  phase: 'proposal' | 'thesis' | 'presentation' | 'assessment' | 'grade',
): Promise<void> {
  await goto(page, `/theses/${thesisId}?phase=${phase}`)
  await dismissPasskeyPrompt(page)
}

/** The surface with the given title, such as "Feedback". */
export function section(page: Page, title: string): Locator {
  return page.getByRole('region', { name: title, exact: true })
}
