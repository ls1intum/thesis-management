import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Field, FieldLabel } from '@tumaet/ui-react'
import type { Editor } from '@tiptap/react'
import { EditorContent, useEditor } from '@tiptap/react'
import type { IMailVariableDto } from '@/core/group/requests/responses/emailtemplate'
import { classNames } from '@/core/ui/classNames'
import richTextClasses from '@/core/ui/rich-text/rich-text.module.css'
import { EditorToolbar } from './EditorToolbar'
import classes from './EmailTextEditor.module.css'
import {
  convertHtmlToTemplateVariables,
  convertTemplateVariablesToHtml,
  createEmailEditorExtensions,
} from './template'

interface IEmailTextEditorProps {
  /** HTML of the template, with the expressions that the server fills in. */
  value: string
  /** Only called for changes that the user made. A template that is just looked at stays as it is. */
  onChange: (value: string) => void
  variables: IMailVariableDto[]
}

const usable = (editor: Editor | null) => (editor && !editor.isDestroyed ? editor : null)

/** Text of an email. Variables are chips in the text, with a list to exchange them. */
const EmailTextEditor = ({ value, onChange, variables }: IEmailTextEditorProps) => {
  const labelId = useId()
  const [linkOpened, setLinkOpened] = useState(false)

  const extensions = useMemo(
    () => createEmailEditorExtensions(variables, () => setLinkOpened(true)),
    [variables],
  )

  // The editor writes some HTML differently than it was stored, so its text cannot be compared with the value
  const shownValue = useRef(value)

  const latestEditor = useEditor(
    {
      extensions,
      editorProps: { attributes: { 'aria-multiline': 'true', 'aria-labelledby': labelId } },
      content: convertTemplateVariablesToHtml(value, variables),
      onUpdate: ({ editor: latest }) => {
        shownValue.current = convertHtmlToTemplateVariables(latest.getHTML(), variables)
        onChange(shownValue.current)
      },
    },
    [extensions],
  )

  // While the page is hidden, such as by something that is still loading, there is no usable editor. A new one follows.
  const editor = usable(latestEditor)

  // The value comes back after every change. Only another one, such as the default template, replaces the text.
  useEffect(() => {
    if (!editor || !usable(editor) || value === shownValue.current) {
      return
    }
    shownValue.current = value
    editor
      .chain()
      // Addresses in the template stay text
      .setMeta('preventAutolink', true)
      .setContent(convertTemplateVariablesToHtml(value, variables), { emitUpdate: false })
      .run()
  }, [editor, value, variables])

  return (
    <Field>
      <FieldLabel id={labelId} onClick={() => editor?.commands.focus()}>
        Text
      </FieldLabel>
      <div className={classNames(richTextClasses.field, classes.field)}>
        {editor && (
          <EditorToolbar
            key={editor.instanceId}
            editor={editor}
            variables={variables}
            linkOpened={linkOpened}
            setLinkOpened={setLinkOpened}
          />
        )}
        <EditorContent editor={editor} className={richTextClasses.input} />
      </div>
    </Field>
  )
}

export default EmailTextEditor
