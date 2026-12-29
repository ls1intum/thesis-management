import { describe, expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import type { Presentation } from '@/presentation/utils/presentation'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import ReplacePresentationModal from './ReplacePresentationModal'

const doRequest = vi.hoisted(() => vi.fn())

vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

describe('ReplacePresentationModal', () => {
  // The server accepts any text, and older presentations have links without a protocol
  test('saves a presentation whose stream link has no protocol', async () => {
    doRequest.mockResolvedValue({ ok: true, data: {} })
    const onClose = vi.fn()
    const presentation = {
      presentationId: 'presentation-1',
      thesisId: 'thesis-1',
      type: 'FINAL',
      visibility: 'PUBLIC',
      state: 'DRAFTED',
      location: 'Room 1',
      streamUrl: 'live.example.org/room',
      language: 'ENGLISH',
      scheduledAt: '2030-01-07T09:00:00Z',
    } as unknown as Presentation

    render(
      <ReplacePresentationModal
        opened
        onClose={onClose}
        thesis={{ thesisId: 'thesis-1', abstractText: 'Abstract' } as IThesis}
        presentation={presentation}
      />,
    )
    const location = await screen.findByRole('textbox', { name: 'Location' })
    await userEvent.clear(location)
    await userEvent.type(location, 'Room 2')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(doRequest).toHaveBeenCalledWith(
      '/v2/theses/thesis-1/presentations/presentation-1',
      expect.objectContaining({
        data: expect.objectContaining({ location: 'Room 2', streamUrl: 'live.example.org/room' }),
      }),
    )
  })
})
