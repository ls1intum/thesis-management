import { useEffect } from 'react'
import type { FormErrors } from '@/core/hooks/form'
import { useForm } from '@/core/hooks/form'

/** Form for values that the server stores. It starts anew when they change, such as after they were saved. */
export const useStoredForm = <Values extends object>(
  stored: Values,
  validate?: (values: Values) => FormErrors<Values>,
) => {
  const form = useForm({ initialValues: stored, validate })

  const { reset } = form
  const storedText = JSON.stringify(stored)

  useEffect(() => {
    reset(JSON.parse(storedText) as Values)
  }, [storedText, reset])

  return form
}
