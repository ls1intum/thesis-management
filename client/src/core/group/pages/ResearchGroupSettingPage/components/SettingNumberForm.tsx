import type { ReactNode } from 'react'
import { Button } from '@tumaet/ui-react'
import groupClasses from '@/core/group/group.module.css'
import { useStoredForm } from '@/core/group/hooks/useStoredForm'
import { findNumberProblem } from '@/core/group/utils/validation'
import { NumberField } from '@/core/ui/NumberField'
import { Stack } from '@/core/ui/Stack'

interface ISettingNumberFormProps {
  label: string
  hint: ReactNode
  min: number
  /** What is stored. */
  value: number
  saveLabel: string
  onSave: (value: number) => Promise<unknown>
}

/** One number with its own save button. */
export const SettingNumberForm = (props: ISettingNumberFormProps) => {
  const { label, hint, min, value, saveLabel, onSave } = props

  const form = useStoredForm<{ number: number | null }>({ number: value }, ({ number }) => ({
    number: findNumberProblem(number, min),
  }))

  return (
    <form
      noValidate
      onSubmit={(event) =>
        void form.onSubmit(({ number }) => number !== null && onSave(number))(event)
      }
    >
      <Stack gap='sm'>
        <NumberField label={label} hint={hint} required {...form.field('number')} />
        <div className={groupClasses.actions}>
          <Button
            type='submit'
            variant='outlined'
            severity='secondary'
            disabled={!form.isDirty}
            loading={form.submitting}
          >
            {saveLabel}
          </Button>
        </div>
      </Stack>
    </form>
  )
}
