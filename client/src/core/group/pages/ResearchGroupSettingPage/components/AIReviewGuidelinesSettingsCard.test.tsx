import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent } from '@/../test/render'
import SaveBar from '@/core/components/SaveBar/SaveBar'
import type { IResearchGroupGuidelines } from '@/core/group/requests/responses/researchGroupGuidelines'
import AIReviewGuidelinesSettingsCard from './AIReviewGuidelinesSettingsCard'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const guidelines = (rules: string[]) =>
  ({
    status: 'ready',
    rawGuidelines: 'Cite sources.',
    overview: 'Be fair.',
    categories: [{ category: 'SOURCES', displayName: 'Sources', rules }],
  }) as unknown as IResearchGroupGuidelines

/** Answers the request that is being saved. */
let finish: (response: object) => void

const answer = (data: IResearchGroupGuidelines) => act(async () => finish({ ok: true, data }))

const field = (name: string) => screen.getByRole('textbox', { name })
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

describe('AIReviewGuidelinesSettingsCard', () => {
  beforeEach(() => {
    doRequest.mockImplementation(
      (_url: string, _options: object, done?: (response: object) => void) => {
        if (!done) {
          return new Promise((resolve) => (finish = resolve))
        }
        done({ ok: true, data: guidelines(['At least 6 sources']) })
        return () => undefined
      },
    )
    render(
      <>
        <AIReviewGuidelinesSettingsCard />
        <SaveBar />
      </>,
    )
  })

  // The server needs a while to turn the text into rules
  test('keeps what is added to the guidelines while they are processed', async () => {
    await userEvent.type(field('Guidelines'), ' Use figures.')
    await press('Save changes')
    await userEvent.type(field('Guidelines'), ' Number them.')
    await answer({
      ...guidelines(['At least 8 sources']),
      rawGuidelines: 'Cite sources. Use figures.',
    })

    expect(field('Guidelines')).toHaveValue('Cite sources. Use figures. Number them.')
    expect(field('Rule 1')).toHaveValue('At least 8 sources')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
  })

  test('keeps a rule that is changed while the rules are saved', async () => {
    await press('Add rule')
    await press('Save changes')
    await userEvent.type(field('Rule 2'), 'No blogs')
    await answer(guidelines(['At least 6 sources']))

    expect(field('Rule 2')).toHaveValue('No blogs')
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
  })

  test('removes blank rules after saving', async () => {
    await press('Add rule')
    await press('Save changes')
    await answer(guidelines(['At least 6 sources']))

    expect(screen.queryByRole('textbox', { name: 'Rule 2' })).not.toBeInTheDocument()
    expect(field('Rule 1')).toHaveValue('At least 6 sources')
  })
})
