import { expect, type BrowserContext, type Page } from '@playwright/test'

interface Entry {
  topic?: { title?: string }
}

/** Leaves only the applications for one topic on the dashboard, as for a student who applies for the first time. */
export async function showOnlyTopic(page: Page, topic: string) {
  let openApplications = 0

  await page.route(/\/api\/v2\//, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fallback()
    }
    const response = await route.fetch()
    if (!response.headers()['content-type']?.includes('json')) {
      return route.fulfill({ response })
    }
    const { pathname } = new URL(route.request().url())
    if (/\/v2\/(theses|applications)$/.test(pathname)) {
      const list = (await response.json()) as { content?: Entry[] }
      const content = (list.content ?? []).filter((entry) => entry.topic?.title === topic)
      if (pathname.endsWith('/applications')) {
        openApplications = content.length
      }
      return route.fulfill({
        response,
        json: { ...list, content, totalElements: content.length, totalPages: 1, last: true },
      })
    }
    if (pathname.endsWith('/application-limit')) {
      return route.fulfill({ response, json: { ...(await response.json()), openApplications } })
    }
    if (pathname.endsWith('/dashboard/tasks')) {
      return route.fulfill({ response, json: [] })
    }
    return route.fulfill({ response })
  })
}

/** A document of one page, because the previews of the files are part of the videos. */
export async function createDocument(context: BrowserContext, title: string, lines: string[]) {
  const page = await context.newPage()
  await page.setContent(`
    <style>
      body { font: 12pt/1.5 Helvetica, Arial, sans-serif; }
      h1 { margin: 0 0 8mm; font-size: 24pt; }
      p { margin: 0; padding: 3mm 0; border-bottom: 1px solid #ccc; }
    </style>
    <h1>${title}</h1>
    ${lines.map((line) => `<p>${line}</p>`).join('')}`)
  const buffer = await page.pdf({
    format: 'A4',
    margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
  })
  await page.close()

  return {
    name: `${title.toLowerCase().replaceAll(' ', '-')}.pdf`,
    mimeType: 'application/pdf',
    buffer,
  }
}

/** Stores the documents in the profile that an application needs. */
export async function storeDocuments(page: Page) {
  await page.goto('/settings')
  for (const [label, title] of [
    ['Examination report', 'Transcript of Records'],
    ['CV', 'Curriculum Vitae'],
  ] as const) {
    const field = page.getByRole('group', { name: label, exact: true })
    await field
      .getByText(/^Choose a(nother)? file/)
      .filter({ visible: true })
      .waitFor()
    await field
      .locator('input[type=file]')
      .setInputFiles(await createDocument(page.context(), title, ['Lena Huber']))
  }
  const privacy = page.getByRole('checkbox', { name: /privacy/i })
  if ((await privacy.count()) && !(await privacy.isChecked())) {
    await privacy.click()
  }
  const saved = page.waitForResponse(
    (response) => response.request().method() === 'PUT' && response.url().includes('/user-info'),
  )
  await page.getByRole('button', { name: /^Save/ }).first().click()
  expect((await saved).ok(), 'The documents could not be stored in the profile').toBe(true)
  await page.getByText('Profile saved').waitFor()
}
