import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders, screen, userEvent, waitFor } from '@/../test/render'
import type { IApplication } from '@/core/application/requests/responses/application'
import { AcceptApplicationDialog } from './AcceptApplicationDialog'

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/format', async (original) => ({
  ...(await original<object>()),
  getDefaultLanguage: () => 'ENGLISH',
}))

const person = (name: string) => ({ userId: `id-${name}`, firstName: name, lastName: 'Test' })

const suggested = {
  applicationId: 'a1',
  user: { ...person('Sam'), studyDegree: 'MASTER' },
  thesisTitle: 'My own idea',
  researchGroup: { id: 'g1', name: 'ASE', head: person('Head') },
} as unknown as IApplication

const forTopic = {
  ...suggested,
  thesisTitle: null,
  // Somebody who studies for a master's degree can still have applied for something else
  thesisType: 'BACHELOR',
  topic: {
    topicId: 't1',
    title: 'Code review',
    examiners: [person('Emma')],
    supervisors: [person('Ada'), person('Ben')],
  },
} as unknown as IApplication

const onAccepted = vi.fn()
const onClose = vi.fn()

const accept = async (application: IApplication) => {
  renderWithProviders(
    <AcceptApplicationDialog
      application={application}
      opened
      onClose={onClose}
      onAccepted={onAccepted}
    />,
  )
  await userEvent.click(await screen.findByRole('button', { name: 'Accept application' }))
}

beforeEach(() => {
  vi.clearAllMocks()
  doRequest.mockResolvedValue({ ok: true, status: 200, data: [suggested] })
})

describe('AcceptApplicationDialog', () => {
  it('suggests the details of the topic and the type the student applied for', async () => {
    await accept(forTopic)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(doRequest).toHaveBeenCalledWith('/v2/applications/a1/accept', {
      method: 'PUT',
      requiresAuth: true,
      data: {
        thesisTitle: 'Code review',
        thesisType: 'BACHELOR',
        language: 'ENGLISH',
        supervisorIds: ['id-Ada', 'id-Ben'],
        examinerIds: ['id-Emma'],
        notifyUser: true,
        closeTopic: false,
      },
    })
    expect(onAccepted).toHaveBeenCalledWith(suggested)
  })

  it('uses the study degree and the head of the group without a topic, and asks for the rest', async () => {
    await accept(suggested)

    expect(screen.getByRole('textbox', { name: /Thesis title/ })).toHaveValue('My own idea')
    expect(screen.getByRole('combobox', { name: /Thesis type/ })).toHaveTextContent(/master/i)
    expect(screen.getByText('Head Test')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Close topic' })).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Supervisors' })).toHaveAccessibleDescription(
      'Choose at least one supervisor',
    )
    expect(doRequest).not.toHaveBeenCalled()
  })
})
