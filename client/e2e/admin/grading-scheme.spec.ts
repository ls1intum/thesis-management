import { Page, Locator } from '@playwright/test'
import { test, expect } from '../resource-lock'
import {
  appears,
  authStatePath,
  fillRichTextEditor,
  hideDevServerOverlay,
  navigateTo,
  navigateToDetail,
  toast,
} from '../helpers'

// DSA group (a000-000000000002) has a default grading scheme in seed data
const DSA_GROUP_ID = '00000000-0000-4000-a000-000000000002'
const DSA_SETTINGS_URL = `/research-groups/${DSA_GROUP_ID}`

// ASE group (a000-000000000001) has no grading scheme
const ASE_GROUP_ID = '00000000-0000-4000-a000-000000000001'
const ASE_SETTINGS_URL = `/research-groups/${ASE_GROUP_ID}`

// Thesis d000-0003: ASSESSED state, student3, supervisor2, examiner2 (DSA group)
const THESIS_ID = '00000000-0000-4000-d000-000000000003'
const THESIS_URL = `/theses/${THESIS_ID}`
const THESIS_TITLE = 'Online Anomaly Detection in IoT Sensor Streams'

/** Section with the grading scheme on the settings page. */
function gradingSchemeSection(page: Page): Locator {
  return page.getByRole('region', { name: 'Grading scheme', exact: true })
}

const nameField = (section: Locator, position: number) =>
  section.getByRole('textbox', { name: `Name of component ${position}`, exact: true })

const weightField = (section: Locator, component: string) =>
  section.getByRole('textbox', { name: `Weight of ${component} in percent`, exact: true })

/** Rows of the components, without the one with the column titles. */
const componentRows = (section: Locator) => section.locator('tbody').getByRole('row')

/** Opens a settings page and returns the section with the grading scheme. */
async function openGradingScheme(page: Page, url: string) {
  await navigateTo(page, url)
  await hideDevServerOverlay(page)
  const section = gradingSchemeSection(page)
  await expect(section).toBeVisible({ timeout: 30_000 })
  return section
}

test.describe('Grading Scheme Settings - Admin', () => {
  test.use({ storageState: authStatePath('admin') })

  test('DSA group shows seeded grading scheme components with correct weights', async ({
    page,
  }) => {
    const section = await openGradingScheme(page, DSA_SETTINGS_URL)

    await expect(componentRows(section)).toHaveCount(3)
    await expect(nameField(section, 1)).toHaveValue('Thesis Content')
    await expect(nameField(section, 2)).toHaveValue('Methodology')
    await expect(nameField(section, 3)).toHaveValue('Presentation')
    await expect(weightField(section, 'Thesis Content')).toHaveValue('40')
    await expect(weightField(section, 'Methodology')).toHaveValue('30')
    await expect(weightField(section, 'Presentation')).toHaveValue('30')
    await expect(section.getByText('Total without bonus: 100%')).toBeVisible()

    // None of them is a bonus
    await expect(section.getByRole('checkbox', { checked: true })).toHaveCount(0)

    // There is nothing to save yet
    await expect(section.getByRole('button', { name: 'Save grading scheme' })).toBeDisabled()
  })

  test('can add a new grading scheme to a group without one', async ({ page }) => {
    let section = await openGradingScheme(page, ASE_SETTINGS_URL)

    // Remove the components of earlier runs. The name is different, so that there is something to save.
    let count = await componentRows(section).count()
    const name =
      count > 0 && (await nameField(section, 1).inputValue()) === 'Research Quality'
        ? 'Quality of the research'
        : 'Research Quality'
    while (count > 0) {
      await section
        .getByRole('button', { name: /^Remove / })
        .first()
        .click()
      count -= 1
      await expect(componentRows(section)).toHaveCount(count)
    }

    await section.getByRole('button', { name: 'Add component' }).click()
    await nameField(section, 1).fill(name)
    await weightField(section, name).fill('100')
    await section.getByRole('button', { name: 'Save grading scheme' }).click()
    await expect(toast(page, 'Grading scheme saved.')).toBeVisible({ timeout: 10_000 })

    // The component is still there after a reload
    section = await openGradingScheme(page, ASE_SETTINGS_URL)
    await expect(componentRows(section)).toHaveCount(1)
    await expect(nameField(section, 1)).toHaveValue(name)
    await expect(weightField(section, name)).toHaveValue('100')
  })

  test('a scheme can only be saved when the weights add up to 100%', async ({ page }) => {
    const section = await openGradingScheme(page, DSA_SETTINGS_URL)
    const weight = weightField(section, 'Thesis Content')
    await expect(weight).toHaveValue('40')

    // 10 + 30 + 30 = 70
    await weight.fill('10')
    const problem = section.getByText(/add up to 70%/)
    await expect(problem).toBeVisible()
    await section.getByRole('button', { name: 'Save grading scheme' }).click()
    await expect(section.getByRole('alert')).toContainText('add up to 70%')

    await weight.fill('40')
    await expect(problem).toBeHidden()

    // Without the last component 40 + 30 = 70 are left
    await section.getByRole('button', { name: 'Remove Presentation' }).click()
    await expect(componentRows(section)).toHaveCount(2)
    await expect(problem).toBeVisible()
  })
})

