import { useState } from 'react'
import type { Editor } from '@tiptap/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { act, render, screen, userEvent, waitFor } from '@/../test/render'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import EmailTextEditor from './EmailTextEditor'

const variables: IMailVariableDto[] = [
  {
    label: 'Thesis Title',
    templateVariable: '[[${thesis.title}]]',
    example: 'A thesis',
    group: 'Thesis',
  },
  {
    label: 'Thesis URL',
    templateVariable: '[[${thesisUrl}]]',
    example: 'https://example.org',
    group: 'Thesis',
  },
]

// The editor would write this differently, without th:inline
const STORED = '<p th:inline="text">About [[${thesis.title}]]</p>'
const LINK = '<p><a th:href="${thesisUrl}">Open thesis</a></p>'

const onChange = vi.fn()

const Field = ({ initial }: { initial: string }) => {
  const [value, setValue] = useState(initial)
  return (
    <>
      <EmailTextEditor
        value={value}
        onChange={(next) => {
          onChange(next)
          setValue(next)
        }}
        variables={variables}
      />
      <button onClick={() => setValue(LINK)}>Reset</button>
    </>
  )
}

// jsdom has no layout, so typing goes through the editor that tiptap attaches to its element
const editor = () =>
  (screen.getByRole('textbox', { name: 'Text' }) as unknown as { editor: Editor }).editor

describe('EmailTextEditor', () => {
  beforeEach(() => onChange.mockClear())

  test('does not change a template that is only looked at', async () => {
    render(<Field initial={STORED} />)
    expect(await screen.findByRole('combobox', { name: 'Variable: Thesis Title' })).toBeVisible()

    await userEvent.click(screen.getByRole('button', { name: 'Reset' }))
    await waitFor(() => expect(editor().getText()).toBe('Open thesis'))
    expect(onChange).not.toHaveBeenCalled()
  })

  test('reports a change with the variables of the server', () => {
    render(<Field initial={STORED} />)
    act(() => void editor().commands.insertContentAt(1, 'News '))
    expect(onChange).toHaveBeenLastCalledWith('<p>News About [[${thesis.title}]]</p>')
  })

  test('exchanges a variable', async () => {
    render(<Field initial={STORED} />)
    await userEvent.click(await screen.findByRole('combobox', { name: 'Variable: Thesis Title' }))
    await userEvent.click(await screen.findByRole('option', { name: /Thesis URL/ }))
    expect(onChange).toHaveBeenLastCalledWith('<p>About [[${thesisUrl}]]</p>')
  })

  test('replaces the address that the server fills in when another one is entered', async () => {
    render(<Field initial={LINK} />)
    act(() => void editor().commands.setTextSelection(3))
    await userEvent.click(screen.getByRole('button', { name: 'Link' }))
    await userEvent.type(await screen.findByLabelText('Address'), 'example.org{Enter}')
    await waitFor(() => expect(onChange).toHaveBeenCalled())

    const saved = onChange.mock.lastCall?.[0] as string
    expect(saved).toContain('href="https://example.org"')
    expect(saved).not.toContain('th:href')
  })
})
