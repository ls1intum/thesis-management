import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent } from '@/../test/render'
import KeycloakUserAutocomplete from './KeycloakUserAutocomplete'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))

const PEOPLE = [
  { username: 'ada', firstName: 'Ada', lastName: 'Lovelace', researchGroupId: 'group-1' },
  { username: 'turing', firstName: 'Alan', lastName: 'Turing', researchGroupId: 'group-2' },
  { username: 'hopper', firstName: 'Grace', lastName: 'Hopper', researchGroupId: null },
]

const search = async (researchGroupId?: string) => {
  render(
    <KeycloakUserAutocomplete
      label='Person'
      value={null}
      onChange={vi.fn()}
      researchGroupId={researchGroupId}
    />,
  )
  await userEvent.type(screen.getByRole('combobox', { name: 'Person' }), 'a')
  return screen.findByRole('option', { name: /Ada Lovelace/ })
}

const isDisabled = (name: RegExp) =>
  screen.getByRole('option', { name }).getAttribute('aria-disabled') === 'true'

describe('KeycloakUserAutocomplete', () => {
  beforeEach(() => {
    doRequest.mockReset()
    doRequest.mockImplementation((_url, _options, done: (response: unknown) => void) => {
      done({ ok: true, data: PEOPLE })
      return () => undefined
    })
  })

  test('only offers people without a group', async () => {
    await search()

    expect(isDisabled(/Ada Lovelace/)).toBe(true)
    expect(isDisabled(/Alan Turing/)).toBe(true)
    expect(isDisabled(/Grace Hopper/)).toBe(false)
  })

  test('also offers members of the given group', async () => {
    await search('group-1')

    expect(isDisabled(/Ada Lovelace/)).toBe(false)
    expect(isDisabled(/Alan Turing/)).toBe(true)
    expect(screen.getByText('Already in another research group')).toBeVisible()
    expect(isDisabled(/Grace Hopper/)).toBe(false)
  })
})
