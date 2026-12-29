import { useState } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, userEvent, waitFor, within } from '@/../test/render'
import FileElement from '@/core/components/FileElement/FileElement'
import UploadArea from '@/core/components/UploadArea/UploadArea'
import { UploadFileButton } from '@/core/components/UploadFileButton/UploadFileButton'

const MB = 1024 * 1024
const pdf = (name = 'cv.pdf', size = 10) =>
  new File(['x'.repeat(size)], name, { type: 'application/pdf' })

const Area = ({ onChange }: { onChange?: (file?: File) => void }) => {
  const [file, setFile] = useState<File>()
  return (
    <UploadArea
      label='CV'
      required
      accept='pdf'
      maxSize={MB}
      value={file}
      onChange={(next) => {
        setFile(next)
        onChange?.(next)
      }}
    />
  )
}

const input = (container: ParentNode = document) =>
  container.querySelector<HTMLInputElement>('input[type="file"]')!

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:document')
  URL.revokeObjectURL = vi.fn()
})

describe('UploadArea', () => {
  it('has a name, says what is accepted and can be reached with the keyboard', async () => {
    render(<Area />)
    expect(screen.getByRole('group', { name: 'CV' })).toBeInTheDocument()
    expect(input()).toHaveAccessibleName(/^CV.*Choose a file/)
    expect(input()).toHaveAccessibleDescription('PDF, up to 1 MB')
    await userEvent.tab()
    expect(input()).toHaveFocus()
  })

  it('shows a chosen file, which can be removed again', async () => {
    render(<Area />)
    await userEvent.upload(input(), pdf())
    expect(await screen.findByTitle('cv.pdf')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Remove file' }))
    expect(screen.queryByTitle('cv.pdf')).toBeNull()
    await waitFor(() => expect(input()).toHaveFocus())
  })

  it('shows what the form says about it, unless a file was refused', async () => {
    const user = userEvent.setup({ applyAccept: false })
    render(
      <UploadArea
        label='CV'
        accept='pdf'
        maxSize={MB}
        value={undefined}
        onChange={vi.fn()}
        error='Choose your CV.'
      />,
    )
    expect(input()).toBeInvalid()
    expect(input()).toHaveAccessibleDescription('PDF, up to 1 MB Choose your CV.')

    await user.upload(input(), pdf('scan.pdf', MB + 1))
    expect(screen.queryByText('Choose your CV.')).toBeNull()
    expect(input()).toHaveAccessibleDescription(/"scan.pdf" is larger than 1 MB/)
  })

  it('takes no other file while the stored one is loading, and says that it does', async () => {
    const onChange = vi.fn()
    const area = (loading: boolean) => (
      <UploadArea
        label='CV'
        accept='pdf'
        maxSize={MB}
        value={undefined}
        onChange={onChange}
        loading={loading}
      />
    )
    const { rerender } = render(area(true))
    expect(input()).toHaveAccessibleName('CV Loading your stored file')
    expect(input()).toHaveAttribute('aria-disabled', 'true')

    // false: the browser does not open its window to choose a file
    expect(fireEvent.click(input())).toBe(false)
    fireEvent.change(input(), { target: { files: [pdf()] } })
    fireEvent.drop(screen.getByText('Loading your stored file'), {
      dataTransfer: { files: [pdf()], types: ['Files'] },
    })
    expect(onChange).not.toHaveBeenCalled()

    rerender(area(false))
    fireEvent.change(input(), { target: { files: [pdf()] } })
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('takes a dropped file', async () => {
    const onChange = vi.fn()
    render(<Area onChange={onChange} />)
    const file = pdf()
    fireEvent.drop(screen.getByText(/Choose a file/), {
      dataTransfer: { files: [file], types: ['Files'] },
    })
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(file))
  })

  it('explains why a file is refused, until another one fits', async () => {
    const onChange = vi.fn()
    const user = userEvent.setup({ applyAccept: false })
    render(<Area onChange={onChange} />)

    await user.upload(input(), pdf('scan.pdf', MB + 1))
    expect(screen.getByRole('alert')).toHaveTextContent('"scan.pdf" is larger than 1 MB.')

    await user.upload(input(), new File(['x'], 'cv.docx', { type: 'application/msword' }))
    expect(screen.getByRole('alert')).toHaveTextContent('"cv.docx" is not a PDF.')
    expect(onChange).not.toHaveBeenCalled()

    await user.upload(input(), pdf())
    expect(screen.queryByRole('alert')).toBeNull()
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('accepts a file of exactly the largest size, and one whose type the browser does not know', async () => {
    const onChange = vi.fn()
    render(<Area onChange={onChange} />)
    fireEvent.change(input(), { target: { files: [pdf('full.pdf', MB)] } })
    expect(onChange).toHaveBeenCalledTimes(1)
    fireEvent.change(input(), { target: { files: [new File(['x'], 'Thesis.PDF')] } })
    expect(onChange).toHaveBeenCalledTimes(2)
  })
})

describe('UploadFileButton', () => {
  const open = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Upload thesis' }))
    return screen.findByRole('dialog', { name: 'Upload thesis' })
  }

  it('uploads the chosen file and closes', async () => {
    const user = userEvent.setup()
    const onUpload = vi.fn(() => Promise.resolve())
    render(
      <UploadFileButton accept='pdf' maxSize={MB} onUpload={onUpload}>
        Upload thesis
      </UploadFileButton>,
    )

    const dialog = await open(user)
    const upload = within(dialog).getByRole('button', { name: 'Upload' })
    expect(upload).toBeDisabled()
    const file = pdf('thesis.pdf')
    await user.upload(input(dialog), file)
    await user.click(upload)

    expect(onUpload).toHaveBeenCalledExactlyOnceWith(file)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('keeps the dialog and the file when the upload fails', async () => {
    const user = userEvent.setup()
    render(
      <UploadFileButton accept='pdf' maxSize={MB} onUpload={() => Promise.resolve(false)}>
        Upload thesis
      </UploadFileButton>,
    )

    const dialog = await open(user)
    await user.upload(input(dialog), pdf('thesis.pdf'))
    await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

    await waitFor(() =>
      expect(within(dialog).getByRole('button', { name: 'Upload' })).toBeEnabled(),
    )
    expect(within(dialog).getByTitle('thesis.pdf')).toBeInTheDocument()
  })

  it('starts without a file when it opens again', async () => {
    const user = userEvent.setup()
    render(
      <UploadFileButton accept='pdf' maxSize={MB} onUpload={vi.fn()}>
        Upload thesis
      </UploadFileButton>,
    )

    const dialog = await open(user)
    await user.upload(input(dialog), pdf('thesis.pdf'))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    const again = await open(user)
    expect(within(again).queryByTitle('thesis.pdf')).toBeNull()
  })
})

describe('FileElement', () => {
  it('shows the name, the size when it is known, and the actions', () => {
    const { rerender } = render(
      <FileElement
        name='notes.pdf'
        size={1.5 * MB}
        actions={<button type='button'>Remove</button>}
      />,
    )
    expect(screen.getByText('notes.pdf')).toBeInTheDocument()
    expect(screen.getByText('1.50 MB')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Remove' })).toBeInTheDocument()

    rerender(<FileElement name='notes.pdf' />)
    expect(screen.queryByText(/MB/)).toBeNull()
  })
})
