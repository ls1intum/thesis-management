import type { ReactNode } from 'react'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { findNumberProblem } from '@/core/group/utils/validation'
import { useSaveBar } from '@/core/hooks/save-bar'
import { NumberField } from '@/core/ui/NumberField'

interface ISettingNumberFormProps {
  label: string
  hint: ReactNode
  min: number
  /** What is stored. */
  value: number
  onSave: (value: number) => Promise<unknown>
}

/** One number that is saved on its own. */
export const SettingNumberForm = (props: ISettingNumberFormProps) => {
  const { label, hint, min, value, onSave } = props

  const form = useStoredForm<{ number: number | null }>({ number: value }, ({ number }) => ({
    number: findNumberProblem(number, min),
  }))

  const formProps = useSaveBar(form, ({ number }) => number !== null && onSave(number))

  return (
    <form noValidate {...formProps}>
      <NumberField label={label} hint={hint} required {...form.field('number')} />
    </form>
  )
}
