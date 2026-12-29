import type { FormEvent } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

/** Message per field. Fields without a message are fine. */
export type FormErrors<Values> = { [Key in keyof Values]?: string | undefined }

/** What a field of `core/ui` needs. */
export interface IFormField<Value> {
  value: Value
  onChange: (value: Value) => void
  onBlur: () => void
  error: string | undefined
}

interface IFormOptions<Values> {
  initialValues: Values
  /** Called with every change, so it can compare fields with each other. */
  validate?: (values: Values) => FormErrors<Values>
}

interface IFormState<Values> {
  initial: Values
  values: Values
  /** Fields that were changed and left: their messages are shown. */
  left: ReadonlySet<keyof Values>
  /** Attempts to submit with invalid fields. From the first one on, all messages are shown. */
  failedAttempts: number
}

const start = <Values>(values: Values): IFormState<Values> => ({
  initial: values,
  values,
  left: new Set(),
  failedAttempts: 0,
})

const isSame = (a: unknown, b: unknown) =>
  Object.is(a, b) ||
  // Two files are never the same, and JSON could not tell them apart
  (!(a instanceof File) && !(b instanceof File) && JSON.stringify(a) === JSON.stringify(b))

/** Values that are not the same as before. */
export const changesSince = <Values extends object>(before: Values, now: Values) => {
  const changes: Partial<Values> = {}
  for (const key of Object.keys(now) as Array<keyof Values>) {
    if (!isSame(now[key], before[key])) {
      changes[key] = now[key]
    }
  }
  return changes
}

/**
 * Calls `takeOver` when the values that are stored on the server have changed. An effect that depends on
 * them is not enough: it also runs when a hidden part of the page is shown again, and after every answer
 * with the same values in new objects. Everything that is typed but not saved would be lost.
 */
export const useStoredValues = <Values>(stored: Values, takeOver: (stored: Values) => void) => {
  const content = JSON.stringify(stored)
  const known = useRef(content)

  useEffect(() => {
    if (known.current !== content) {
      known.current = content
      takeOver(stored)
    }
  })
}

/**
 * Values and messages of a form. The submit button stays enabled: whoever presses it too early sees
 * what is missing and gets to the first field that needs attention.
 */
export const useForm = <Values extends object>(options: IFormOptions<Values>) => {
  const { initialValues, validate } = options

  const [state, setState] = useState(() => start(initialValues))
  const [submitting, setSubmitting] = useState(false)
  const isSubmitting = useRef(false)
  const failedForm = useRef<HTMLFormElement>(null)

  const { initial, values, left, failedAttempts } = state
  const errors: FormErrors<Values> = validate?.(values) ?? {}
  const isValid = Object.values(errors).every((error) => !error)

  useEffect(() => {
    failedForm.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [failedAttempts])

  const setValues = useCallback(
    (changes: Partial<Values>) =>
      setState((prev) => ({ ...prev, values: { ...prev.values, ...changes } })),
    [],
  )

  const setValue = useCallback(
    <Key extends keyof Values>(key: Key, value: Values[Key]) =>
      setState((prev) => ({ ...prev, values: { ...prev.values, [key]: value } })),
    [],
  )

  /** For a value that was still loading when the form started. It is not a change of the user. */
  const setLoadedValue = useCallback(
    <Key extends keyof Values>(key: Key, value: Values[Key]) =>
      setState((prev) => ({
        ...prev,
        initial: { ...prev.initial, [key]: value },
        values: { ...prev.values, [key]: value },
      })),
    [],
  )

  /** Starts anew, with other values if they are given. */
  const reset = useCallback((next?: Values) => setState((prev) => start(next ?? prev.initial)), [])

  const field = <Key extends keyof Values>(key: Key): IFormField<Values[Key]> => ({
    value: values[key],
    onChange: (value) => setValue(key, value),
    onBlur: () =>
      setState((prev) =>
        // No complaints about a field that somebody only passed, such as on the way to "Cancel"
        prev.left.has(key) || isSame(prev.values[key], prev.initial[key])
          ? prev
          : { ...prev, left: new Set(prev.left).add(key) },
      ),
    error: failedAttempts > 0 || left.has(key) ? errors[key] : undefined,
  })

  const onSubmit =
    (handler: (values: Values) => unknown) => async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      // React passes events on from portals: a form around a dialog must not be submitted as well
      event.stopPropagation()

      if (isSubmitting.current) {
        return
      }
      if (!isValid) {
        failedForm.current = event.currentTarget
        setState((prev) => ({ ...prev, failedAttempts: prev.failedAttempts + 1 }))
        return
      }

      isSubmitting.current = true
      setSubmitting(true)
      try {
        await handler(values)
      } finally {
        isSubmitting.current = false
        setSubmitting(false)
      }
    }

  return {
    values,
    isValid,
    isDirty: Object.keys(values).some(
      (key) => !isSame(values[key as keyof Values], initial[key as keyof Values]),
    ),
    /** The submit handler is still running. */
    submitting,
    field,
    setValue,
    setValues,
    setLoadedValue,
    reset,
    onSubmit,
  }
}
