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

  // The server needs a while to turn the text into rules, and then replaces the rules
  test('cannot be changed while the guidelines are processed', async () => {
    const isLocked = (name: string) => field(name).closest('form')?.hasAttribute('inert')

    await userEvent.type(field('Guidelines'), ' Use figures. ')
    expect(isLocked('Rule 1')).toBe(false)
    await press('Save changes')
    expect(isLocked('Guidelines')).toBe(true)
    expect(isLocked('Rule 1')).toBe(true)

    await answer({
      ...guidelines(['At least 8 sources']),
      rawGuidelines: 'Cite sources. Use figures.',
    })
    expect(field('Guidelines')).toHaveValue('Cite sources. Use figures.')
    expect(field('Rule 1')).toHaveValue('At least 8 sources')
    expect(isLocked('Rule 1')).toBe(false)
  })

  test('are saved although only spaces were added, which the server removes', async () => {
    await userEvent.type(field('Guidelines'), '  ')
    await press('Save changes')
    await answer(guidelines(['At least 6 sources']))
    expect(field('Guidelines')).toHaveValue('Cite sources.')
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()
  })

  test('removes blank rules after saving', async () => {
    await press('Add rule')
    await press('Save changes')
    await answer(guidelines(['At least 6 sources']))

    expect(screen.queryByRole('textbox', { name: 'Rule 2' })).not.toBeInTheDocument()
    expect(field('Rule 1')).toHaveValue('At least 6 sources')
  })
})
