import type { FormEvent, KeyboardEvent } from 'react'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'

interface IChangedForm {
  element: HTMLFormElement | null
  isValid: boolean
  /** Submits the form. Resolves when that is done. */
  save: () => Promise<unknown>
  discard: () => void
}

interface ISaveBarState {
  /** Forms of the page with changes that are not saved. */
  forms: ReadonlyMap<string, IChangedForm>
  /** Opened dialogs with changes that are not saved. They have their own buttons. */
  dialogs: ReadonlySet<string>
  isSaving: boolean
  /** How often somebody tried to leave the page in spite of them. */
  attemptsToLeave: number
}

// The bar belongs to the layout, the forms belong to the pages
let state: ISaveBarState = {
  forms: new Map(),
  dialogs: new Set(),
  isSaving: false,
  attemptsToLeave: 0,
}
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

export const hasUnsavedChanges = () => state.forms.size > 0 || state.dialogs.size > 0

export const useHasUnsavedChanges = () => useSyncExternalStore(subscribe, hasUnsavedChanges)

export const reportAttemptToLeave = () => setState({ attemptsToLeave: state.attemptsToLeave + 1 })

export const discardChanges = () => state.forms.forEach((form) => form.discard())

const findUnreadableField = (form: HTMLFormElement | null) =>
  [...(form?.elements ?? [])].find(
    (field): field is HTMLInputElement =>
      field instanceof HTMLInputElement && field.validity.customError,
  )

export const saveChanges = async () => {
  if (state.isSaving) {
    return
  }

  const forms = [...state.forms.values()].sort((a, b) => (isBefore(a.element, b.element) ? -1 : 1))
  const invalid = forms.find((form) => !form.isValid)

  // Submitting it shows what is wrong. Nothing is saved until everything is right.
  if (invalid) {
    await invalid.save()
    return
  }
  // The form does not know about text that is not a date, see `DateField`
  const unreadable = forms.map(({ element }) => findUnreadableField(element)).find(Boolean)
  if (unreadable) {
    unreadable.reportValidity()
    return
  }
  // One after the other, because some of them change the same data on the server. The last one comes
  // first: the guidelines of a group replace the rules below them.
  setState({ isSaving: true })
  try {
    for (const form of forms.reverse()) {
      await form.save()
    }
  } finally {
    setState({ isSaving: false })
  }
}

interface ISavedForm<Values> {
  isDirty: boolean
  isValid: boolean
  reset: () => void
  onSubmit: (
    handler: (values: Values) => unknown,
  ) => (event: FormEvent<HTMLFormElement>) => Promise<unknown>
}

/**
 * Lets the `SaveBar` save or discard the changes of a form, and keeps the user on the page until then.
 * The form does not need any buttons for that. Pass the result to the `<form>`.
 *
 * Nobody can change a form of the page while the bar is saving: what is saved is what was on the screen, and the
 * answer of the server cannot replace anything that was entered in the meantime.
 */
export const useSaveBar = <Values>(
  form: ISavedForm<Values>,
  onSave: (values: Values) => unknown,
) => {
  const { isDirty, isValid, reset } = form

  const id = useId()
  const element = useRef<HTMLFormElement>(null)
  const submission = useRef<Promise<unknown>>(undefined)
  const isAskedByBar = useRef(false)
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
      save: async () => {
        isAskedByBar.current = true
        element.current?.requestSubmit()
        isAskedByBar.current = false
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
  }, [id, isDirty, isValid])

  const isSaving = useSyncExternalStore(subscribe, () => state.isSaving)

  return {
    ref: element,
    inert: isSaving,
    // The forms have no button of their own. Without one, browsers ignore the Enter key as soon as there are two fields
    onKeyDown: (event: KeyboardEvent<HTMLFormElement>) => {
      const { target, currentTarget, nativeEvent } = event
      if (
        event.key === 'Enter' &&
        // Such as to add a keyword or to choose an option
        !event.defaultPrevented &&
        !nativeEvent.isComposing &&
        target instanceof HTMLInputElement &&
        !['checkbox', 'radio', 'file'].includes(target.type) &&
        // React passes events on from portals, such as from a dialog
        target.form === currentTarget &&
        state.forms.has(id)
      ) {
        event.preventDefault()
        void saveChanges()
      }
    },
    onSubmit: (event: FormEvent<HTMLFormElement>) => {
      // Other ways to submit it save everything as well, like the button of the bar
      if (state.forms.has(id) && !isAskedByBar.current) {
        event.preventDefault()
        event.stopPropagation()
        // Browsers ignore a form that is submitted while its own submit event is still running
        window.setTimeout(() => void saveChanges())
        return
      }
      submission.current = form.onSubmit(onSave)(event)
    },
  }
}

/** Keeps the user on the page while an opened dialog has unsaved changes. */
export const useUnsavedDialog = (isUnsaved: boolean) => {
  const id = useId()

  useEffect(() => {
    if (!isUnsaved) {
      return undefined
    }
    setState({ dialogs: new Set(state.dialogs).add(id) })
    return () => setState({ dialogs: new Set([...state.dialogs].filter((other) => other !== id)) })
  }, [id, isUnsaved])
}

const WARNING_DURATION = 2500

/** Shakes an element and says for a moment that it needs attention when somebody tries to leave unsaved changes. */
export const useLeaveWarning = <Shaken extends HTMLElement>(isActive: boolean) => {
  const { attemptsToLeave } = useSaveBarState()

  const element = useRef<Shaken>(null)
  const [seenAttempts, setSeenAttempts] = useState(attemptsToLeave)
  const isWarning = isActive && attemptsToLeave !== seenAttempts

  // An attempt has nothing to do with changes that somebody makes later
  if (!isActive && attemptsToLeave !== seenAttempts) {
    setSeenAttempts(attemptsToLeave)
  }

  useEffect(() => {
    if (!isWarning) {
      return undefined
    }

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      element.current?.animate(
        [0, -10, 10, -8, 8, -4, 0].map((x, index) => ({
          transform: `translateX(${x}px) scale(${index % 6 === 0 ? 1 : 1.015})`,
        })),
        { duration: 450, easing: 'ease-in-out' },
      )
    }

    const timer = window.setTimeout(() => setSeenAttempts(attemptsToLeave), WARNING_DURATION)
    return () => window.clearTimeout(timer)
  }, [isWarning, attemptsToLeave])

  return {
    element,
    isWarning,
    text: isWarning ? 'Save or discard your changes first.' : 'You have unsaved changes.',
  }
}
