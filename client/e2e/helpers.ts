import { BrowserContext, Locator, Page, expect } from '@playwright/test'

/** Opens a page. Its content may still be loading, so wait for what the test needs. */
export async function navigateTo(page: Page, path: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 30_000 })
}

/**
 * Navigate to an entity detail page (application, thesis) and assert that the
 * detail view rendered. Throws via the contained `expect` if the expected
 * locator never appears within `timeout` — callers that previously branched
 * on a boolean return value should remove that branching.
 *
 * The helper deliberately does not retry: it waits a single bounded interval
 * and either succeeds or fails the test. Silent skips on slow loads are
 * unacceptable because they hide real product/server regressions.
 */
export async function navigateToDetail(
  page: Page,
  path: string,
  expectedLocator: Locator,
  timeout = 60_000,
): Promise<void> {
  await navigateTo(page, path)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(expectedLocator).toBeVisible({ timeout })
}

/** The bar that appears while a form of the page has unsaved changes. */
export const saveBar = (page: Page) => page.getByRole('region', { name: 'Unsaved changes' })

/** Saves the changes of the page and waits until nothing is left to save. */
export async function saveChanges(page: Page) {
  await saveBar(page).getByRole('button', { name: 'Save changes' }).click()
  await expect(saveBar(page)).toBeHidden({ timeout: 15_000 })
}

/**
 * Navigate to the standalone Configuration page for a thesis and wait for the
 * form, so tests can start interacting with it. Only supervisors/examiners/admins reach this page; students are
 * redirected to /theses/:id by the page component itself.
 */
export async function navigateToThesisConfig(page: Page, thesisId: string) {
  await navigateTo(page, `/theses/${thesisId}/configuration`)
  await expect(page.getByRole('textbox', { name: 'Title' })).not.toHaveValue('', {
    timeout: 15_000,
  })
}

/**
 * Use a specific auth state file for a test.
 */
export function authStatePath(
  role:
    | 'student'
    | 'student2'
    | 'student3'
    | 'student4'
    | 'student5'
    | 'passkey_user'
    | 'supervisor'
    | 'supervisor2'
    | 'examiner'
    | 'examiner2'
    | 'group-admin'
    | 'admin'
    | 'delete_old_thesis'
    | 'delete_recent_thesis'
    | 'delete_rejected_app',
): string {
  return `e2e/.auth/${role}.json`
}

/**
 * Replace the text of a rich text field.
 * Optionally accepts a parent locator to scope the search (e.g., a dialog).
 */
export async function fillRichTextEditor(
  page: Page,
  label: string,
  text: string,
  parent?: Locator,
) {
  const root = parent ?? page
  await root.getByRole('textbox', { name: label, exact: true }).click()
  // Select all existing content and replace it
  const modifier = process.platform === 'darwin' ? 'Meta' : 'Control'
  await page.keyboard.press(`${modifier}+a`)
  await page.keyboard.type(text)
}

/** Chooses an option of a select field, with or without a search. */
export async function selectOption(page: Page, label: string, optionText: string | RegExp) {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: optionText }).click()
}

/** Chooses a person in a field that asks the server for people, and closes the list again. */
export async function choosePerson(parent: Page | Locator, label: string, name: RegExp) {
  const field = parent.getByRole('combobox', { name: label, exact: true })
  await field.click()
  // The options are at the end of the page, not inside of a dialog
  const page = 'page' in parent ? parent.page() : parent
  await page.getByRole('option', { name }).first().click({ timeout: 30_000 })
  await field.press('Escape')
  await expect(page.getByRole('option')).toHaveCount(0)
}

/**
 * Permanently suppress the Vite dev server error overlay that intercepts pointer events.
 * The overlay can appear at any time while running against `pnpm dev`, so this installs a
 * MutationObserver that auto-hides it whenever it's added to the DOM. CI and
 * execute-e2e-local.sh test the production build, where the overlay never exists.
 * Safe to call multiple times — the observer is only installed once per page.
 */
export async function hideDevServerOverlay(page: Page) {
  await page.evaluate(() => {
    if ((window as any).__devServerOverlayObserver) return

    const hide = () => {
      document.querySelectorAll<HTMLElement>('vite-error-overlay').forEach((overlay) => {
        overlay.style.display = 'none'
      })
    }

    hide()

    const observer = new MutationObserver(hide)
    observer.observe(document.body, { childList: true, subtree: true })
    ;(window as any).__devServerOverlayObserver = observer
  })
}

/**
 * Create a minimal valid PDF buffer for file upload tests.
 */
export function createTestPdfBuffer(): Buffer {
  return Buffer.from(
    '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n' +
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n' +
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n' +
      'xref\n0 4\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n' +
      'trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n206\n%%EOF',
  )
}

// KEYCLOAK_HOST is the variable the CI workflow exports (server, client build and tests share it)
const KEYCLOAK_ORIGIN = process.env.KEYCLOAK_HOST ?? 'http://localhost:8181'
const SERVER_ORIGIN = process.env.SERVER_URL ?? 'http://localhost:8180'

