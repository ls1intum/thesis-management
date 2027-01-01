import { useState, Activity } from 'react'
import type { Editor } from '@tiptap/react'
import { describe, expect, test, vi } from 'vitest'
import { act, fireEvent, render, screen, userEvent, waitFor } from '@/../test/render'
import { richTextExtensions } from './extensions'
import { RichText } from './RichText'
import { RichTextField } from './RichTextField'

describe('RichText', () => {
  test('shows formatted text', () => {
    render(<RichText value='<p>Some <strong>bold</strong> text</p><ul><li>One</li></ul>' />)
    expect(screen.getByText('bold').tagName).toBe('STRONG')
    expect(screen.getByRole('listitem')).toHaveTextContent('One')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  test('drops everything the editor does not know, such as scripts', () => {
    const { container } = render(
      <RichText
        value={
          '<p onclick="alert(1)">Text<img src="x" onerror="alert(1)"></p><script>alert(1)</script>' +
          '<iframe src="https://example.org"></iframe><a href="javascript:alert(1)">Click</a>'
        }
      />,
    )
    expect(container).toHaveTextContent('Text')
    expect(
      container.querySelector('img, script, iframe, [onclick], [href^="javascript"]'),
    ).toBeNull()
  })

  test('opens links in a new tab', () => {
    render(<RichText value='<p><a href="https://example.org">Paper</a></p>' />)
    const link = screen.getByRole('link', { name: 'Paper' })
    expect(link).toHaveAttribute('href', 'https://example.org')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
  })

  test('shows nothing for a missing text', () => {
    const { container } = render(<RichText value={undefined} />)
    expect(container).toBeEmptyDOMElement()
  })
})

const onChange = vi.fn()
const onBlur = vi.fn()

const Field = (props: { initial?: string; error?: string; maxLength?: number }) => {
  const [value, setValue] = useState(props.initial ?? '')
  return (
    <>
      <RichTextField
        label='Motivation'
        hint='Why this topic?'
        required
        error={props.error}
        maxLength={props.maxLength}
        value={value}
        onBlur={onBlur}
        onChange={(next) => {
          onChange(next)
          setValue(next)
        }}
      />
      <button onClick={() => setValue('<p>Restored</p>')}>Restore</button>
    </>
  )
}

const text = () => screen.getByRole('textbox', { name: /^Motivation/ })
// jsdom has no layout, so typing goes through the editor that tiptap attaches to its element
const editor = () => (text() as unknown as { editor: Editor }).editor
const type = (content: string) => act(() => void editor().commands.insertContent(content))

describe('RichTextField', () => {
  test('has a name, a hint and says that it is required', () => {
    onChange.mockClear()
    render(<Field initial='<p>Hello</p>' />)
    expect(text()).toHaveTextContent('Hello')
    expect(text()).toHaveAttribute('aria-multiline', 'true')
    expect(text()).toBeRequired()
    expect(text()).toHaveAccessibleDescription('Why this topic?')
    expect(onChange).not.toHaveBeenCalled()
  })

  test.each([
    ['example.com', 'https://example.com'],
    ['http://insecure.example', 'http://insecure.example'],
  ])('links the pasted address %s to %s', (pasted, href) => {
    render(<Field initial='<p>Hello</p>' />)
    // jsdom has no ClipboardEvent, which pasteText would create itself
    act(() => void editor().view.pasteText(pasted, new Event('paste') as ClipboardEvent))
    expect(screen.getByText(pasted).closest('a')).toHaveAttribute('href', href)
  })

  test('shows the message instead of the hint', () => {
    render(<Field error='Write a few sentences.' />)
    expect(text()).toHaveAccessibleDescription('Write a few sentences.')
    expect(text()).toHaveAttribute('aria-invalid', 'true')
  })

  test('reports the formatted text, and nothing for an empty one', () => {
    render(<Field />)
    type('Because')
    expect(onChange).toHaveBeenLastCalledWith('<p>Because</p>')
    act(() => void editor().commands.clearContent(true))
    expect(onChange).toHaveBeenLastCalledWith('')
  })

  test('follows a value that changes from outside without reporting it', async () => {
    render(<Field initial='<p>Draft</p>' />)
    onChange.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    expect(text()).toHaveTextContent('Restored')
    expect(onChange).not.toHaveBeenCalled()
  })

  test('counts the characters', () => {
    render(<Field initial='<p>Four</p>' maxLength={10} />)
    expect(screen.getByText('4 / 10')).toBeInTheDocument()
    type(' more')
    expect(screen.getByText('9 / 10')).toBeInTheDocument()
  })

  test('formats the selection and shows which formats are active', async () => {
    render(<Field initial='<p>Text</p>' />)
    const bold = screen.getByRole('button', { name: 'Bold' })
    expect(bold).toHaveAttribute('aria-pressed', 'false')
    act(() => void editor().commands.selectAll())
    await userEvent.click(bold)
    expect(onChange).toHaveBeenLastCalledWith('<p><strong>Text</strong></p>')
    expect(bold).toHaveAttribute('aria-pressed', 'true')
  })

  test('keeps the focus in the text when a button is clicked, so typing can go on', () => {
    render(<Field />)
    for (const name of ['Bold', 'Link']) {
      // false: the browser does not move the focus
      expect(fireEvent.mouseDown(screen.getByRole('button', { name }))).toBe(false)
    }
  })

  test('is one stop for the Tab key, and arrow keys move between the buttons', () => {
    render(<Field />)
    const toolbar = screen.getByRole('toolbar', { name: 'Formatting' })
    const buttons = [...toolbar.querySelectorAll('button')]
    expect(buttons.filter((button) => button.tabIndex === 0)).toEqual([buttons[0]])
    buttons[0].focus()
    fireEvent.keyDown(buttons[0], { key: 'ArrowRight' })
    expect(buttons[1]).toHaveFocus()
    expect(buttons[1].tabIndex).toBe(0)
    expect(buttons[0].tabIndex).toBe(-1)
    fireEvent.keyDown(buttons[1], { key: 'End' })
    expect(buttons.at(-1)).toHaveFocus()
    fireEvent.keyDown(buttons[buttons.length - 1], { key: 'ArrowRight' })
    expect(buttons[0]).toHaveFocus()
  })

  test('adds a link, completes its address and removes it again', async () => {
    render(<Field initial='<p>Paper</p>' />)
    act(() => void editor().commands.selectAll())
    await userEvent.click(screen.getByRole('button', { name: 'Link' }))
    await userEvent.type(await screen.findByLabelText('Address'), 'example.org{Enter}')
    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(
        expect.stringMatching(/<a [^>]*href="https:\/\/example\.org"[^>]*>Paper<\/a>/),
      ),
    )
    await waitFor(() => expect(screen.queryByLabelText('Address')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Link' }))
    expect(await screen.findByLabelText('Address')).toHaveValue('https://example.org')
    await userEvent.click(screen.getByRole('button', { name: 'Remove link' }))
    expect(onChange).toHaveBeenLastCalledWith('<p>Paper</p>')
  })

  test.each(['ctrlKey', 'metaKey'])('opens the form for a link with K and %s', async (key) => {
    render(<Field initial='<p>Text</p>' />)
    fireEvent.keyDown(screen.getByRole('textbox', { name: /Motivation/ }), {
      key: 'k',
      [key]: true,
    })
    expect(await screen.findByRole('textbox', { name: 'Address' })).toBeVisible()
  })

  test('refuses an address that cannot be a link and says so', async () => {
    render(<Field initial='<p>Paper</p>' />)
    act(() => void editor().commands.selectAll())
    onChange.mockClear()
    await userEvent.click(screen.getByRole('button', { name: 'Link' }))
    const address = await screen.findByLabelText('Address')
    await userEvent.type(address, 'example.org:8080/page{Enter}')
    expect(address).toHaveAccessibleDescription(
      'Enter an address that starts with https:// or mailto:.',
    )
    expect(onChange).not.toHaveBeenCalled()

    await userEvent.clear(address)
    await userEvent.type(address, 'https://example.org:8080/page{Enter}')
    await waitFor(() =>
      expect(onChange).toHaveBeenLastCalledWith(
        expect.stringContaining('href="https://example.org:8080/page"'),
      ),
    )
  })

  test('does not open a link that is clicked while the text is edited', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    render(<Field initial='<p><a href="https://example.org">Paper</a></p>' />)
    const click = new MouseEvent('click')
    Object.defineProperty(click, 'target', { value: text().querySelector('a') })
    // jsdom has no layout, so the click goes to the handlers of the editor directly
    const { view } = editor()
    view.someProp('handleClick', (handle) => handle(view, 1, click))
    expect(open).not.toHaveBeenCalled()
    open.mockRestore()
  })

  test('can be disabled and enabled again, which changes nothing', () => {
    onChange.mockClear()
    const field = (disabled: boolean) => (
      <RichTextField
        label='Motivation'
        disabled={disabled}
        value='<p>Text</p>'
        onChange={onChange}
      />
    )
    const { rerender } = render(field(false))
    expect(text()).toHaveAttribute('contenteditable', 'true')
    rerender(field(true))
    expect(text()).toHaveAttribute('contenteditable', 'false')
    rerender(field(false))
    expect(text()).toHaveAttribute('contenteditable', 'true')
    expect(onChange).not.toHaveBeenCalled()
  })

  test('completes addresses that are typed or pasted into the text', () => {
    const link = richTextExtensions.find((extension) => extension.name === 'link')
    expect(link?.options).toMatchObject({ defaultProtocol: 'https' })
  })

  test('is left when the focus moves away, not when it moves to the toolbar', () => {
    render(<Field />)
    onBlur.mockClear()
    fireEvent.blur(text(), { relatedTarget: screen.getByRole('button', { name: 'Bold' }) })
    expect(onBlur).not.toHaveBeenCalled()
    fireEvent.blur(text(), { relatedTarget: screen.getByRole('button', { name: 'Restore' }) })
    expect(onBlur).toHaveBeenCalledTimes(1)
  })
})

describe('RichTextField on a page that was hidden while something else loaded', () => {
  const Page = ({ mode, value }: { mode: 'visible' | 'hidden'; value: string }) => (
    <Activity mode={mode}>
      <RichTextField label='Interests' value={value} onChange={() => undefined} maxLength={100} />
    </Activity>
  )

  test('shows the text again', async () => {
    const { rerender } = render(<Page mode='visible' value='' />)
    rerender(<Page mode='hidden' value='' />)
    // The editor is thrown away shortly after it was hidden
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    rerender(<Page mode='visible' value='<p>Compilers</p>' />)

    expect(await screen.findByRole('textbox', { name: 'Interests' })).toHaveTextContent('Compilers')
  })
})
