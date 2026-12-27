import { useEffect, useId, useMemo } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@tumaet/ui-react'
import { EditorContent, useEditor, useEditorState } from '@tiptap/react'
import type { IFieldProps } from '@/core/ui/field-props'
import { richTextExtensions } from './extensions'
import classes from './rich-text.module.css'
import { Toolbar } from './Toolbar'

interface IRichTextFieldProps extends IFieldProps {
  /** HTML, or an empty string if there is no text. */
  value: string
  onChange: (value: string) => void
  /** Shows how many characters there are. The form says when there are too many. */
  maxLength?: number
  /** For a field whose heading says the same. Screen readers still get the label. */
  hideLabel?: boolean
  /** Height of the empty text. The field grows with it. */
  minHeight?: string
}

/** Text with formats, lists and links. */
export const RichTextField = (props: IRichTextFieldProps) => {
  const { label, hint, required, error, disabled = false, value, onChange, onBlur } = props
  const { maxLength, hideLabel, minHeight } = props

  const id = useId()
  const labelId = `${id}-label`
  const messageId = `${id}-message`
  const hasMessage = Boolean(error ?? hint)

  const editorProps = useMemo(
    () => ({
      attributes: {
        'aria-multiline': 'true',
        'aria-labelledby': labelId,
        ...(hasMessage && { 'aria-describedby': messageId }),
        ...(required && { 'aria-required': 'true' }),
        ...(error && { 'aria-invalid': 'true' }),
        ...(disabled && { 'aria-disabled': 'true' }),
      },
    }),
    [labelId, messageId, hasMessage, required, error, disabled],
  )

  const editor = useEditor({
    extensions: richTextExtensions,
    editorProps,
    editable: !disabled,
    content: value,
    onUpdate: ({ editor: latest }) => onChange(latest.getText() ? latest.getHTML() : ''),
  })

  // The value comes back after every change. Only another one, such as a restored draft, replaces the text.
  useEffect(() => {
    const isShown = value ? editor.getHTML() === value : !editor.getText()
    if (!isShown) {
      editor.commands.setContent(value, { emitUpdate: false })
    }
  }, [editor, value])

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel
        id={labelId}
        className={hideLabel ? 'tumaet-ui-sr-only' : undefined}
        onClick={() => editor.commands.focus()}
      >
        {label}
        {required && (
          <span className='tumaet-ui-form-field-required' aria-hidden>
            *
          </span>
        )}
      </FieldLabel>
      <div
        className={classes.field}
        data-invalid={error ? true : undefined}
        data-disabled={disabled || undefined}
        style={{ ['--rich-text-min-height' as string]: minHeight }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            onBlur?.()
          }
        }}
      >
        <Toolbar editor={editor} disabled={disabled} />
        <EditorContent editor={editor} className={classes.input} />
      </div>
      <div className={classes.footer}>
        {error ? (
          <FieldError id={messageId}>{error}</FieldError>
        ) : (
          hint && <FieldDescription id={messageId}>{hint}</FieldDescription>
        )}
        {maxLength && <Count editor={editor} maxLength={maxLength} />}
      </div>
    </Field>
  )
}

const Count = ({
  editor,
  maxLength,
}: {
  editor: NonNullable<ReturnType<typeof useEditor>>
  maxLength: number
}) => {
  const length = useEditorState({
    editor,
    selector: ({ editor: latest }) => latest.getText().length,
  })

  return (
    <span className={classes.count} data-exceeded={length > maxLength || undefined}>
      {length} / {maxLength}
    </span>
  )
}
