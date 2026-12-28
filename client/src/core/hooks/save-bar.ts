import type { FormEvent } from 'react'
import { useEffect, useId, useRef, useSyncExternalStore } from 'react'

interface IChangedForm {
  element: HTMLFormElement | null
  isValid: boolean
  isSaving: boolean
  /** Submits the form. Resolves when that is done. */
  save: () => Promise<unknown>
  discard: () => void
}

interface ISaveBarState {
  /** Forms of the page with changes that are not saved. */
  forms: ReadonlyMap<string, IChangedForm>
  /** How often somebody tried to leave the page in spite of them. */
  attemptsToLeave: number
}

// The bar belongs to the layout, the forms belong to the pages
let state: ISaveBarState = { forms: new Map(), attemptsToLeave: 0 }
const listeners = new Set<() => void>()

const isBefore = (a: Node | null, b: Node | null) =>
  Boolean(a && b && a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

const setState = (changes: Partial<ISaveBarState>) => {
  state = { ...state, ...changes }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useSaveBarState = () => useSyncExternalStore(subscribe, () => state)

export const hasUnsavedChanges = () => state.forms.size > 0

export const reportAttemptToLeave = () => setState({ attemptsToLeave: state.attemptsToLeave + 1 })

export const discardChanges = () => state.forms.forEach((form) => form.discard())

export const saveChanges = async () => {
  const forms = [...state.forms.values()].sort((a, b) => (isBefore(a.element, b.element) ? -1 : 1))
  const invalid = forms.find((form) => !form.isValid)

  // Submitting it shows what is wrong. Nothing is saved until everything is right.
  if (invalid) {
    await invalid.save()
    return
  }
  // One after the other, because some of them change the same data on the server. The last one comes
  // first: the guidelines of a group replace the rules below them.
  for (const form of forms.reverse()) {
    await form.save()
  }
}

interface ISavedForm<Values> {
  isDirty: boolean
  isValid: boolean
  submitting: boolean
  reset: () => void
  onSubmit: (
    handler: (values: Values) => unknown,
  ) => (event: FormEvent<HTMLFormElement>) => Promise<unknown>
}

/**
 * Lets the `SaveBar` save or discard the changes of a form, and keeps the user on the page until then.
 * The form does not need any buttons for that. Pass the result to the `<form>`.
 */
export const useSaveBar = <Values>(
  form: ISavedForm<Values>,
  onSave: (values: Values) => unknown,
) => {
  const { isDirty, isValid, submitting, reset } = form

  const id = useId()
  const element = useRef<HTMLFormElement>(null)
  const submission = useRef<Promise<unknown>>(undefined)
  const discard = useRef(reset)

  useEffect(() => {
    discard.current = reset
  }, [reset])

  useEffect(() => {
    if (!isDirty) {
      return undefined
    }

    const changedForm: IChangedForm = {
      element: element.current,
      isValid,
      isSaving: submitting,
      save: async () => {
        element.current?.requestSubmit()
        await submission.current
      },
      discard: () => discard.current(),
    }
    setState({ forms: new Map(state.forms).set(id, changedForm) })

    return () => {
      const forms = new Map(state.forms)
      forms.delete(id)
      setState({ forms })
    }
  }, [id, isDirty, isValid, submitting])

  return {
    ref: element,
    onSubmit: (event: FormEvent<HTMLFormElement>) => {
      submission.current = form.onSubmit(onSave)(event)
    },
  }
}
