import { useCallback, useEffect, useRef } from 'react'
import type { FormErrors } from '@/core/hooks/form'
import { useForm } from '@/core/hooks/form'

const changesSince = <Values extends object>(before: Values, now: Values) => {
  const changes: Partial<Values> = {}
  for (const key of Object.keys(now) as Array<keyof Values>) {
    if (JSON.stringify(now[key]) !== JSON.stringify(before[key])) {
      changes[key] = now[key]
    }
  }
  return changes
}

/**
 * Form for values that the server stores. It starts anew when they change, such as after they were
 * saved. Fields that were changed while the form was being saved keep what was entered.
 */
export const useStoredForm = <Values extends object>(
  stored: Values,
  validate?: (values: Values) => FormErrors<Values>,
) => {
  const form = useForm({ initialValues: stored, validate })

  const { values, submitting, reset, setValues, onSubmit } = form
  const storedText = JSON.stringify(stored)

  const latest = useRef(values)
  /** The values that are being saved. */
  const sent = useRef<Values>(undefined)

  useEffect(() => {
    latest.current = values
  }, [values])

  /** Starts anew with what the server stored. */
  const showStored = useCallback(
    (next: Values) => {
      reset(next)
      if (sent.current) {
        setValues(changesSince(sent.current, latest.current))
      }
    },
    [reset, setValues],
  )

  useEffect(() => {
    showStored(JSON.parse(storedText) as Values)
  }, [storedText, showStored])

  // Has to come last: the new stored values often arrive together with the end of saving
  useEffect(() => {
    if (!submitting) {
      sent.current = undefined
    }
  }, [submitting])

  return {
    ...form,
    showStored,
    onSubmit: (handler: (values: Values) => unknown) =>
      onSubmit((submitted) => {
        sent.current = submitted
        return handler(submitted)
      }),
  }
}