export { KEYCLOAK_ORIGIN, SERVER_ORIGIN }

/**
 * Logs a test user in without the user interface: takes a Keycloak access token (the dev realm allows the
 * password grant, and every seed user's password is its username) and exchanges it for an application
 * session. The session cookie lands in the context's cookie jar, so pages of that context are logged in
 * with a session of their own that no other test shares.
 */
export async function loginWithApi(context: BrowserContext, username: string) {
  // A fresh context has none of the "do not ask again" flags that the shared login setup stores, so the passkey
  // and profile picture prompts would open modals that cover the page under test.
  await context.addInitScript(
    (keys: string[]) => {
      keys.forEach((key) => localStorage.setItem(key, 'true'))
    },
    ['passkey_prompt_disabled', 'profile_picture_prompt_disabled'],
  )

  const tokenResponse = await context.request.post(
    `${KEYCLOAK_ORIGIN}/realms/thesis-management/protocol/openid-connect/token`,
    {
      form: {
        grant_type: 'password',
        client_id: 'thesis-management-app',
        username,
        password: username,
      },
    },
  )
  expect(tokenResponse.ok()).toBe(true)
  const { access_token: accessToken } = (await tokenResponse.json()) as { access_token: string }

  const sessionResponse = await context.request.post(`${SERVER_ORIGIN}/api/v2/auth/session`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  expect(sessionResponse.ok()).toBe(true)
}

/** Finds the application session cookie of a context (`__Host-sid` over https, `sid` over plain http). */
export async function getSessionCookie(context: BrowserContext) {
  return (await context.cookies()).find(
    (cookie) => cookie.name === 'sid' || cookie.name === '__Host-sid',
  )
}

/** Ends the context's own session on the server, so tests do not pile up sessions of the seed users. */
export async function logoutWithApi(context: BrowserContext) {
  const session = await context.request.get(`${SERVER_ORIGIN}/api/v2/auth/session`)

  if (!session.ok()) {
    return
  }

  const { csrfToken } = (await session.json()) as { csrfToken: string }
  await context.request.delete(`${SERVER_ORIGIN}/api/v2/auth/session`, {
    headers: { 'X-CSRF-Token': csrfToken },
  })
}

/**
 * Create a valid PDF buffer with a real "Abstract" section so the server's abstract
 * extractor can confidently extract it. The body contains a line-end hyphenation
 * ("com-" / "prehensive") that must be rejoined into "comprehensive", and a
 * "1 Introduction" heading that bounds the abstract.
 */
export function createAbstractTestPdfBuffer(): Buffer {
  const content =
    'BT /F1 14 Tf 72 720 Td (Abstract) Tj ET\n' +
    'BT /F1 10 Tf 72 695 Td (This thesis presents a com-) Tj ET\n' +
    'BT /F1 10 Tf 72 680 Td (prehensive evaluation of automated review systems.) Tj ET\n' +
    'BT /F1 14 Tf 72 650 Td (1 Introduction) Tj ET\n' +
    'BT /F1 10 Tf 72 625 Td (The introduction begins here with more detail.) Tj ET\n'

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}endstream`,
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf))
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })

  const xrefOffset = Buffer.byteLength(pdf)
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`

  return Buffer.from(pdf, 'latin1')
}

/** Waits for an element that may be missing, e.g. because a previous attempt has already changed the data. */
export async function appears(locator: Locator, timeout = 8_000): Promise<boolean> {
  return locator.waitFor({ timeout }).then(
    () => true,
    () => false,
  )
}

/** Message about the result of an action. Errors are in the page a second time, for screen readers, outside of this region. */
export function toast(page: Page, text: string | RegExp): Locator {
  return page.getByRole('region', { name: 'Notifications' }).getByText(text).last()
}

/** Confirms the open question. The confirming button repeats the action, such as "Delete school". */
export async function confirm(page: Page, action: string) {
  await page.getByRole('alertdialog').getByRole('button', { name: action, exact: true }).click()
}

interface ITestFile {
  name: string
  mimeType: string
  buffer: Buffer
}

/** Chooses a file in the open upload dialog and uploads it. */
export async function uploadInDialog(
  page: Page,
  title: string,
  file: ITestFile,
  action = 'Upload',
) {
  const dialog = page.getByRole('dialog', { name: title })
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  const upload = dialog.getByRole('button', { name: action, exact: true })
  await expect(upload).toBeDisabled()
  await dialog.locator('input[type="file"]').setInputFiles(file)
  await upload.click()
  await expect(dialog).toBeHidden({ timeout: 15_000 })
}

/** Chooses a file in a field of a form, unless the field already has one. */
export async function chooseFile(page: Page, label: string, file: ITestFile) {
  const field = page.getByRole('group', { name: label, exact: true })
  await expect(field).toBeVisible({ timeout: 15_000 })
  // A file from the server appears a moment after the field
  if (await appears(field.getByRole('button', { name: 'Remove file' }), 2_000)) return
  await field.locator('input[type="file"]').setInputFiles(file)
  await expect(field.getByRole('button', { name: 'Remove file' })).toBeVisible()
}
