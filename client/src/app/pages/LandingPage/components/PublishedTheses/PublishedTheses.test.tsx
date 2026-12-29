import { MemoryRouter } from 'react-router'
import { expect, test, vi } from 'vitest'

const thesis = { thesisId: 'th1', title: 'Anomaly Detection', type: 'MASTER' }

vi.mock('@/core/requests/request', () => ({
  doRequest: (_url: string, _options: unknown, respond: (response: unknown) => void) => {
    respond({
      ok: true,
      status: 200,
      data: { content: [thesis], totalElements: 1, totalPages: 1 },
    })
    return () => undefined
  },
}))
vi.mock('@/core/components/AuthenticatedFilePreview/AuthenticatedFilePreview', () => ({
  AuthenticatedFilePreview: ({ url }: { url: string }) => <div data-testid='preview'>{url}</div>,
}))
// The file does not exist any more after a deployment
vi.mock('@/thesis/components/ThesisData/ThesisData', () => {
  throw new Error('Failed to fetch dynamically imported module')
})

import { render, screen, userEvent, within } from '@/../test/render'
import PublishedTheses from './PublishedTheses'

test('the list and the file stay available when the details cannot be loaded', async () => {
  render(
    <MemoryRouter>
      <PublishedTheses
        search=''
        researchGroupIds={[]}
        types={[]}
        supervisorName={undefined}
        limit={10}
        layout='grid'
        isGroupFixed={false}
      />
    </MemoryRouter>,
  )
  await userEvent.click(screen.getByRole('button', { name: 'Anomaly Detection' }))

  const dialog = await screen.findByRole('dialog', { name: 'Anomaly Detection' })
  expect(
    await within(dialog).findByText(
      'The details could not be loaded. Reload the page to try again.',
    ),
  ).toBeVisible()
  expect(within(dialog).getByTestId('preview')).toBeVisible()
})
