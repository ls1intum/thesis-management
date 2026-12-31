import { expect, test, vi } from 'vitest'
import { render, screen, userEvent, waitFor } from '@/../test/render'
import { ThesisContext } from '@/thesis/providers/ThesisProvider/context'
import type { IThesis } from '@/thesis/requests/responses/thesis'
import EditDetailsModal from './EditDetailsModal'

const doRequest = vi.hoisted(() => vi.fn())
vi.mock('@/core/requests/request', () => ({ doRequest }))
vi.mock('@/core/utils/notification', () => ({
  showSimpleError: vi.fn(),
  showSimpleSuccess: vi.fn(),
}))

const LIMIT_MESSAGE = 'Use at most 2000 characters.'
const textOf = (length: number) => `<p>${'a'.repeat(length)}</p>`

const open = (abstractText: string) => {
  doRequest.mockReset().mockResolvedValue({ ok: true, data: {} })
  render(
    <ThesisContext
      value={{
        thesis: {
          thesisId: 't1',
          title: 'Code Review',
          language: 'ENGLISH',
          abstractText,
        } as IThesis,
        access: { student: true, supervisor: false, examiner: false, configuration: false },
        updateThesis: () => undefined,
      }}
    >
      <EditDetailsModal opened onClose={() => undefined} />
    </ThesisContext>,
  )
}

const typeInAbstract = async (text: string) => {
  const editor = screen.getByRole('textbox', { name: /^Abstract/ })
  const { editor: tiptap } = editor as unknown as {
    editor: { commands: { setContent: (html: string, options: object) => void } }
  }
  await waitFor(() => tiptap.commands.setContent(text, { emitUpdate: true }))
}
const save = () => userEvent.click(screen.getByRole('button', { name: 'Save details' }))

// An abstract that was taken from the thesis can be longer than the limit
test('A stored text that is too long already does not keep anybody from saving', async () => {
  open(textOf(2100))
  await typeInAbstract(textOf(2050))
  await save()
  await waitFor(() => expect(doRequest).toHaveBeenCalled())
  expect(screen.queryByText(LIMIT_MESSAGE)).not.toBeInTheDocument()
})

test('A text cannot become longer than the limit', async () => {
  open(textOf(10))
  await typeInAbstract(textOf(2001))
  await save()
  expect(await screen.findByText(LIMIT_MESSAGE)).toBeVisible()
  expect(doRequest).not.toHaveBeenCalled()
})
