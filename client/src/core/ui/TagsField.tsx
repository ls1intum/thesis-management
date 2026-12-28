import type { KeyboardEvent } from 'react'
import { useEffect, useState } from 'react'
import { Chip, FormField, Input } from '@tumaet/ui-react'
import type { IFieldProps } from './field-props'
import classes from './ui.module.css'

interface ITagsFieldProps extends IFieldProps {
  placeholder?: string
  value: readonly string[]
  onChange: (value: string[]) => void
}

/** Any number of short texts, such as keywords. Enter or a comma adds one. */
export const TagsField = (props: ITagsFieldProps) => {
  const { label, hint, required, disabled, onBlur, error, placeholder, value, onChange } = props

  const [text, setText] = useState('')
  // Tags that were added by leaving the field, but are still shown as text. A new row of chips would
  // move the button that is being clicked away from the mouse pointer.
  const [unshown, setUnshown] = useState<readonly string[]>([])

  const showAll = () => {
    if (unshown.length > 0) {
      setUnshown([])
      setText('')
    }
  }

  useEffect(() => {
    if (unshown.length === 0) {
      return
    }
    const show = () => {
      setUnshown([])
      setText('')
    }
    // Not when the focus moves: that already happens while the mouse button is being pressed
    const events = ['click', 'keyup', 'pointercancel']
    events.forEach((event) => window.addEventListener(event, show, true))
    return () => events.forEach((event) => window.removeEventListener(event, show, true))
  }, [unshown])

  const shown = value.filter((tag) => !unshown.includes(tag))

  const findNew = (texts: string) =>
    texts
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag, index, all) => tag && all.indexOf(tag) === index && !value.includes(tag))

  const add = (texts: string) => {
    const added = findNew(texts)
    setText('')
    if (added.length > 0) {
      onChange([...value, ...added])
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // While characters are composed, such as in Japanese, Enter only ends the composition
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && text.trim()) {
      event.preventDefault()
      add(text)
    } else if (event.key === 'Backspace' && !text && value.length > 0) {
      onChange(value.slice(0, -1))
    }
  }

  return (
    <FormField label={label} hint={hint} required={required} invalid={Boolean(error)} error={error}>
      {(control) => (
        <>
          <Input
            {...control}
            aria-required={required}
            disabled={disabled}
            placeholder={placeholder}
            value={text}
            onChange={({ target }) =>
              target.value.includes(',') ? add(target.value) : setText(target.value)
            }
            onKeyDown={onKeyDown}
            onFocus={showAll}
            onBlur={() => {
              const added = findNew(text)
              add(text)
              if (added.length > 0) {
                setText(text)
                setUnshown(added)
              }
              onBlur?.()
            }}
          />
          {shown.length > 0 && (
            <div className={classes.tags}>
              {shown.map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  removable={!disabled}
                  removeLabel={`Remove ${tag}`}
                  onRemove={() => onChange(value.filter((other) => other !== tag))}
                />
              ))}
            </div>
          )}
        </>
      )}
    </FormField>
  )
}
