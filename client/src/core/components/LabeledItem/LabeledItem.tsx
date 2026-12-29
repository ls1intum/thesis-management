import type { ReactNode } from 'react'
import { useId } from 'react'
import { CopyButton } from '@/core/ui/CopyButton'
import classes from './LabeledItem.module.css'

interface ILabeledItemProps {
  label: string
  value: ReactNode
  /** Offers to copy this text. */
  copyText?: string
}

/** Value with a label above it. */
const LabeledItem = ({ label, value, copyText }: ILabeledItemProps) => {
  const labelId = useId()

  return (
    <div role='group' aria-labelledby={labelId} className={classes.item}>
      <div id={labelId} className={classes.label}>
        {label}
      </div>
      <div className={classes.value}>
        <div>{value}</div>
        {copyText && (
          <CopyButton
            value={copyText}
            label={`Copy ${label.charAt(0).toLowerCase()}${label.slice(1)}`}
          />
        )}
      </div>
    </div>
  )
}

export default LabeledItem
