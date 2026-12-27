import type { ReactNode } from 'react'
import { useState } from 'react'
import { SwitchField } from '@/core/ui/SwitchField'

interface ISettingSwitchProps {
  label: string
  hint: ReactNode
  /** What is stored. */
  checked: boolean
  /** Stores the new state and updates `checked`. */
  onSwitch: (checked: boolean) => Promise<unknown>
}

/** Setting that is saved when it is switched. It goes back if that fails. */
export const SettingSwitch = ({ checked, onSwitch, ...rest }: ISettingSwitchProps) => {
  const [next, setNext] = useState<boolean>()

  const change = async (value: boolean) => {
    // Two requests at once could be stored in the wrong order
    if (next !== undefined) {
      return
    }

    setNext(value)
    try {
      await onSwitch(value)
    } finally {
      setNext(undefined)
    }
  }

  return (
    <SwitchField {...rest} checked={next ?? checked} onChange={(value) => void change(value)} />
  )
}
