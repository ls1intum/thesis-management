import type { BrowserContext, Page } from '@playwright/test'

/** The people and topics of the seed data have names for tests. The videos show these instead. */
const NAMES: Array<[RegExp, string]> = [
  [/"firstName":"Student4","lastName":"User"/g, '"firstName":"Lena","lastName":"Huber"'],
  [/"firstName":"Supervisor","lastName":"User"/g, '"firstName":"Jonas","lastName":"Weber"'],
  [/"firstName":"Supervisor2","lastName":"User"/g, '"firstName":"Mira","lastName":"Schmid"'],
  [/"firstName":"Examiner2?","lastName":"User"/g, '"firstName":"Anna","lastName":"Berger"'],
  [/student4@test\.local/g, 'lena.huber@example.org'],
  [/"studyProgramId":"(0{8}-0{4}-4000-d300-0{11})5"/g, '"studyProgramId":"$11"'],
  [/E2E Gap5: Interview Topic/g, 'Explainable Test Failure Analysis'],
  [/E2E Gap4: Editable Open Topic/g, 'Energy Consumption of Build Systems'],
  [/E2E Pause: Pausable Open Topic/g, 'Accessible User Interfaces for Learning Platforms'],
]

interface Entry {
  topic?: { title?: string }
}

/**
 * Shows the names above in this browser. Of the lists on the dashboard only the applications for the given topic
 * are left, because every student of the seed data has entries that exist only for tests.
 */
export async function showDemoData(page: Page, topic: string) {
  await page.route(/\/api\/v2\//, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.fallback()
    }
    const response = await route.fetch()
    if (!response.headers()['content-type']?.includes('json')) {
      return route.fulfill({ response })
    }
    const body = NAMES.reduce(
      (text, [name, replacement]) => text.replace(name, replacement),
      await response.text(),
    )
    const { pathname } = new URL(route.request().url())
    if (/\/v2\/(theses|applications)$/.test(pathname)) {
      const list = JSON.parse(body) as { content?: Entry[] }
      const content = (list.content ?? []).filter((entry) => entry.topic?.title === topic)
      return route.fulfill({
        response,
        json: { ...list, content, totalElements: content.length, totalPages: 1, last: true },
      })
    }
    if (pathname.endsWith('/dashboard/tasks')) {
      return route.fulfill({ response, json: [] })
    }
    return route.fulfill({ response, body })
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
