import type { ComponentProps } from 'react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, test, vi } from 'vitest'
import { render, screen, userEvent, within } from '@/../test/render'
import type { IApplicationsContext } from '@/core/application/providers/ApplicationsProvider/context'
import { ApplicationsContext } from '@/core/application/providers/ApplicationsProvider/context'
import type { IApplication } from '@/core/application/requests/responses/application'
import { ApplicationState } from '@/core/application/requests/responses/application'
import ApplicationsTable from './ApplicationsTable'

const application = {
  applicationId: 'a1',
  user: { userId: '1', firstName: 'Ada', lastName: 'Lovelace' },
  thesisTitle: 'Automated Code Review',
  thesisType: 'MASTER',
  state: ApplicationState.NOT_ASSESSED,
  createdAt: '2026-12-01T10:00:00Z',
  researchGroup: { id: 'g1', name: 'Applied Software Engineering' },
} as unknown as IApplication

const setSort = vi.fn()

const renderTable = (
  applications: IApplication[] | undefined,
  props: Partial<ComponentProps<typeof ApplicationsTable>> = {},
) =>
  render(
    <MemoryRouter>
      <ApplicationsContext
        value={
          {
            applications: applications && {
              content: applications,
              totalElements: applications.length,
            },
            sort: { column: 'createdAt', direction: 'desc' },
            setSort,
            page: 0,
            setPage: vi.fn(),
            limit: 10,
          } as unknown as IApplicationsContext
        }
      >
        <ApplicationsTable
          columns={['title', 'student', 'state', 'type', 'reviewed', 'created']}
          {...props}
        />
      </ApplicationsContext>
    </MemoryRouter>,
  )

beforeEach(() => {
  vi.clearAllMocks()
})

test('links to the application', () => {
  renderTable([application], { linkTo: ({ applicationId }) => `/applications/${applicationId}` })
  const row = screen.getByRole('row', { name: /Automated Code Review/ })
  expect(within(row).getByRole('link', { name: 'Automated Code Review' })).toHaveAttribute(
    'href',
    '/applications/a1',
  )
  for (const text of ['Ada Lovelace', 'Not assessed', 'Master Thesis']) {
    expect(within(row).getByText(text)).toBeVisible()
  }
})

test('opens an application with a button or a click on the row', async () => {
  const onOpen = vi.fn()
  renderTable([application], { onOpen })
  await userEvent.click(screen.getByRole('button', { name: 'Automated Code Review' }))
  await userEvent.click(screen.getByText('Master Thesis'))
  expect(onOpen.mock.calls).toEqual([[application], [application]])
})

test('sorts by date', async () => {
  renderTable([application])
  expect(screen.getByRole('columnheader', { name: 'Submitted' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Submitted' }))
  expect(setSort).toHaveBeenCalledWith({ column: 'createdAt', direction: 'asc' })

  await userEvent.click(screen.getByRole('button', { name: 'Reviewed' }))
  expect(setSort).toHaveBeenCalledWith(expect.objectContaining({ column: 'reviewedAt' }))
})

test('says that applications are loading and when there are none', () => {
  const { unmount } = renderTable(undefined)
  expect(screen.getByRole('status')).toHaveTextContent('Loading applications')
  unmount()
  renderTable([])
  expect(screen.getByText('No applications to show')).toBeVisible()
})
