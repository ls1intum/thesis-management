import { expect, test } from '@playwright/test'
import { authStatePath, navigateTo } from '../helpers'

// test/design-tokens.test.mjs checks our own styles. A size can also come from the browser, for example for a heading
// without a style, or from the component library. This test therefore measures what the pages show.

const id = (kind: string, number: number) =>
  `00000000-0000-4000-${kind}-${String(number).padStart(12, '0')}`

const PAGES = {
  student: ['/', '/about', '/dashboard', '/settings', `/theses/${id('d000', 1)}?phase=thesis`],
  examiner: [
    '/topics',
    `/applications/${id('c000', 4)}`,
    '/theses',
    '/overview',
    '/interviews',
    `/theses/${id('d000', 4)}?phase=assessment`,
    `/theses/${id('d000', 1)}/configuration`,
  ],
  examiner2: [`/interviews/${id('e600', 1)}`],
  admin: ['/admin', '/research-groups', `/research-groups/${id('a000', 1)}`],
} as const

for (const [role, paths] of Object.entries(PAGES)) {
  test.describe(`Font sizes for ${role}`, () => {
    test.use({ storageState: authStatePath(role as keyof typeof PAGES) })

    for (const path of paths) {
      test(`${path} only shows the defined font sizes`, async ({ page }) => {
        await navigateTo(page, path)
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 })
        // Lists and details follow the heading
        await page.waitForLoadState('networkidle')

        await expect
          .poll(() =>
            page.evaluate(() => {
              const root = getComputedStyle(document.documentElement)
              const allowed = [
                '--tumaet-ui-font-size-xs',
                '--tumaet-ui-font-size-sm',
                '--tumaet-ui-font-size-base',
                '--tumaet-ui-font-size-lg',
                '--tumaet-ui-font-size-xl',
                '--app-font-size-2xl',
              ].map((name) => `${parseFloat(root.getPropertyValue(name)) * 16}px`)

              return [...document.querySelectorAll('body *')]
                .filter(
                  (element) =>
                    [...element.childNodes].some(
                      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
                    ) &&
                    element.checkVisibility() &&
                    // The initials of a person are part of a picture, whose size they follow
                    !element.closest('svg, .tumaet-ui-avatar'),
                )
                .map((element) => ({
                  size: getComputedStyle(element).fontSize,
                  text: element.textContent?.trim().slice(0, 40),
                }))
                .filter(({ size }) => !allowed.includes(size))
            }),
          )
          .toEqual([])
      })
    }
  })
}
