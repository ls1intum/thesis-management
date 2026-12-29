import LabeledItem from '@/core/components/LabeledItem/LabeledItem'
import { RichText } from './RichText'
import classes from './rich-text.module.css'

interface ILabeledTextProps {
  label: string
  value: string | null | undefined
}

/** Formatted text to read, with a label above it. */
export const LabeledText = ({ label, value }: ILabeledTextProps) => (
  <LabeledItem
    label={label}
    value={value ? <RichText value={value} /> : <span className={classes.missing}>No text</span>}
  />
)