test.describe('Grading Scheme Settings - Access Control', () => {
  test.use({ storageState: authStatePath('supervisor') })

  test('a supervisor who does not manage the group cannot open the settings', async ({ page }) => {
    await navigateTo(page, ASE_SETTINGS_URL)

    await expect(page.getByText('You do not have access to this page')).toBeVisible({
      timeout: 30_000,
    })
    await expect(gradingSchemeSection(page)).toHaveCount(0)
  })
})

/**
 * Opens a phase of the thesis and the dialog behind one of its buttons.
 *
 * The thesis-grading-workflow file shares this thesis via the worker-scoped resource lock and may have run
 * before. If it has completed the thesis, nothing can be changed anymore and there is no dialog.
 */
async function openThesisDialog(page: Page, phase: string, button: RegExp) {
  await navigateToDetail(
    page,
    `${THESIS_URL}?phase=${phase}`,
    page.getByRole('heading', { name: THESIS_TITLE }),
  )
  await hideDevServerOverlay(page)

  const opener = page.getByRole('button', { name: button })
  if (!(await appears(opener, 5_000))) {
    return undefined
  }

  await opener.click()
  const dialog = page.getByRole('dialog', { name: button })
  await expect(dialog).toBeVisible({ timeout: 10_000 })
  return dialog
}

/** The assessment on the page, not in the dialog. */
async function expectSubmittedComponents(page: Page) {
  const components = page.getByRole('table', { name: 'Grade components' })
  await expect(components).toBeVisible({ timeout: 15_000 })
  await expect(components.getByRole('row', { name: /Thesis Content.*40 %/ })).toBeVisible()
  await expect(components.getByRole('row', { name: /Methodology.*30 %/ })).toBeVisible()
  await expect(components.getByRole('row', { name: /Presentation.*30 %/ })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Calculated grade' })).toBeVisible()
}

test.describe.serial('Assessment with Grade Components', () => {
  // A German browser takes a point for a thousands separator, and still both decimal signs have to work
  test.use({ storageState: authStatePath('examiner2'), locale: 'de-DE' })

  test('examiner sees pre-filled grade components with correct weights from research group scheme', async ({
    page,
  }) => {
    const dialog = await openThesisDialog(page, 'assessment', /^(Add|Edit) assessment$/)

    if (!dialog) {
      await expectSubmittedComponents(page)
      return
    }

    for (const [number, name, weight] of [
      [1, 'Thesis Content', '40'],
      [2, 'Methodology', '30'],
      [3, 'Presentation', '30'],
    ] as const) {
      const component = dialog.getByRole('group', { name: `Component ${number}`, exact: true })
      await expect(component.getByRole('textbox', { name: 'Name' })).toHaveValue(name, {
        timeout: 15_000,
      })
      await expect(component.getByRole('textbox', { name: 'Weight in %' })).toHaveValue(weight)
    }
    await expect(dialog.getByRole('group', { name: 'Component 4', exact: true })).toHaveCount(0)
  })

  test('examiner can submit assessment with grade components and see calculated grade', async ({
    page,
  }) => {
    test.setTimeout(120_000)

    const dialog = await openThesisDialog(page, 'assessment', /^(Add|Edit) assessment$/)

    if (!dialog) {
      await expectSubmittedComponents(page)
      return
    }

    await fillRichTextEditor(
      page,
      'Summary',
      'Comprehensive analysis of anomaly detection.',
      dialog,
    )
    await fillRichTextEditor(page, 'Strengths', 'Strong methodology and experiments.', dialog)
    await fillRichTextEditor(page, 'Weaknesses', 'Limited related work discussion.', dialog)

    const grades = ['1.3', '1,7', '2.0']
    for (const [index, grade] of grades.entries()) {
      await dialog
        .getByRole('group', { name: `Component ${index + 1}`, exact: true })
        .getByRole('textbox', { name: 'Grade' })
        .fill(grade)
    }

    // 1.3 * 40% + 1.7 * 30% + 2.0 * 30% = 1.63
    await expect(dialog.getByText('Calculated grade: 1.6')).toBeVisible()
    await expect(dialog.getByRole('textbox', { name: 'Grade suggestion' })).not.toHaveValue('')

    await dialog.getByRole('button', { name: 'Submit assessment' }).click()
    await expect(dialog).toBeHidden({ timeout: 15_000 })
    await expect(toast(page, 'Assessment submitted successfully')).toBeVisible({ timeout: 10_000 })
    await expectSubmittedComponents(page)
  })

  test('final grade modal shows calculated grade hint from assessment', async ({ page }) => {
    const dialog = await openThesisDialog(page, 'grade', /^(Add|Edit) final grade$/)

    if (!dialog) {
      await expect(page.getByText(/final grade/i).first()).toBeVisible({ timeout: 5_000 })
      return
    }

    const hint = dialog.getByText(/The grade calculated from the assessment is/)
    await expect(hint).toBeVisible()
    const calculatedGrade = parseFloat(
      (await hint.textContent())?.match(/is ([\d.]+)\.$/)?.[1] ?? '',
    )
    expect(calculatedGrade).toBeGreaterThanOrEqual(1.0)
    expect(calculatedGrade).toBeLessThanOrEqual(5.0)

    // A grade that is far away from it needs a second look
    const deviatingGrade = calculatedGrade <= 3.0 ? calculatedGrade + 1.0 : calculatedGrade - 1.0
    await dialog.getByRole('textbox', { name: 'Final grade' }).fill(deviatingGrade.toFixed(1))
    await expect(dialog.getByText(/more than 0\.3 away from the calculated grade/)).toBeVisible()
  })
})
